import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, Legend,
} from "recharts";
import { Mail, CheckCircle2, XCircle, ShieldOff, Clock, RefreshCw, Search, Download, Send, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api-fetch";

type Row = {
  id: string;
  message_id: string | null;
  template_name: string | null;
  recipient_email: string | null;
  status: string;
  error_message: string | null;
  metadata: any;
  created_at: string;
};

type Resp = {
  stats: { total: number; sent: number; pending: number; failed: number; suppressed: number };
  timeline: { day: string; sent: number; failed: number; total: number }[];
  byTemplate: { template: string; total: number; sent: number; failed: number }[];
  rows: Row[];
  totalRows: number;
};

const RANGE_OPTIONS = [
  { value: "24h", label: "Últimas 24h" },
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
  { value: "90d", label: "90 dias" },
];

function statusBadge(status: string) {
  const map: Record<string, { label: string; cls: string }> = {
    sent: { label: "Enviado", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
    pending: { label: "Pendente", cls: "bg-amber-100 text-amber-800 border-amber-200" },
    dlq: { label: "Falhou", cls: "bg-red-100 text-red-800 border-red-200" },
    failed: { label: "Falhou", cls: "bg-red-100 text-red-800 border-red-200" },
    bounced: { label: "Devolvido", cls: "bg-red-100 text-red-800 border-red-200" },
    complained: { label: "Reclamação", cls: "bg-red-100 text-red-800 border-red-200" },
    suppressed: { label: "Suprimido", cls: "bg-slate-200 text-slate-700 border-slate-300" },
  };
  const s = map[status] || { label: status, cls: "bg-slate-100 text-slate-700 border-slate-200" };
  return <Badge variant="outline" className={s.cls}>{s.label}</Badge>;
}

function humanTemplate(name: string | null) {
  if (!name) return "—";
  return name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function toCsv(rows: Row[]): string {
  const header = ["created_at", "template_name", "recipient_email", "status", "error_message", "message_id"];
  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push([r.created_at, r.template_name, r.recipient_email, r.status, r.error_message, r.message_id].map(escape).join(","));
  }
  return lines.join("\n");
}

export default function EmailsTab() {
  const [range, setRange] = useState("7d");
  const [template, setTemplate] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 50;

  const [testEmail, setTestEmail] = useState("");
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery<Resp>({
    queryKey: ["admin-emails", range, template, status, search, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        range,
        template,
        status,
        search,
        limit: String(pageSize),
        offset: String(page * pageSize),
      });
      const r = await apiFetch(`/api/admin/emails?${params.toString()}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    },
    staleTime: 30_000,
  });

  const templates = useMemo(
    () => (data?.byTemplate || []).map((t) => t.template).filter(Boolean),
    [data],
  );

  const totalPages = Math.max(1, Math.ceil((data?.totalRows || 0) / pageSize));

  const handleExport = () => {
    if (!data?.rows) return;
    const blob = new Blob([toCsv(data.rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `emails_${range}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = data?.stats;
  const rate = stats && stats.total > 0 ? Math.round((stats.sent / stats.total) * 100) : 0;

  const handleSendTest = async () => {
    const to = testEmail.trim();
    if (!to || !to.includes("@")) {
      setTestResult({ ok: false, message: "Digite um e-mail válido." });
      return;
    }
    setTestLoading(true);
    setTestResult(null);
    try {
      const r = await apiFetch(`/api/public/send-test-email?to=${encodeURIComponent(to)}&name=Admin`);
      const body = await r.json().catch(() => ({}));
      if (r.ok && body.sent === true) {
        setTestResult({ ok: true, message: `E-mail de teste enviado para ${to}. Pode levar alguns minutos para chegar.` });
        setTestEmail("");
      } else if (body.error) {
        setTestResult({ ok: false, message: `Erro: ${body.error}${body.code ? ` (${body.code})` : ""}` });
      } else {
        setTestResult({ ok: false, message: "Falha ao enviar e-mail de teste." });
      }
    } catch (e: any) {
      setTestResult({ ok: false, message: e?.message || "Erro inesperado." });
    } finally {
      setTestLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + filtros */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Mail className="h-5 w-5" />
                Central de E-mails
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                Monitoramento em tempo real de todos os e-mails enviados pela plataforma.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
                <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
                Atualizar
              </Button>
              <Button variant="outline" size="sm" onClick={handleExport} disabled={!data?.rows?.length}>
                <Download className="h-4 w-4 mr-2" />
                Exportar CSV
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <Select value={range} onValueChange={(v) => { setRange(v); setPage(0); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {RANGE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={template} onValueChange={(v) => { setTemplate(v); setPage(0); }}>
            <SelectTrigger><SelectValue placeholder="Template" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os templates</SelectItem>
              {templates.map((t) => <SelectItem key={t} value={t}>{humanTemplate(t)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
            <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              <SelectItem value="sent">Enviados</SelectItem>
              <SelectItem value="pending">Pendentes</SelectItem>
              <SelectItem value="dlq">Falharam</SelectItem>
              <SelectItem value="suppressed">Suprimidos</SelectItem>
              <SelectItem value="bounced">Devolvidos</SelectItem>
              <SelectItem value="complained">Com reclamação</SelectItem>
            </SelectContent>
          </Select>
          <form
            onSubmit={(e) => { e.preventDefault(); setSearch(searchInput.trim()); setPage(0); }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Buscar por e-mail"
                className="pl-8"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary" size="sm">Filtrar</Button>
          </form>
        </CardContent>
      </Card>

      {/* Test email */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Send className="h-5 w-5" />
            Enviar e-mail de teste
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Use esta ferramenta para confirmar que o domínio <b>notify.volticar.com.br</b> está enviando corretamente.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <Alert variant="default" className="bg-amber-50 text-amber-800 border-amber-200">
            <Clock className="h-4 w-4" />
            <AlertTitle>DNS em verificação</AlertTitle>
            <AlertDescription>
              O domínio ainda está aguardando propagação DNS. Envios podem falhar com
              <code className="mx-1 px-1 bg-amber-100 rounded">domain_not_verified</code>
              até que os registros NS e TXT sejam reconhecidos (até 72h).
            </AlertDescription>
          </Alert>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              type="email"
              placeholder="Digite o e-mail de teste"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSendTest(); }}
              className="flex-1"
            />
            <Button onClick={handleSendTest} disabled={testLoading} className="shrink-0">
              {testLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              Enviar teste
            </Button>
          </div>
          {testResult && (
            <Alert variant={testResult.ok ? "default" : "destructive"} className={testResult.ok ? "bg-emerald-50 text-emerald-800 border-emerald-200" : undefined}>
              <AlertTitle>{testResult.ok ? "Enviado" : "Falha"}</AlertTitle>
              <AlertDescription>{testResult.message}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard icon={Mail} label="Total (únicos)" value={stats?.total ?? 0} tone="slate" />
        <StatCard icon={CheckCircle2} label="Entregues" value={stats?.sent ?? 0} sub={`${rate}%`} tone="emerald" />
        <StatCard icon={Clock} label="Pendentes" value={stats?.pending ?? 0} tone="amber" />
        <StatCard icon={XCircle} label="Falhas" value={stats?.failed ?? 0} tone="red" />
        <StatCard icon={ShieldOff} label="Suprimidos" value={stats?.suppressed ?? 0} tone="slate" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Envios ao longo do tempo</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.timeline || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" />
                <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Legend />
                <Area type="monotone" dataKey="sent" name="Enviados" stroke="#10b981" fill="#10b981" fillOpacity={0.25} />
                <Area type="monotone" dataKey="failed" name="Falhas" stroke="#ef4444" fill="#ef4444" fillOpacity={0.25} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Top templates</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(data?.byTemplate || []).slice(0, 8)} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis type="category" dataKey="template" stroke="hsl(var(--muted-foreground))" fontSize={10} width={140}
                  tickFormatter={(v: string) => humanTemplate(v).slice(0, 22)} />
                <Tooltip contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Legend />
                <Bar dataKey="sent" name="Enviados" stackId="a" fill="#10b981" />
                <Bar dataKey="failed" name="Falhas" stackId="a" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Log table */}
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between">
          <CardTitle className="text-sm">Log de envios ({data?.totalRows ?? 0} únicos no período)</CardTitle>
          <div className="text-xs text-muted-foreground">
            Página {page + 1} de {totalPages}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[170px]">Data</TableHead>
                  <TableHead>Template</TableHead>
                  <TableHead>Destinatário</TableHead>
                  <TableHead className="w-[130px]">Status</TableHead>
                  <TableHead>Detalhe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Carregando…</TableCell></TableRow>
                ) : !data?.rows?.length ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum e-mail no período selecionado.</TableCell></TableRow>
                ) : data.rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString("pt-BR")}
                    </TableCell>
                    <TableCell className="text-xs font-medium">{humanTemplate(r.template_name)}</TableCell>
                    <TableCell className="text-xs">{r.recipient_email || "—"}</TableCell>
                    <TableCell>{statusBadge(r.status)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[320px] truncate" title={r.error_message || ""}>
                      {r.error_message || (r.metadata?.subject ? String(r.metadata.subject) : "—")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between p-3 border-t">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
              Anterior
            </Button>
            <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Próxima
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  icon: Icon, label, value, sub, tone,
}: { icon: any; label: string; value: number | string; sub?: string; tone: "slate" | "emerald" | "amber" | "red" }) {
  const tones: Record<string, string> = {
    slate: "bg-slate-50 text-slate-600 border-slate-200",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    red: "bg-red-50 text-red-700 border-red-200",
  };
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-muted-foreground">{label}</span>
          <div className={`p-1.5 rounded-md border ${tones[tone]}`}><Icon className="h-3.5 w-3.5" /></div>
        </div>
        <div className="text-2xl font-bold">{value}</div>
        {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
      </CardContent>
    </Card>
  );
}
