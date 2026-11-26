import { createFileRoute } from "@tanstack/react-router";

async function requireAdmin(request: Request) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return { ok: false as const, res: new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }) };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: userRes, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !userRes?.user) return { ok: false as const, res: new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }) };
  const uid = userRes.user.id;
  const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", uid);
  const isAdmin = (roles || []).some((r: any) => r.role === "admin");
  if (!isAdmin) return { ok: false as const, res: new Response(JSON.stringify({ error: "forbidden" }), { status: 403 }) };
  return { ok: true as const, sb: supabaseAdmin };
}

function j(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

// Deduplica por message_id — mantém a linha mais recente (status final).
function dedupe<T extends { message_id: string | null; created_at: string }>(rows: T[]): T[] {
  const map = new Map<string, T>();
  for (const r of rows) {
    const key = r.message_id || `__no_id_${(r as any).id}`;
    const prev = map.get(key);
    if (!prev || new Date(r.created_at) > new Date(prev.created_at)) {
      map.set(key, r);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export const Route = createFileRoute("/api/admin/emails")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const gate = await requireAdmin(request);
        if (!gate.ok) return gate.res;
        const sb = gate.sb;

        const url = new URL(request.url);
        const sp = url.searchParams;
        const range = sp.get("range") || "7d"; // 24h | 7d | 30d | custom
        const from = sp.get("from");
        const to = sp.get("to");
        const template = sp.get("template");
        const status = sp.get("status");
        const search = (sp.get("search") || "").trim();
        const limit = Math.min(parseInt(sp.get("limit") || "100", 10), 500);
        const offset = parseInt(sp.get("offset") || "0", 10);

        let start: Date;
        let end: Date = new Date();
        if (range === "custom" && from) {
          start = new Date(from);
          if (to) end = new Date(to);
        } else {
          const now = new Date();
          const map: Record<string, number> = { "24h": 1, "7d": 7, "30d": 30, "90d": 90 };
          const days = map[range] ?? 7;
          start = new Date(now.getTime() - days * 86400_000);
        }

        // Puxa até 5000 do range para deduplicar em memória (email_send_log é enxuto).
        let q = sb
          .from("email_send_log")
          .select("id, message_id, template_name, recipient_email, status, error_message, metadata, created_at")
          .gte("created_at", start.toISOString())
          .lte("created_at", end.toISOString())
          .order("created_at", { ascending: false })
          .limit(5000);

        if (template && template !== "all") q = q.eq("template_name", template);
        if (search) q = q.ilike("recipient_email", `%${search}%`);

        const { data: rowsRaw, error } = await q;
        if (error) return j({ error: error.message }, 500);

        let rows = dedupe(rowsRaw || []);
        if (status && status !== "all") rows = rows.filter((r) => r.status === status);

        const stats = {
          total: rows.length,
          sent: rows.filter((r) => r.status === "sent").length,
          pending: rows.filter((r) => r.status === "pending").length,
          failed: rows.filter((r) => ["dlq", "failed", "bounced", "complained"].includes(r.status)).length,
          suppressed: rows.filter((r) => r.status === "suppressed").length,
        };

        // Timeline diária (para gráfico)
        const buckets = new Map<string, { day: string; sent: number; failed: number; total: number }>();
        for (const r of rows) {
          const day = new Date(r.created_at).toISOString().slice(0, 10);
          const b = buckets.get(day) || { day, sent: 0, failed: 0, total: 0 };
          b.total += 1;
          if (r.status === "sent") b.sent += 1;
          if (["dlq", "failed", "bounced", "complained"].includes(r.status)) b.failed += 1;
          buckets.set(day, b);
        }
        const timeline = Array.from(buckets.values()).sort((a, b) => a.day.localeCompare(b.day));

        // Distribuição por template
        const byTemplateMap = new Map<string, { template: string; total: number; sent: number; failed: number }>();
        for (const r of rows) {
          const tpl = r.template_name || "—";
          const b = byTemplateMap.get(tpl) || { template: tpl, total: 0, sent: 0, failed: 0 };
          b.total += 1;
          if (r.status === "sent") b.sent += 1;
          if (["dlq", "failed", "bounced", "complained"].includes(r.status)) b.failed += 1;
          byTemplateMap.set(tpl, b);
        }
        const byTemplate = Array.from(byTemplateMap.values()).sort((a, b) => b.total - a.total);

        const paged = rows.slice(offset, offset + limit);

        return j({
          stats,
          timeline,
          byTemplate,
          rows: paged,
          totalRows: rows.length,
          range: { start: start.toISOString(), end: end.toISOString() },
        });
      },
    },
  },
});


