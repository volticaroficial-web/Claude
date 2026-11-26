/**
 * Painel "Cadastros" do admin: acompanha em tempo real quem entrou na VoltiCar
 * (usuários, veículos, oficinas/serviços, eletropostos) com série diária para
 * gráfico, resumo por plataforma do app e exportação em CSV.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const RangeSchema = z.object({ days: z.number().int().min(7).max(365).default(90) });

type AdminCtx = { supabase: unknown; userId: string };

async function assertAdmin(context: AdminCtx) {
  const { data: isAdmin } = await (
    context.supabase as {
      rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: unknown }>;
    }
  ).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Forbidden");
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

export type SignupsOverview = {
  totals: { users: number; vehicles: number; workshops: number; stations: number };
  series: Array<{
    day: string;
    users: number;
    vehicles: number;
    workshops: number;
    stations: number;
  }>;
  devices: Array<{ platform: string; app_version: string; devices: number }>;
};

export const getSignupsOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RangeSchema.parse(d ?? {}))
  .handler(async ({ data, context }): Promise<SignupsOverview> => {
    await assertAdmin(context as AdminCtx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - data.days * 86400000).toISOString();

    const [users, vehicles, workshops, stations, devices] = await Promise.all([
      supabaseAdmin.from("users").select("created_at").gte("created_at", since),
      supabaseAdmin.from("user_vehicles").select("created_at").gte("created_at", since),
      supabaseAdmin.from("workshops").select("created_at").gte("created_at", since),
      supabaseAdmin.from("charging_stations").select("created_at").gte("created_at", since),
      supabaseAdmin.from("push_subscriptions").select("platform, app_version"),
    ]);

    const buckets = new Map<string, SignupsOverview["series"][number]>();
    const ensure = (day: string) => {
      let b = buckets.get(day);
      if (!b) {
        b = { day, users: 0, vehicles: 0, workshops: 0, stations: 0 };
        buckets.set(day, b);
      }
      return b;
    };
    const fill = (
      rows: Array<{ created_at: string | null }> | null,
      key: keyof Omit<SignupsOverview["series"][number], "day">,
    ) => {
      for (const r of rows ?? []) {
        if (!r.created_at) continue;
        ensure(dayKey(r.created_at))[key] += 1;
      }
    };
    fill(users.data as never, "users");
    fill(vehicles.data as never, "vehicles");
    fill(workshops.data as never, "workshops");
    fill(stations.data as never, "stations");

    const deviceMap = new Map<string, { platform: string; app_version: string; devices: number }>();
    for (const d of devices.data ?? []) {
      const platform = (d.platform as string | null) ?? "desconhecida";
      const app_version = (d.app_version as string | null) ?? "desconhecida";
      const key = `${platform}|${app_version}`;
      const cur = deviceMap.get(key) ?? { platform, app_version, devices: 0 };
      cur.devices += 1;
      deviceMap.set(key, cur);
    }

    return {
      totals: {
        users: users.data?.length ?? 0,
        vehicles: vehicles.data?.length ?? 0,
        workshops: workshops.data?.length ?? 0,
        stations: stations.data?.length ?? 0,
      },
      series: Array.from(buckets.values()).sort((a, b) => a.day.localeCompare(b.day)),
      devices: Array.from(deviceMap.values()).sort((a, b) => b.devices - a.devices),
    };
  });

const ExportSchema = z.object({
  entity: z.enum(["users", "vehicles", "workshops", "stations"]),
  days: z.number().int().min(7).max(365).default(90),
});

const ListSchema = z.object({
  entity: z.enum(["users", "vehicles", "workshops", "stations"]),
  days: z.number().int().min(7).max(365).default(90),
  q: z.string().trim().max(120).default(""),
  page: z.number().int().min(1).max(500).default(1),
});

export type SignupRow = {
  id: number;
  title: string;
  subtitle: string | null;
  created_at: string | null;
  badge: string | null;
  fields: Array<{ label: string; value: string }>;
};

/** Lista paginada e pesquisável dos cadastros, para visualizar sem baixar CSV. */
export const listSignups = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ rows: SignupRow[]; total: number; page: number; pageSize: number }> => {
    await assertAdmin(context as AdminCtx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - data.days * 86400000).toISOString();
    const PAGE_SIZE = 25;
    const from = (data.page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const q = data.q;
    const fmtDate = (v: string | null) => (v ? new Date(v).toLocaleString("pt-BR") : "—");

    if (data.entity === "users") {
      let query = supabaseAdmin
        .from("users")
        .select("id, name, email, phone, email_verified, created_at", { count: "exact" })
        .gte("created_at", since);
      if (q) query = query.or(`name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
      const { data: rows, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, to);
      if (error) throw error;
      const ids = (rows ?? []).map((r) => r.id);
      const vehicleCount = new Map<number, number>();
      if (ids.length) {
        const { data: vs } = await supabaseAdmin
          .from("user_vehicles")
          .select("user_id")
          .in("user_id", ids);
        for (const v of vs ?? []) vehicleCount.set(v.user_id, (vehicleCount.get(v.user_id) ?? 0) + 1);
      }
      return {
        rows: (rows ?? []).map((r) => ({
          id: r.id,
          title: r.name || r.email,
          subtitle: r.email,
          created_at: r.created_at,
          badge: r.email_verified ? "E-mail verificado" : "E-mail não verificado",
          fields: [
            { label: "Telefone", value: r.phone ?? "—" },
            { label: "Veículos cadastrados", value: String(vehicleCount.get(r.id) ?? 0) },
            { label: "Cadastro", value: fmtDate(r.created_at) },
          ],
        })),
        total: count ?? 0,
        page: data.page,
        pageSize: PAGE_SIZE,
      };
    }

    if (data.entity === "vehicles") {
      let query = supabaseAdmin
        .from("user_vehicles")
        .select("id, user_id, brand_text, model_text, purchase_year, current_km, license_plate, created_at", {
          count: "exact",
        })
        .gte("created_at", since);
      if (q) query = query.or(`brand_text.ilike.%${q}%,model_text.ilike.%${q}%,license_plate.ilike.%${q}%`);
      const { data: rows, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, to);
      if (error) throw error;
      const ownerIds = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
      const owners = new Map<number, { name: string; email: string }>();
      if (ownerIds.length) {
        const { data: us } = await supabaseAdmin.from("users").select("id, name, email").in("id", ownerIds);
        for (const u of us ?? []) owners.set(u.id, { name: u.name, email: u.email });
      }
      return {
        rows: (rows ?? []).map((r) => {
          const owner = owners.get(r.user_id);
          return {
            id: r.id,
            title: `${r.brand_text ?? "—"} ${r.model_text ?? ""}`.trim(),
            subtitle: owner ? `${owner.name} · ${owner.email}` : `Usuário #${r.user_id}`,
            created_at: r.created_at,
            badge: r.purchase_year ? String(r.purchase_year) : null,
            fields: [
              { label: "Placa", value: r.license_plate ?? "—" },
              { label: "Quilometragem", value: `${r.current_km ?? 0} km` },
              { label: "Cadastro", value: fmtDate(r.created_at) },
            ],
          };
        }),
        total: count ?? 0,
        page: data.page,
        pageSize: PAGE_SIZE,
      };
    }

    if (data.entity === "workshops") {
      let query = supabaseAdmin
        .from("workshops")
        .select("id, name, city, state, phone, whatsapp, provider_type, service_types, subscription_status, slug, created_at", {
          count: "exact",
        })
        .gte("created_at", since);
      if (q) query = query.or(`name.ilike.%${q}%,city.ilike.%${q}%,state.ilike.%${q}%`);
      const { data: rows, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, to);
      if (error) throw error;
      return {
        rows: (rows ?? []).map((r) => ({
          id: r.id,
          title: r.name,
          subtitle: `${r.city}/${r.state}`,
          created_at: r.created_at,
          badge: r.subscription_status === "active" ? "Assinatura ativa" : r.subscription_status,
          fields: [
            { label: "Tipo", value: r.provider_type ?? "—" },
            { label: "Serviços", value: (r.service_types ?? []).join(", ") || "—" },
            { label: "Telefone", value: r.phone ?? r.whatsapp ?? "—" },
            { label: "Página", value: `/oficina/${r.slug}` },
            { label: "Cadastro", value: fmtDate(r.created_at) },
          ],
        })),
        total: count ?? 0,
        page: data.page,
        pageSize: PAGE_SIZE,
      };
    }

    let query = supabaseAdmin
      .from("charging_stations")
      .select("id, name, city, state, address, connector_type, power_kw, price_type, status, source, created_at", {
        count: "exact",
      })
      .gte("created_at", since);
    if (q) query = query.or(`name.ilike.%${q}%,city.ilike.%${q}%,state.ilike.%${q}%`);
    const { data: rows, count, error } = await query
      .order("created_at", { ascending: false })
      .range(from, to);
    if (error) throw error;
    return {
      rows: (rows ?? []).map((r) => ({
        id: r.id,
        title: r.name,
        subtitle: `${r.city}/${r.state}`,
        created_at: r.created_at,
        badge: r.status ?? null,
        fields: [
          { label: "Endereço", value: r.address ?? "—" },
          { label: "Conector", value: r.connector_type ?? "—" },
          { label: "Potência", value: `${r.power_kw ?? 0} kW` },
          { label: "Cobrança", value: r.price_type ?? "—" },
          { label: "Origem", value: r.source ?? "—" },
          { label: "Cadastro", value: fmtDate(r.created_at) },
        ],
      })),
      total: count ?? 0,
      page: data.page,
      pageSize: PAGE_SIZE,
    };
  });

/** Retorna linhas prontas para virar CSV no navegador. */
export const exportSignups = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ExportSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as AdminCtx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - data.days * 86400000).toISOString();

    if (data.entity === "users") {
      const { data: rows, error } = await supabaseAdmin
        .from("users")
        .select("id, name, email, phone, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return { rows: rows ?? [] };
    }
    if (data.entity === "vehicles") {
      const { data: rows, error } = await supabaseAdmin
        .from("user_vehicles")
        .select("id, user_id, brand_text, model_text, purchase_year, current_km, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return { rows: rows ?? [] };
    }
    if (data.entity === "workshops") {
      const { data: rows, error } = await supabaseAdmin
        .from("workshops")
        .select("id, name, phone, whatsapp, city, state, provider_type, subscription_status, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return { rows: rows ?? [] };
    }
    const { data: rows, error } = await supabaseAdmin
      .from("charging_stations")
      .select("id, name, city, state, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return { rows: rows ?? [] };
  });
