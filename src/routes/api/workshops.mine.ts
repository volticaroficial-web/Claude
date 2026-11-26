import { createFileRoute } from "@tanstack/react-router";

// Lista TODOS os anúncios (oficinas/serviços/etc.) do usuário autenticado,
// independente de status de pagamento ou aprovação. Usado no painel pessoal.
export const Route = createFileRoute("/api/workshops/mine")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getAppUserId } = await import("@/lib/api-auth.server");
        const appUserId = await getAppUserId(request);
        if (!appUserId) return Response.json({ error: "Não autenticado" }, { status: 401 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { mapWorkshop } = await import("@/lib/api-mappers.server");

        let { data: workshops, error } = await supabaseAdmin
          .from("workshops")
          .select("*")
          .eq("owner_user_id", appUserId)
          .order("created_at", { ascending: false });
        if (error) return Response.json({ error: error.message }, { status: 500 });

        // Reconciliação anti-órfão: para oficinas pendentes, consulta o MP por
        // external_reference=workshop:<id> e ativa se houver pagamento aprovado.
        const pending = (workshops ?? []).filter(
          (w: any) => w.subscription_status !== "active" && !w.is_admin_created,
        );
        if (pending.length > 0) {
          const { reconcileWorkshop } = await import("@/lib/mp-reconcile.server");
          await Promise.all(pending.map((w: any) => reconcileWorkshop(w.id)));
          const { data: refreshed } = await supabaseAdmin
            .from("workshops")
            .select("*")
            .eq("owner_user_id", appUserId)
            .order("created_at", { ascending: false });
          if (refreshed) workshops = refreshed;
        }

        const ids = (workshops ?? []).map((w: any) => w.id);
        const paymentsByWs = new Map<number, any>();
        if (ids.length > 0) {
          const { data: pays } = await supabaseAdmin
            .from("payments")
            .select("workshop_id, status, amount_cents, method, paid_at, mp_payment_id, created_at")
            .in("workshop_id", ids)
            .order("created_at", { ascending: false });
          for (const p of pays ?? []) {
            if (!paymentsByWs.has((p as any).workshop_id)) paymentsByWs.set((p as any).workshop_id, p);
          }
        }

        return Response.json({
          workshops: (workshops ?? []).map((w: any) => ({
            ...mapWorkshop(w),
            latestPayment: paymentsByWs.get(w.id)
              ? {
                  status: paymentsByWs.get(w.id).status,
                  mpPaymentId: paymentsByWs.get(w.id).mp_payment_id,
                  amountCents: paymentsByWs.get(w.id).amount_cents,
                  method: paymentsByWs.get(w.id).method,
                  paidAt: paymentsByWs.get(w.id).paid_at,
                }
              : null,
          })),
        });
      },
    },
  },
});
