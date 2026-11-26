import { createFileRoute } from "@tanstack/react-router";

const ALLOWED = new Set(["ipva", "licenciamento", "seguro", "multa", "recarga", "acessorio", "manutencao", "outro"]);

export const Route = createFileRoute("/api/garage/vehicles/$id/expenses")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const { getGarageContext, mapExpense } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);
        if ("error" in ctx) return ctx.error;
        const u = new URL(request.url);
        let q = ctx.supabaseAdmin.from("vehicle_expenses").select("*").eq("user_vehicle_id", vehicleId);
        const year = Number(u.searchParams.get("year"));
        if (Number.isFinite(year) && year > 1900) q = q.gte("expense_date", `${year}-01-01`).lte("expense_date", `${year}-12-31`);
        const category = u.searchParams.get("category");
        if (category && ALLOWED.has(category)) q = q.eq("category", category);
        const { data, error } = await q.order("expense_date", { ascending: false });
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json((data ?? []).map(mapExpense));
      },
      POST: async ({ request, params }) => {
        const vehicleId = Number(params.id);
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
          .insert({
            user_vehicle_id: vehicleId,
            category,
            description,
            amount,
            expense_date: body.expenseDate || new Date().toISOString().slice(0, 10),
            notes: body.notes || null,
          })
          .select("*")
          .maybeSingle();
        if (error || !data) return Response.json({ error: error?.message || "Falha ao registrar gasto" }, { status: 500 });
        return Response.json(mapExpense(data));
      },
    },
  },
});