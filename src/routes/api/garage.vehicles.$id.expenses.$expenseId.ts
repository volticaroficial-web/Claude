import { createFileRoute } from "@tanstack/react-router";

const ALLOWED = new Set(["ipva", "licenciamento", "seguro", "multa", "recarga", "acessorio", "manutencao", "outro"]);

export const Route = createFileRoute("/api/garage/vehicles/$id/expenses/$expenseId")({
  server: {
    handlers: {
      PUT: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const expenseId = Number(params.expenseId);
        const { getGarageContext, mapExpense } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const body = await request.json().catch(() => ({}));
        const category = String(body.category || "outro");
        const amount = Number(body.amount);
        const description = String(body.description || "").trim();
        if (!ALLOWED.has(category)) return Response.json({ error: "Categoria inválida" }, { status: 400 });
        if (!description) return Response.json({ error: "Descrição obrigatória" }, { status: 400 });
        if (!Number.isFinite(amount) || amount <= 0) return Response.json({ error: "Valor inválido" }, { status: 400 });
        const { data, error } = await ctx.supabaseAdmin
          .from("vehicle_expenses")
          .update({ category, description, amount, expense_date: body.expenseDate, notes: body.notes || null })
          .eq("id", expenseId)
          .eq("user_vehicle_id", vehicleId)
          .select("*")
          .maybeSingle();
        if (error || !data) return Response.json({ error: error?.message || "Falha ao atualizar gasto" }, { status: 500 });
        return Response.json(mapExpense(data));
      },
      DELETE: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const expenseId = Number(params.expenseId);
        const { getGarageContext } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const { error } = await ctx.supabaseAdmin.from("vehicle_expenses").delete().eq("id", expenseId).eq("user_vehicle_id", vehicleId);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return new Response(null, { status: 204 });
      },
    },
  },
});