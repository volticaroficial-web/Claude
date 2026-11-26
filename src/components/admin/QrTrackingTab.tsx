import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  QrCode, RefreshCw, Smartphone, Monitor, Tablet, MapPin, Target,
  ChevronDown, ChevronRight, Clock, Calendar, FileText, Users, Globe,
  Trash2, FileDown,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from "recharts";
import { toast } from "sonner";
import { clearQrTestData } from "@/lib/qr-admin.functions";
import { generateQrTrackingPdf, downloadBlob } from "@/lib/qr-tracking-pdf";

type Scan = {
  id: number;
  campaign_id: number | null;
  session_id: string;
  kind: string | null;
  ip: string | null;
  user_agent: string | null;
  referer: string | null;
  device_type: string | null;
  os: string | null;
  browser: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  confidence: string;
  landed_path: string | null;
  is_pwa: boolean | null;
  created_at: string;
};

type Conv = {
  id: number;
  scan_id: number | null;
  campaign_id: number | null;
  kind: string;
  ref_id: string | null;
  amount_cents: number | null;
  created_at: string;
};

type Campaign = {
  id: number;
  slug: string;
  name: string;
  location: string | null;
  starts_at: string;
  ends_at: string;
  notify_admin_each_scan: boolean;
};

type Period = "24h" | "7d" | "30d" | "all";

function DeviceIcon({ type }: { type: string | null }) {
  if (type === "mobile") return <Smartphone className="h-4 w-4" />;
  if (type === "tablet") return <Tablet className="h-4 w-4" />;
  return <Monitor className="h-4 w-4" />;
}

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#f97316", "#84cc16"];

export default function QrTrackingTab() {
  const [tick, setTick] = useState(0);
  const [period, setPeriod] = useState<Period>("7d");

  const campaignsQ = useQuery({
    queryKey: ["qr_campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("qr_campaigns")
        .select("*")
        .order("starts_at", { ascending: false });
      if (error) throw error;
      return (data || []) as Campaign[];
    },
  });

  const scansQ = useQuery({
    queryKey: ["qr_scans", tick],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("qr_scans")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data || []) as Scan[];
    },
  });

  const convQ = useQuery({
    queryKey: ["qr_conv", tick],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("qr_scan_conversions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data || []) as Conv[];
    },
  });

  // Realtime
  useEffect(() => {
    const channel = supabase
      .channel("qr_admin")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "qr_scans" }, () => setTick((t) => t + 1))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "qr_scan_conversions" }, () => setTick((t) => t + 1))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const allScans = scansQ.data || [];
  const allConv = convQ.data || [];

  // Filtro por período
  const cutoff = useMemo(() => {
    const now = Date.now();
    if (period === "24h") return now - 24 * 3600 * 1000;
    if (period === "7d") return now - 7 * 86400 * 1000;
    if (period === "30d") return now - 30 * 86400 * 1000;
    return 0;
  }, [period]);

  const scans = useMemo(
    () => allScans.filter((s) => +new Date(s.created_at) >= cutoff),
    [allScans, cutoff],
  );
  const conv = useMemo(
    () => allConv.filter((c) => +new Date(c.created_at) >= cutoff),
    [allConv, cutoff],
  );

  const total = scans.length;
  const firstScans = scans.filter((s) => (s.kind ?? "scan") === "scan").length;
  const pageviews = scans.filter((s) => s.kind === "pageview").length;
  const unique = new Set(scans.map((s) => s.session_id)).size;
  const mobile = scans.filter((s) => s.device_type === "mobile").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Rastreamento de QR Code</h2>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border overflow-hidden text-xs">
            {(["24h", "7d", "30d", "all"] as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 ${period === p ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              >
                {p === "24h" ? "24h" : p === "7d" ? "7 dias" : p === "30d" ? "30 dias" : "Tudo"}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => setTick((t) => t + 1)}>
            <RefreshCw className="h-4 w-4 mr-2" /> Atualizar
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const blob = generateQrTrackingPdf({
                scans, conversions: conv, campaigns: campaignsQ.data || [], period,
              });
              downloadBlob(blob, `qr-tracking-${period}-${new Date().toISOString().slice(0, 10)}.pdf`);
              toast.success("PDF gerado.");
            }}
            className="border-emerald-500/50 text-emerald-600 hover:bg-emerald-500/10"
          >
            <FileDown className="h-4 w-4 mr-2" /> Baixar PDF
          </Button>
          <ClearDataButton onCleared={() => setTick((t) => t + 1)} />
        </div>
      </div>

      {/* Campanhas */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {(campaignsQ.data || []).map((c) => {
          const now = Date.now();
          const active = new Date(c.starts_at).getTime() <= now && new Date(c.ends_at).getTime() >= now;
          const campaignScans = scans.filter((s) => s.campaign_id === c.id);
          const firstC = campaignScans.filter((s) => (s.kind ?? "scan") === "scan").length;
          const totalC = campaignScans.length;
          const convC = conv.filter((x) => x.campaign_id === c.id).length;
          return (
            <Card key={c.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span className="truncate">{c.name}</span>
                  {active ? (
                    <Badge className="bg-green-500/15 text-green-700 hover:bg-green-500/15">Ativa</Badge>
                  ) : (
                    <Badge variant="outline">Encerrada</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-1">
                {c.location && <div className="flex items-center gap-1"><MapPin className="h-3 w-3" />{c.location}</div>}
                <div>{new Date(c.starts_at).toLocaleString("pt-BR")} → {new Date(c.ends_at).toLocaleString("pt-BR")}</div>
                <div className="flex gap-4 pt-2 text-foreground font-semibold flex-wrap">
                  <span>{firstC} únicos</span>
                  <span>{totalC} acessos</span>
                  <span className="flex items-center gap-1"><Target className="h-3 w-3" />{convC} conv.</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Métricas */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <Card><CardContent className="pt-4"><div className="text-xs text-muted-foreground">Acessos totais</div><div className="text-2xl font-bold">{total}</div><div className="text-[10px] text-muted-foreground">scans + revisitas</div></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="text-xs text-muted-foreground">Scans únicos</div><div className="text-2xl font-bold">{firstScans}</div><div className="text-[10px] text-muted-foreground">1º acesso da sessão</div></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="text-xs text-muted-foreground">Revisitas</div><div className="text-2xl font-bold">{pageviews}</div><div className="text-[10px] text-muted-foreground">mesma sessão</div></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="text-xs text-muted-foreground">Sessões únicas</div><div className="text-2xl font-bold">{unique}</div><div className="text-[10px] text-muted-foreground">{mobile} em mobile</div></CardContent></Card>
      </div>

      {/* Dashboard analítico */}
      <AnalyticsDashboard scans={scans} />

      {/* Conversões */}
      <Card>
        <CardHeader><CardTitle className="text-sm">Conversões recentes</CardTitle></CardHeader>
        <CardContent>
          {conv.length === 0 ? (
            <div className="text-sm text-muted-foreground">Nenhuma conversão registrada ainda.</div>
          ) : (
            <div className="space-y-2">
              {conv.slice(0, 20).map((c) => (
                <div key={c.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-green-600" />
                    <span className="font-medium">{c.kind}</span>
                    {c.ref_id && <span className="text-xs text-muted-foreground">#{c.ref_id}</span>}
                  </div>
                  <div className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString("pt-BR")}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Scans agrupados por sessão */}
      <Card>
        <CardHeader><CardTitle className="text-sm">Visitantes (agrupados por sessão)</CardTitle></CardHeader>
        <CardContent className="p-0">
          <GroupedScans scans={scans} />
        </CardContent>
      </Card>
    </div>
  );
}

function AnalyticsDashboard({ scans }: { scans: Scan[] }) {
  const data = useMemo(() => {
    // Por hora do dia (0–23)
    const byHour = Array.from({ length: 24 }, (_, h) => ({ hour: `${h.toString().padStart(2, "0")}h`, acessos: 0 }));
    // Por dia da semana
    const dowLabels = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    const byDow = dowLabels.map((d) => ({ dia: d, acessos: 0 }));
    // Por data (timeline)
    const byDate = new Map<string, number>();
    // Páginas
    const byPath = new Map<string, number>();
    // Dispositivos / OS / Browser / Cidade
    const byDevice = new Map<string, number>();
    const byOs = new Map<string, number>();
    const byBrowser = new Map<string, number>();
    const byCity = new Map<string, number>();
    // Sessões (top visitantes)
    const bySession = new Map<string, { count: number; last: string; first: Scan }>();

    for (const s of scans) {
      const d = new Date(s.created_at);
      byHour[d.getHours()].acessos += 1;
      byDow[d.getDay()].acessos += 1;
      const key = d.toISOString().slice(0, 10);
      byDate.set(key, (byDate.get(key) ?? 0) + 1);

      const path = s.landed_path || "/";
      byPath.set(path, (byPath.get(path) ?? 0) + 1);
      byDevice.set(s.device_type || "desconhecido", (byDevice.get(s.device_type || "desconhecido") ?? 0) + 1);
      byOs.set(s.os || "—", (byOs.get(s.os || "—") ?? 0) + 1);
      byBrowser.set(s.browser || "—", (byBrowser.get(s.browser || "—") ?? 0) + 1);
      const city = [s.city, s.region].filter(Boolean).join(", ") || s.country || "—";
      byCity.set(city, (byCity.get(city) ?? 0) + 1);

      const prev = bySession.get(s.session_id);
      if (!prev) bySession.set(s.session_id, { count: 1, last: s.created_at, first: s });
      else {
        prev.count += 1;
        if (+new Date(s.created_at) > +new Date(prev.last)) prev.last = s.created_at;
      }
    }

    const timeline = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, acessos]) => ({
        date: new Date(date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
        acessos,
      }));

    const toSorted = (m: Map<string, number>, n = 8) =>
      Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, value]) => ({ name, value }));

    const topSessions = Array.from(bySession.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 10)
      .map(([sid, v]) => ({ sid, ...v }));

    return {
      byHour, byDow, timeline,
      topPaths: toSorted(byPath, 10),
      devices: toSorted(byDevice, 6),
      os: toSorted(byOs, 6),
      browsers: toSorted(byBrowser, 6),
      cities: toSorted(byCity, 8),
      topSessions,
    };
  }, [scans]);

  if (scans.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-muted-foreground text-center">
          Sem dados no período selecionado.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Clock className="h-4 w-4" /> Acessos por hora do dia</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.byHour}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="hour" fontSize={10} interval={1} />
                <YAxis fontSize={10} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="acessos" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Calendar className="h-4 w-4" /> Acessos por dia da semana</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.byDow}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="dia" fontSize={11} />
                <YAxis fontSize={10} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="acessos" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Evolução de acessos (linha do tempo)</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data.timeline}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="date" fontSize={10} />
              <YAxis fontSize={10} allowDecimals={false} />
              <Tooltip />
              <Line type="monotone" dataKey="acessos" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4" /> Páginas mais acessadas</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {data.topPaths.map((p, i) => {
                const max = data.topPaths[0]?.value || 1;
                const pct = (p.value / max) * 100;
                return (
                  <div key={p.name} className="text-xs">
                    <div className="flex justify-between mb-0.5">
                      <span className="truncate max-w-[70%] font-medium">{i + 1}. {p.name}</span>
                      <span className="text-muted-foreground">{p.value}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Globe className="h-4 w-4" /> Cidades</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {data.cities.map((c, i) => {
                const max = data.cities[0]?.value || 1;
                const pct = (c.value / max) * 100;
                return (
                  <div key={c.name} className="text-xs">
                    <div className="flex justify-between mb-0.5">
                      <span className="truncate max-w-[70%]">{i + 1}. {c.name}</span>
                      <span className="text-muted-foreground">{c.value}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { title: "Dispositivos", data: data.devices },
          { title: "Sistema operacional", data: data.os },
          { title: "Navegador", data: data.browsers },
        ].map((g) => (
          <Card key={g.title}>
            <CardHeader className="pb-2"><CardTitle className="text-sm">{g.title}</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={g.data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} label={(e: any) => e.name}>
                    {g.data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Users className="h-4 w-4" /> Top visitantes (sessões com mais acessos)</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {data.topSessions.map((s, i) => (
              <div key={s.sid} className="flex items-center gap-3 px-4 py-2 text-sm">
                <span className="text-xs text-muted-foreground w-5">{i + 1}.</span>
                <DeviceIcon type={s.first.device_type} />
                <div className="flex-1 min-w-0">
                  <div className="truncate font-medium">
                    {s.first.os ?? "—"} · {s.first.browser ?? "—"} ·{" "}
                    <span className="text-muted-foreground">{[s.first.city, s.first.region].filter(Boolean).join(", ") || s.first.country || "—"}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">Sessão {s.sid.slice(0, 8)}… · último acesso {new Date(s.last).toLocaleString("pt-BR")}</div>
                </div>
                <Badge variant="secondary">{s.count} acessos</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function GroupedScans({ scans }: { scans: Scan[] }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const groups = useMemo(() => {
    const map = new Map<string, Scan[]>();
    for (const s of scans) {
      const arr = map.get(s.session_id) ?? [];
      arr.push(s);
      map.set(s.session_id, arr);
    }
    return Array.from(map.entries())
      .map(([sid, list]) => {
        const sorted = [...list].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
        const first = sorted[0];
        const last = sorted[sorted.length - 1];
        return { sid, list: sorted, first, last, count: list.length };
      })
      .sort((a, b) => +new Date(b.last.created_at) - +new Date(a.last.created_at));
  }, [scans]);

  if (groups.length === 0) {
    return <div className="p-4 text-sm text-muted-foreground">Nenhum acesso registrado ainda.</div>;
  }

  return (
    <div className="max-h-[600px] overflow-auto divide-y">
      {groups.map((g) => {
        const isOpen = !!open[g.sid];
        return (
          <div key={g.sid}>
            <button
              type="button"
              onClick={() => setOpen((o) => ({ ...o, [g.sid]: !o[g.sid] }))}
              className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 text-left"
            >
              {isOpen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
              <DeviceIcon type={g.first.device_type} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">
                  {g.first.os ?? "—"} · {g.first.browser ?? "—"}
                  {" · "}
                  <span className="text-muted-foreground">{[g.first.city, g.first.region].filter(Boolean).join(", ") || g.first.country || "Local desconhecido"}</span>
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  Sessão {g.sid.slice(0, 8)}… · 1º acesso {new Date(g.first.created_at).toLocaleString("pt-BR")} · último {new Date(g.last.created_at).toLocaleString("pt-BR")}
                </div>
              </div>
              <Badge className="shrink-0" variant="secondary">{g.count} {g.count === 1 ? "acesso" : "acessos"}</Badge>
            </button>
            {isOpen && (
              <div className="bg-muted/20 px-3 pb-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th className="py-1">Quando</th>
                      <th className="py-1">Tipo</th>
                      <th className="py-1">Path</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.list.map((s) => {
                      const k = s.kind ?? "scan";
                      return (
                        <tr key={s.id} className="border-t border-border/40">
                          <td className="py-1 whitespace-nowrap">{new Date(s.created_at).toLocaleString("pt-BR")}</td>
                          <td className="py-1">
                            <Badge variant={k === "scan" ? "default" : "outline"} className="text-[10px]">
                              {k === "scan" ? "1º scan" : "revisita"}
                            </Badge>
                          </td>
                          <td className="py-1 max-w-[260px] truncate">{s.landed_path ?? "/"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ClearDataButton({ onCleared }: { onCleared: () => void }) {
  const [loading, setLoading] = useState(false);
  const clearFn = useServerFn(clearQrTestData);

  const handleClear = async () => {
    setLoading(true);
    try {
      await clearFn({ data: {} });
      toast.success("Dados de teste limpos.");
      onCleared();
    } catch (err) {
      toast.error("Falha ao limpar: " + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-red-500/50 text-red-600 hover:bg-red-500/10"
          disabled={loading}
        >
          <Trash2 className="h-4 w-4 mr-2" /> Limpar dados
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Limpar todos os dados de rastreamento?</AlertDialogTitle>
          <AlertDialogDescription>
            Isto apaga <strong>todos</strong> os scans e conversões registrados (de todas
            as campanhas). As campanhas em si são mantidas. Use após concluir os testes.
            Esta ação não pode ser desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleClear}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {loading ? "Limpando…" : "Sim, limpar tudo"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
