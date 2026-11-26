import { createFileRoute } from "@tanstack/react-router";

// Sincroniza eletropostos do Open Charge Map (OCM) para a base local.
// Endpoint público, protegido por header `apikey` (chave publicável do Supabase).
// Pode ser chamado por pg_cron diariamente, ou manualmente para sync completo:
//   POST /api/public/sync/charging-stations          (incremental, últimos 7 dias)
//   POST /api/public/sync/charging-stations?full=1   (snapshot completo)
//   POST /api/public/sync/charging-stations?since=2025-01-01T00:00:00Z

type OcmStation = {
  ID: number;
  UUID: string;
  AddressInfo?: {
    Title?: string;
    AddressLine1?: string;
    Town?: string;
    StateOrProvince?: string;
    Postcode?: string;
    Latitude?: number;
    Longitude?: number;
    ContactTelephone1?: string;
    AccessComments?: string;
  };
  OperatorInfo?: { Title?: string };
  StatusType?: { IsOperational?: boolean; Title?: string };
  UsageType?: { IsPayAtLocation?: boolean; IsMembershipRequired?: boolean; Title?: string };
  Connections?: Array<{
    ConnectionType?: { Title?: string };
    PowerKW?: number;
    Level?: { Title?: string };
  }>;
  DateLastStatusUpdate?: string;
};

function pickConnectorType(conns: OcmStation["Connections"]): string {
  if (!conns || conns.length === 0) return "Outro";
  const titles = conns.map((c) => c.ConnectionType?.Title || "").filter(Boolean);
  // Normaliza para os tipos comuns
  for (const t of titles) {
    const lower = t.toLowerCase();
    if (lower.includes("ccs")) return "CCS2";
    if (lower.includes("chademo")) return "CHAdeMO";
    if (lower.includes("type 2") || lower.includes("mennekes")) return "Tipo 2";
    if (lower.includes("type 1") || lower.includes("j1772")) return "Tipo 1";
    if (lower.includes("tesla")) return "Tesla";
  }
  return titles[0] || "Outro";
}

function maxPower(conns: OcmStation["Connections"]): number {
  if (!conns) return 0;
  return Math.max(0, ...conns.map((c) => Number(c.PowerKW) || 0));
}

function titleCasePtBR(s: string): string {
  return s
    .toLocaleLowerCase("pt-BR")
    .split(/(\s|-)/)
    .map((p) => (p && /^\S/.test(p) ? p.charAt(0).toLocaleUpperCase("pt-BR") + p.slice(1) : p))
    .join("");
}

function normalizeCity(raw: string | undefined | null): string {
  const v = (raw || "").trim().replace(/\s*[-–]\s*[A-Za-z]{2}\s*$/g, "").replace(/\s+/g, " ");
  if (!v) return "Não informada";
  return titleCasePtBR(v).slice(0, 100);
}

function normalizeState(raw: string | undefined | null): string {
  const v = (raw || "").trim().replace(/\s+/g, " ");
  if (!v || v.toUpperCase() === "BR") return "BR";
  return titleCasePtBR(v).slice(0, 50);
}

function mapOcmToRow(s: OcmStation) {
  const a = s.AddressInfo || {};
  if (typeof a.Latitude !== "number" || typeof a.Longitude !== "number") return null;
  const power = maxPower(s.Connections);
  const isPay = s.UsageType?.IsPayAtLocation === true;
  const isFree = s.UsageType?.Title?.toLowerCase().includes("free") === true;
  const operational = s.StatusType?.IsOperational !== false;
  return {
    name: (a.Title || s.OperatorInfo?.Title || "Eletroposto").slice(0, 200),
    description: a.AccessComments?.slice(0, 500) || null,
    lat: a.Latitude,
    lng: a.Longitude,
    address: (a.AddressLine1 || a.Title || "Endereço não informado").slice(0, 300),
    city: normalizeCity(a.Town),
    state: normalizeState(a.StateOrProvince),
    power_kw: power || 7.4,
    connector_type: pickConnectorType(s.Connections),
    price_type: isFree ? "gratis" : isPay ? "pago" : "desconhecido",
    status: operational ? "available" : "offline",
    is_verified: true,
    is_public: true,
    submitted_by_type: "system",
    phone: a.ContactTelephone1 || null,
    network: s.OperatorInfo?.Title || null,
    ocm_id: String(s.ID),
    source: "ocm",
    external_id: String(s.ID),
    last_synced_at: new Date().toISOString(),
    last_verified_at: s.DateLastStatusUpdate || new Date().toISOString(),
  };
}

export const Route = createFileRoute("/api/public/sync/charging-stations")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import("@/lib/cron-auth.server");
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const ocmKey = process.env.OCM_API_KEY;
        if (!ocmKey) return Response.json({ error: "OCM_API_KEY ausente" }, { status: 500 });

        const url = new URL(request.url);
        const isFull = url.searchParams.get("full") === "1";
        const sinceParam = url.searchParams.get("since");
        const since = sinceParam
          ? sinceParam
          : isFull
          ? null
          : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

        // OCM API — filtra Brasil, apenas operacionais (statustypeid=50)
        const ocmUrl = new URL("https://api.openchargemap.io/v3/poi");
        ocmUrl.searchParams.set("countrycode", "BR");
        ocmUrl.searchParams.set("statustypeid", "50");
        ocmUrl.searchParams.set("maxresults", isFull ? "5000" : "2000");
        ocmUrl.searchParams.set("compact", "true");
        ocmUrl.searchParams.set("verbose", "false");
        ocmUrl.searchParams.set("key", ocmKey);
        if (since) ocmUrl.searchParams.set("modifiedsince", since);

        const res = await fetch(ocmUrl.toString(), {
          headers: { "User-Agent": "Volticar/1.0 (+https://hub.volticar.com.br)" },
        });
        if (!res.ok) {
          const body = await res.text().catch(() => "");
          return Response.json(
            { error: `OCM ${res.status}`, body: body.slice(0, 500) },
            { status: 502 },
          );
        }
        const stations = (await res.json()) as OcmStation[];
        const rows = stations
          .map(mapOcmToRow)
          .filter((r): r is NonNullable<ReturnType<typeof mapOcmToRow>> => r !== null);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        let upserted = 0;
        let errors = 0;
        // Upsert em lotes para evitar payload gigante
        const CHUNK = 200;
        for (let i = 0; i < rows.length; i += CHUNK) {
          const chunk = rows.slice(i, i + CHUNK);
          const { error, count } = await supabaseAdmin
            .from("charging_stations")
            .upsert(chunk, { onConflict: "source,external_id", count: "exact" });
          if (error) {
            console.error("[sync ocm] chunk error:", error.message);
            errors += chunk.length;
          } else {
            upserted += count ?? chunk.length;
          }
        }

        return Response.json({
          ok: true,
          fetched: stations.length,
          mapped: rows.length,
          upserted,
          errors,
          mode: isFull ? "full" : "incremental",
          since,
        });
      },
    },
  },
});
