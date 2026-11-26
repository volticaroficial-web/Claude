import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, TrendingUp, Wrench, AlertTriangle, Activity, Fuel, Gauge, Battery, Thermometer } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from "recharts";

type Session = {
  id: number;
  started_at: string;
  ended_at: string | null;
  dtcs: unknown;
  summary: unknown;
};

type Sample = { ts: string; pid: string; value_num: number | null };

type ServiceRecord = {
  id: number;
  title: string;
  km_at_service: number | null;
  serviced_at: string;
  maintenance_template_id: number | null;
};

type Vehicle = {
  current_km: number | null;
  model_text: string | null;
  brand_text: string | null;
  version_id: number | null;
};

type Template = {
  id: number;
  type: string;
  title: string;
  interval_km: number | null;
  interval_months: number | null;
  priority: string;
};

// Default intervals for combustion vehicles (km) — used as fallback when no
// model-specific maintenance_templates exist for the vehicle.
const DEFAULT_INTERVALS: Array<{ key: string; title: string; km: number; months: number; priority: string }> = [
  { key: "oleo",          title: "Troca de óleo + filtro",    km: 10000, months: 12, priority: "high" },
  { key: "filtro_ar",     title: "Filtro de ar",              km: 20000, months: 24, priority: "normal" },
  { key: "filtro_cabine", title: "Filtro de ar-condicionado", km: 20000, months: 12, priority: "normal" },
  { key: "velas",         title: "Velas de ignição",          km: 40000, months: 48, priority: "high" },
  { key: "freios_diant",  title: "Pastilhas de freio (dianteiras)", km: 30000, months: 36, priority: "high" },
  { key: "alinhamento",   title: "Alinhamento + balanceamento", km: 10000, months: 12, priority: "low" },
  { key: "correia",       title: "Correia dentada",           km: 60000, months: 60, priority: "high" },
];

export function ObdAnalytics({ vehicleId }: { vehicleId: number }) {
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [lastSamples, setLastSamples] = useState<Sample[]>([]);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);

      const [{ data: sess }, { data: veh }, { data: svc }] = await Promise.all([
        supabase
          .from("obd_sessions")
          .select("id, started_at, ended_at, dtcs, summary")
          .eq("user_vehicle_id", vehicleId)
          .order("started_at", { ascending: false })
          .limit(30),
        supabase
          .from("user_vehicles")
          .select("current_km, model_text, brand_text, version_id")
          .eq("id", vehicleId)
          .maybeSingle(),
        supabase
          .from("service_records")
          .select("id, title, km_at_service, serviced_at, maintenance_template_id")
          .eq("user_vehicle_id", vehicleId)
          .order("serviced_at", { ascending: false }),
      ]);

      const sessionList = (sess ?? []) as Session[];
      const lastSession = sessionList[0];
      let samples: Sample[] = [];
      if (lastSession) {
        const { data: smp } = await supabase
          .from("obd_samples")
          .select("ts, pid, value_num")
          .eq("session_id", lastSession.id)
          .order("ts", { ascending: true });
        samples = (smp ?? []) as Sample[];
      }

      // Try to load model-specific templates
      let tpls: Template[] = [];
      if (veh?.version_id) {
        const { data: ver } = await supabase
          .from("vehicle_versions")
          .select("model_id")
          .eq("id", veh.version_id)
          .maybeSingle();
        if (ver?.model_id) {
          const { data: t } = await supabase
            .from("maintenance_templates")
            .select("id, type, title, interval_km, interval_months, priority")
            .eq("model_id", ver.model_id);
          tpls = (t ?? []) as Template[];
        }
      }

      if (!alive) return;
      setSessions(sessionList);
      setLastSamples(samples);
      setVehicle((veh ?? null) as Vehicle | null);
      setServices((svc ?? []) as ServiceRecord[]);
      setTemplates(tpls);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [vehicleId]);

  // === Charts: time-series from last session ===
  const timeSeries = useMemo(() => {
    if (lastSamples.length === 0) return null;
    const t0 = new Date(lastSamples[0].ts).getTime();
    // Group by second offset
    const buckets: Record<number, Record<string, number>> = {};
    for (const s of lastSamples) {
      if (s.value_num == null) continue;
      const sec = Math.round((new Date(s.ts).getTime() - t0) / 1000);
      (buckets[sec] ||= {})[s.pid] = Number(s.value_num);
    }
    return Object.entries(buckets)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([sec, vals]) => ({ t: Number(sec), ...vals }));
  }, [lastSamples]);

  // === Health KPIs from last session summary ===
  const lastSummary = useMemo(() => {
    const s = sessions[0];
    if (!s) return null;
    return (s.summary ?? {}) as Record<string, { min: number; avg: number; max: number; unit: string; label: string }>;
  }, [sessions]);

  // === Idle ratio (% time RPM < 1100 in last session) ===
  const idleRatio = useMemo(() => {
    const rpms = lastSamples.filter((s) => s.pid === "010C" && s.value_num != null);
    if (rpms.length < 5) return null;
    const idle = rpms.filter((s) => Number(s.value_num) < 1100).length;
    return Math.round((idle / rpms.length) * 100);
  }, [lastSamples]);

  // === DTC frequency across sessions ===
  const dtcFreq = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of sessions) {
      const arr = Array.isArray(s.dtcs) ? (s.dtcs as string[]) : [];
      for (const c of arr) map[c] = (map[c] ?? 0) + 1;
    }
    return Object.entries(map)
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [sessions]);

  // === Predictive maintenance ===
  const predictions = useMemo(() => {
    const currentKm = vehicle?.current_km ?? 0;
    const items: Array<{
      title: string;
      priority: string;
      lastKm: number | null;
      lastDate: string | null;
      nextKm: number | null;
      nextDate: Date | null;
      kmLeft: number | null;
      daysLeft: number | null;
      status: "overdue" | "soon" | "ok" | "unknown";
    }> = [];

    const rules = templates.length > 0
      ? templates.map((t) => ({
          key: String(t.id),
          title: t.title,
          km: t.interval_km ?? 0,
          months: t.interval_months ?? 0,
          priority: t.priority,
          matchTitle: t.title.toLowerCase(),
        }))
      : DEFAULT_INTERVALS.map((d) => ({
          key: d.key,
          title: d.title,
          km: d.km,
          months: d.months,
          priority: d.priority,
          matchTitle: d.title.toLowerCase(),
        }));

    for (const rule of rules) {
      // Match latest service whose title contains a keyword from rule title
      const tokens = rule.matchTitle.split(/\s+/).filter((w) => w.length > 3);
      const matched = services.find((s) =>
        tokens.some((tk) => s.title.toLowerCase().includes(tk)),
      );

      const lastKm = matched?.km_at_service ?? null;
      const lastDate = matched?.serviced_at ?? null;

      let nextKm: number | null = null;
      let nextDate: Date | null = null;
      if (rule.km > 0 && lastKm != null) nextKm = lastKm + rule.km;
      else if (rule.km > 0 && currentKm > 0) nextKm = Math.ceil(currentKm / rule.km) * rule.km;

      if (rule.months > 0 && lastDate) {
        const d = new Date(lastDate);
        d.setMonth(d.getMonth() + rule.months);
        nextDate = d;
      }

      const kmLeft = nextKm != null && currentKm ? nextKm - currentKm : null;
      const daysLeft = nextDate ? Math.round((nextDate.getTime() - Date.now()) / 86400000) : null;

      let status: "overdue" | "soon" | "ok" | "unknown" = "unknown";
      if (kmLeft != null || daysLeft != null) {
        const kmBad = kmLeft != null && kmLeft <= 0;
        const dateBad = daysLeft != null && daysLeft <= 0;
        const kmSoon = kmLeft != null && kmLeft <= 1500;
        const dateSoon = daysLeft != null && daysLeft <= 30;
        if (kmBad || dateBad) status = "overdue";
        else if (kmSoon || dateSoon) status = "soon";
        else status = "ok";
      }

      items.push({
        title: rule.title,
        priority: rule.priority,
        lastKm,
        lastDate,
        nextKm,
        nextDate,
        kmLeft,
        daysLeft,
        status,
      });
    }

    // Order: overdue → soon → ok → unknown
    const order = { overdue: 0, soon: 1, ok: 2, unknown: 3 } as const;
    return items.sort((a, b) => order[a.status] - order[b.status]);
  }, [vehicle, services, templates]);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
        Carregando analytics OBD…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi
          icon={<Gauge className="w-4 h-4" />}
          label="Sessões OBD"
          value={String(sessions.length)}
          hint={sessions[0] ? `Última: ${new Date(sessions[0].started_at).toLocaleDateString("pt-BR")}` : "Nenhuma"}
        />
        <Kpi
          icon={<Activity className="w-4 h-4" />}
          label="RPM médio (últ.)"
          value={lastSummary?.["010C"]?.avg ? Math.round(lastSummary["010C"].avg).toString() : "—"}
          hint={lastSummary?.["010C"] ? `máx ${Math.round(lastSummary["010C"].max)} rpm` : ""}
        />
        <Kpi
          icon={<Thermometer className="w-4 h-4" />}
          label="Temp. máx (últ.)"
          value={lastSummary?.["0105"]?.max ? `${Math.round(lastSummary["0105"].max)} °C` : "—"}
          hint={lastSummary?.["0105"] ? `média ${Math.round(lastSummary["0105"].avg)} °C` : ""}
          tone={lastSummary?.["0105"]?.max && lastSummary["0105"].max > 105 ? "danger" : "ok"}
        />
        <Kpi
          icon={<Battery className="w-4 h-4" />}
          label="Bateria 12V (méd.)"
          value={lastSummary?.["0142"]?.avg ? `${lastSummary["0142"].avg.toFixed(1)} V` : "—"}
          tone={
            lastSummary?.["0142"]?.avg
              ? lastSummary["0142"].avg < 12.2 ? "danger" : lastSummary["0142"].avg < 12.6 ? "warn" : "ok"
              : undefined
          }
          hint={lastSummary?.["0142"]?.avg && lastSummary["0142"].avg < 12.2 ? "Bateria fraca" : ""}
        />
      </div>

      {/* Driving profile */}
      {idleRatio != null && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" /> Perfil de condução (última sessão)
          </h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-500 text-xs">Tempo em marcha lenta</p>
              <p className="text-slate-900 font-bold text-2xl">{idleRatio}%</p>
              <p className="text-slate-500 text-xs mt-1">
                {idleRatio > 40 ? "Trânsito pesado / muito tempo parado." : idleRatio > 20 ? "Condução urbana típica." : "Predominantemente em movimento."}
              </p>
            </div>
            <div>
              <p className="text-slate-500 text-xs">Velocidade máx (últ.)</p>
              <p className="text-slate-900 font-bold text-2xl">
                {lastSummary?.["010D"]?.max ? `${Math.round(lastSummary["010D"].max)} km/h` : "—"}
              </p>
              <p className="text-slate-500 text-xs mt-1">
                Média: {lastSummary?.["010D"]?.avg ? `${Math.round(lastSummary["010D"].avg)} km/h` : "—"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Chart: last session RPM + Speed */}
      {timeSeries && timeSeries.length > 1 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600" /> RPM e velocidade — última sessão
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" tick={{ fontSize: 11 }} label={{ value: "segundos", position: "insideBottom", offset: -2, fontSize: 10 }} />
                <YAxis yAxisId="rpm" orientation="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="kmh" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line yAxisId="rpm" type="monotone" dataKey="010C" stroke="#2563eb" name="RPM" dot={false} strokeWidth={2} />
                <Line yAxisId="kmh" type="monotone" dataKey="010D" stroke="#10b981" name="km/h" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Chart: temperature */}
      {timeSeries && timeSeries.some((p) => "0105" in p) && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Thermometer className="w-4 h-4 text-rose-600" /> Temperatura do motor
          </h4>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={[0, 130]} />
                <Tooltip />
                <Line type="monotone" dataKey="0105" stroke="#e11d48" name="°C arrefecimento" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* DTC frequency */}
      {dtcFreq.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Códigos de falha recorrentes
          </h4>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dtcFreq}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Quantas vezes cada código apareceu nas últimas {sessions.length} sessões. Códigos recorrentes geralmente indicam um problema crônico.
          </p>
        </div>
      )}

      {/* Predictive maintenance */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
          <Wrench className="w-4 h-4 text-blue-600" /> Manutenção preditiva
        </h4>
        <p className="text-xs text-slate-500 mb-3">
          KM atual: <strong>{(vehicle?.current_km ?? 0).toLocaleString("pt-BR")} km</strong> ·{" "}
          {templates.length > 0 ? "intervalos do fabricante" : "intervalos padrão (combustão)"}
        </p>
        <ul className="divide-y divide-slate-100">
          {predictions.map((p) => (
            <li key={p.title} className="py-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{p.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {p.lastKm != null
                    ? `Último: ${p.lastKm.toLocaleString("pt-BR")} km` + (p.lastDate ? ` · ${new Date(p.lastDate).toLocaleDateString("pt-BR")}` : "")
                    : "Sem registro anterior"}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {p.nextKm != null && <>Próx: <strong>{p.nextKm.toLocaleString("pt-BR")} km</strong></>}
                  {p.nextKm != null && p.nextDate ? " · " : ""}
                  {p.nextDate && <>até <strong>{p.nextDate.toLocaleDateString("pt-BR")}</strong></>}
                </p>
              </div>
              <StatusPill status={p.status} kmLeft={p.kmLeft} daysLeft={p.daysLeft} />
            </li>
          ))}
        </ul>
      </div>

      {/* Fuel level trend across sessions */}
      {sessions.length >= 2 && sessions.some((s) => (s.summary as Record<string, { avg: number }> | null)?.["012F"]) && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Fuel className="w-4 h-4 text-amber-600" /> Nível de combustível por sessão
          </h4>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...sessions]
                  .reverse()
                  .map((s) => {
                    const sum = (s.summary ?? {}) as Record<string, { avg: number }>;
                    return {
                      date: new Date(s.started_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
                      fuel: sum["012F"]?.avg ? Math.round(sum["012F"].avg) : 0,
                    };
                  })}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="fuel" fill="#f59e0b" name="% médio" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

function Kpi({ icon, label, value, hint, tone }: { icon: React.ReactNode; label: string; value: string; hint?: string; tone?: "ok" | "warn" | "danger" }) {
  const toneCls = tone === "danger" ? "border-red-200 bg-red-50"
    : tone === "warn" ? "border-amber-200 bg-amber-50"
    : "border-slate-200 bg-white";
  return (
    <div className={`border rounded-2xl p-4 ${toneCls}`}>
      <div className="flex items-center gap-2 text-slate-500 text-xs">{icon}<span>{label}</span></div>
      <p className="text-slate-900 font-bold text-xl mt-1">{value}</p>
      {hint && <p className="text-slate-500 text-[11px] mt-0.5">{hint}</p>}
    </div>
  );
}

function StatusPill({ status, kmLeft, daysLeft }: { status: "overdue" | "soon" | "ok" | "unknown"; kmLeft: number | null; daysLeft: number | null }) {
  if (status === "unknown") return <span className="text-[11px] text-slate-400 whitespace-nowrap">sem dados</span>;
  const cls = status === "overdue"
    ? "bg-red-100 text-red-800 border-red-200"
    : status === "soon"
      ? "bg-amber-100 text-amber-800 border-amber-200"
      : "bg-emerald-100 text-emerald-800 border-emerald-200";
  const txt = status === "overdue"
    ? "Vencida"
    : status === "soon"
      ? kmLeft != null && kmLeft <= 1500 ? `Em ~${kmLeft} km` : daysLeft != null ? `Em ~${daysLeft}d` : "Em breve"
      : kmLeft != null ? `${kmLeft.toLocaleString("pt-BR")} km` : daysLeft != null ? `${daysLeft}d` : "OK";
  return <span className={`text-[11px] font-semibold border rounded-full px-2 py-0.5 whitespace-nowrap ${cls}`}>{txt}</span>;
}
