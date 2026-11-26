/**
 * Aba "Cadastros" — acompanhamento em tempo real de novos usuários, veículos,
 * oficinas/serviços e eletropostos: totais, gráfico diário, listas navegáveis
 * com busca/paginação (sem precisar baixar CSV) e exportação opcional.
 */
import { useMemo, useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import {
  Download, RefreshCw, Users, Car, Store, BatteryCharging, Search,
  ChevronLeft, ChevronRight, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { getSignupsOverview, exportSignups, listSignups, type SignupRow } from "@/lib/admin-signups.functions";

const RANGES = [
  { label: "30 dias", days: 30 },
  { label: "90 dias", days: 90 },
  { label: "1 ano", days: 365 },
];

type Entity = "users" | "vehicles" | "workshops" | "stations";

const ENTITIES: Array<{ key: Entity; label: string; icon: typeof Users }> = [
  { key: "users", label: "Usuários", icon: Users },
  { key: "vehicles", label: "Veículos", icon: Car },
  { key: "workshops", label: "Oficinas", icon: Store },
  { key: "stations", label: "Eletropostos", icon: BatteryCharging },
];

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const cols = Object.keys(rows[0]!);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

/** Baixa o CSV; em WebView (app) abre em nova aba quando o download é bloqueado. */
function download(name: string, content: string) {
  const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    window.open(url, "_blank");
  }
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function SignupsTab() {
  const [days, setDays] = useState(90);
  const [exporting, setExporting] = useState<string | null>(null);
  const [entity, setEntity] = useState<Entity>("users");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<SignupRow | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin", "signups", days],
    queryFn: () => getSignupsOverview({ data: { days } }),
    refetchInterval: 60000,
  });

  const listQ = useQuery({
    queryKey: ["admin", "signups-list", entity, days, q, page],
    queryFn: () => listSignups({ data: { entity, days, q, page } }),
    placeholderData: keepPreviousData,
  });

  const cards = useMemo(
    () => [
      { key: "users" as Entity, label: "Novos usuários", icon: Users, value: data?.totals.users ?? 0 },
      { key: "vehicles" as Entity, label: "Veículos cadastrados", icon: Car, value: data?.totals.vehicles ?? 0 },
      { key: "workshops" as Entity, label: "Oficinas / serviços", icon: Store, value: data?.totals.workshops ?? 0 },
      { key: "stations" as Entity, label: "Eletropostos", icon: BatteryCharging, value: data?.totals.stations ?? 0 },
    ],
    [data],
  );

  const handleExport = async (ent: Entity) => {
    setExporting(ent);
    try {
      const res = await exportSignups({ data: { entity: ent, days } });
      if (!res.rows.length) {
        toast.info("Nada para exportar neste período.");
        return;
      }
      download(`volticar-${ent}-${days}d.csv`, toCsv(res.rows as Array<Record<string, unknown>>));
      toast.success(`Exportado: ${res.rows.length} registros.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao exportar");
    } finally {
      setExporting(null);
    }
  };

  const total = listQ.data?.total ?? 0;
  const pageSize = listQ.data?.pageSize ?? 25;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((r) => (
          <Button
            key={r.days}
            size="sm"
            variant={days === r.days ? "default" : "outline"}
            onClick={() => { setDays(r.days); setPage(1); }}
          >
            {r.label}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${isFetching ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => { setEntity(c.key); setPage(1); }}
            className="text-left"
          >
            <Card className={entity === c.key ? "border-primary" : undefined}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-xs">
                  <c.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{c.label}</span>
                </div>
                <p className="text-2xl font-bold mt-1">{isLoading ? "—" : c.value}</p>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Cadastros por dia</CardTitle>
        </CardHeader>
        <CardContent className="h-60 sm:h-72 px-2 sm:px-6">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : (data?.series.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">Sem cadastros neste período.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data!.series}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" fontSize={11} />
                <YAxis allowDecimals={false} fontSize={11} width={28} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="users" name="Usuários" stroke="#22c55e" dot={false} />
                <Line type="monotone" dataKey="vehicles" name="Veículos" stroke="#3b82f6" dot={false} />
                <Line type="monotone" dataKey="workshops" name="Oficinas" stroke="#f59e0b" dot={false} />
                <Line type="monotone" dataKey="stations" name="Eletropostos" stroke="#a855f7" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Listagem detalhada — sem precisar baixar arquivo */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Cadastros detalhados</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Tabs value={entity} onValueChange={(v) => { setEntity(v as Entity); setPage(1); }}>
            <div className="-mx-1 overflow-x-auto px-1 pb-1">
              <TabsList className="inline-flex w-max min-w-full justify-start gap-1">
                {ENTITIES.map((e) => (
                  <TabsTrigger key={e.key} value={e.key} className="text-xs sm:text-sm">
                    <e.icon className="h-3.5 w-3.5 mr-1.5" />
                    {e.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            {ENTITIES.map((e) => (
              <TabsContent key={e.key} value={e.key} className="mt-3 space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      className="pl-9"
                      placeholder="Buscar por nome, e-mail, cidade..."
                      value={q}
                      onChange={(ev) => { setQ(ev.target.value); setPage(1); }}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="sm:w-auto"
                    disabled={exporting === e.key}
                    onClick={() => handleExport(e.key)}
                  >
                    <Download className="h-3.5 w-3.5 mr-1.5" />
                    {exporting === e.key ? "Exportando..." : "Exportar CSV"}
                  </Button>
                </div>

                {listQ.isLoading ? (
                  <div className="py-8 text-center"><Loader2 className="h-5 w-5 animate-spin inline" /></div>
                ) : (listQ.data?.rows.length ?? 0) === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Nenhum cadastro encontrado neste período.
                  </p>
                ) : (
                  <>
                    {/* Cartões (mobile) */}
                    <div className="space-y-2 md:hidden">
                      {(listQ.data?.rows ?? []).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setDetail(r)}
                          className="w-full text-left rounded-lg border p-3 hover:bg-muted/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium text-sm truncate">{r.title}</div>
                              {r.subtitle && (
                                <div className="text-xs text-muted-foreground truncate">{r.subtitle}</div>
                              )}
                            </div>
                            {r.badge && <Badge variant="secondary" className="shrink-0 text-[10px]">{r.badge}</Badge>}
                          </div>
                          <div className="mt-1.5 grid gap-0.5 text-[11px] text-muted-foreground">
                            {r.fields.slice(0, 3).map((f) => (
                              <div key={f.label} className="truncate">
                                <span className="font-medium text-foreground/70">{f.label}:</span> {f.value}
                              </div>
                            ))}
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Tabela (desktop) */}
                    <div className="hidden md:block overflow-x-auto rounded-md border">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 text-left font-medium">Registro</th>
                            <th className="px-3 py-2 text-left font-medium">Detalhes</th>
                            <th className="px-3 py-2 text-left font-medium">Situação</th>
                            <th className="px-3 py-2 text-left font-medium">Cadastro</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(listQ.data?.rows ?? []).map((r) => (
                            <tr
                              key={r.id}
                              className="border-t cursor-pointer hover:bg-muted/30"
                              onClick={() => setDetail(r)}
                            >
                              <td className="px-3 py-2">
                                <div className="font-medium">{r.title}</div>
                                {r.subtitle && <div className="text-xs text-muted-foreground">{r.subtitle}</div>}
                              </td>
                              <td className="px-3 py-2 text-xs text-muted-foreground">
                                {r.fields.slice(0, 3).map((f) => `${f.label}: ${f.value}`).join(" · ")}
                              </td>
                              <td className="px-3 py-2 text-xs">
                                {r.badge ? <Badge variant="secondary">{r.badge}</Badge> : "—"}
                              </td>
                              <td className="px-3 py-2 text-xs text-muted-foreground whitespace-nowrap">
                                {r.created_at ? new Date(r.created_at).toLocaleString("pt-BR") : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        {total} registro(s) · página {page} de {lastPage}
                      </span>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={page <= 1 || listQ.isFetching}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={page >= lastPage || listQ.isFetching}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Aparelhos com o app (por versão)</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {(data?.devices ?? []).map((d) => (
              <div
                key={`${d.platform}-${d.app_version}`}
                className="flex items-center justify-between gap-2 px-4 py-2 text-sm"
              >
                <span className="capitalize truncate">{d.platform}</span>
                <span className="text-muted-foreground truncate">versão {d.app_version}</span>
                <span className="font-semibold shrink-0">{d.devices}</span>
              </div>
            ))}
            {(data?.devices.length ?? 0) === 0 && (
              <p className="px-4 py-3 text-sm text-muted-foreground">Nenhum aparelho registrado.</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">{detail?.title}</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-2 text-sm">
              {detail.subtitle && <p className="text-muted-foreground">{detail.subtitle}</p>}
              {detail.badge && <Badge variant="secondary">{detail.badge}</Badge>}
              <div className="divide-y rounded-md border">
                {detail.fields.map((f) => (
                  <div key={f.label} className="flex justify-between gap-3 px-3 py-2">
                    <span className="text-muted-foreground">{f.label}</span>
                    <span className="text-right break-words">{f.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
