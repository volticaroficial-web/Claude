import { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck, Loader2, RefreshCw, Download, Search, Ban, CheckCircle2,
  Trash2, Clock, Globe, Users, Activity, X, ShoppingCart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  getObdAccessOverview, grantObdAccess, setObdPublicAccess, updateObdAccess,
  getObdAccessEvents, type ObdAccessRow,
} from "@/lib/obd/access.functions";
import { getAffiliateStats, setAffiliateConfig, type AffiliateStats } from "@/lib/obd/affiliate.functions";

function fmt(ts: string | null) {
  if (!ts) return "—";
  try { return new Date(ts).toLocaleString("pt-BR"); } catch { return ts; }
}
function dur(ms: number) {
  if (!ms) return "—";
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}min`;
}

const PAGE = 20;

export default function ObdAccessTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publicAccess, setPublic] = useState(false);
  const [items, setItems] = useState<ObdAccessRow[]>([]);
  const [summary, setSummary] = useState({ allowed: 0, blocked: 0, active7d: 0, avgSessionMs: 0 });
  const [emails, setEmails] = useState("");
  const [note, setNote] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "allowed" | "blocked">("all");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<{ row: ObdAccessRow; events: any[] } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getObdAccessOverview();
      setPublic(res.publicAccess);
      setItems(res.items);
      setSummary(res.summary);
    } catch (e: any) {
      toast.error(`Falha ao carregar acessos: ${e?.message ?? e}`);
    }
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter((i) => {
      if (filter !== "all" && i.status !== filter) return false;
      if (!term) return true;
      return i.email.toLowerCase().includes(term) || (i.note ?? "").toLowerCase().includes(term);
    });
  }, [items, q, filter]);

  const paged = filtered.slice(0, page * PAGE);

  const grant = async () => {
    if (!emails.trim()) return;
    setSaving(true);
    try {
      const res = await grantObdAccess({
        data: { emails, note: note.trim() || null, expiresAt: expiresAt || null },
      });
      const ok = res.results.filter((r) => r.status !== "invalido" && !r.status.startsWith("erro")).length;
      const bad = res.results.filter((r) => r.status === "invalido" || r.status.startsWith("erro"));
      toast.success(`${ok} e-mail(s) liberado(s)${bad.length ? ` · ${bad.length} com problema` : ""}`);
      if (bad.length) toast.error(bad.map((b) => `${b.email}: ${b.status}`).join(" · "));
      setEmails(""); setNote(""); setExpiresAt("");
      await load();
    } catch (e: any) {
      toast.error(`Erro ao liberar: ${e?.message ?? e}`);
    }
    setSaving(false);
  };

  const act = async (id: string, action: "block" | "allow" | "remove") => {
    if (action === "remove" && !confirm("Remover este e-mail da lista de liberação?")) return;
    try {
      await updateObdAccess({ data: { id, action } });
      await load();
      toast.success("Atualizado");
    } catch (e: any) {
      toast.error(`Falha: ${e?.message ?? e}`);
    }
  };

  const openDetail = async (row: ObdAccessRow) => {
    setDetail({ row, events: [] });
    try {
      const res = await getObdAccessEvents({ data: { email: row.email, limit: 200 } });
      setDetail({ row, events: res.items });
    } catch { /* mantém sem histórico */ }
  };

  const togglePublic = async () => {
    const next = !publicAccess;
    if (next && !confirm("Liberar o OBD2 para TODOS os usuários com conta?")) return;
    setPublic(next);
    try {
      await setObdPublicAccess({ data: { enabled: next } });
      toast.success(next ? "OBD2 liberado para todos" : "OBD2 restrito à lista");
    } catch (e: any) {
      setPublic(!next);
      toast.error(`Falha: ${e?.message ?? e}`);
    }
  };

  const exportCsv = () => {
    const header = "Email;Status;Conta;Sessoes;Eventos;TempoTotalMin;UltimoAcesso;Expira;Observacao\n";
    const body = filtered.map((r) => [
      r.email, r.status === "allowed" ? "Liberado" : "Bloqueado", r.has_account ? "Sim" : "Não",
      r.sessions, r.events, Math.round(r.total_ms / 60000), fmt(r.last_event_at), fmt(r.expires_at),
      (r.note ?? "").replace(/[\n;]/g, " "),
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `obd-acessos-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-emerald-100 rounded-lg"><ShieldCheck className="h-5 w-5 text-emerald-600" /></div>
          <div>
            <h2 className="font-bold leading-tight">OBD2 — Acessos</h2>
            <p className="text-xs text-muted-foreground">Beta fechado por e-mail</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv}><Download className="h-4 w-4" /></Button>
        </div>
      </div>

      {/* Liberação global */}
      <div className="rounded-xl border p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Liberar para todos</p>
            <p className="text-xs text-muted-foreground truncate">
              {publicAccess ? "Qualquer conta acessa o OBD2" : "Somente e-mails da lista abaixo"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={togglePublic}
          className={`w-12 h-7 rounded-full transition relative shrink-0 ${publicAccess ? "bg-emerald-500" : "bg-muted"}`}
          aria-pressed={publicAccess}
        >
          <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${publicAccess ? "left-6" : "left-1"}`} />
        </button>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {[
          { label: "Liberados", value: summary.allowed, icon: CheckCircle2 },
          { label: "Bloqueados", value: summary.blocked, icon: Ban },
          { label: "Ativos (7d)", value: summary.active7d, icon: Users },
          { label: "Sessão média", value: dur(summary.avgSessionMs), icon: Activity },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border p-3">
            <div className="flex items-center gap-1.5 text-muted-foreground text-[11px] uppercase tracking-wide">
              <c.icon className="h-3.5 w-3.5" /> {c.label}
            </div>
            <p className="text-xl font-black mt-1">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Loja / Afiliado */}
      <AffiliateBlock />



      {/* Compositor de liberação */}
      <div className="rounded-xl border p-3 space-y-2">
        <p className="text-sm font-semibold">Liberar e-mails</p>
        <textarea
          value={emails}
          onChange={(e) => setEmails(e.target.value)}
          rows={3}
          placeholder="um por linha ou separados por vírgula"
          className="w-full rounded-lg border bg-background p-2 text-sm"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Observação (opcional)"
            className="rounded-lg border bg-background p-2 text-sm"
          />
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="rounded-lg border bg-background p-2 text-sm"
          />
        </div>
        <Button className="w-full" onClick={grant} disabled={saving || !emails.trim()}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
          Liberar acesso
        </Button>
        <p className="text-[11px] text-muted-foreground">
          E-mails ainda sem conta ficam pré-autorizados e são vinculados no primeiro acesso.
        </p>
      </div>

      {/* Busca + filtros */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Buscar e-mail ou observação"
            className="w-full rounded-lg border bg-background pl-9 p-2 text-sm"
          />
        </div>
        <div className="flex gap-2">
          {(["all", "allowed", "blocked"] as const).map((f) => (
            <button
              key={f}
              onClick={() => { setFilter(f); setPage(1); }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${filter === f ? "bg-primary text-primary-foreground" : "bg-background"}`}
            >
              {f === "all" ? "Todos" : f === "allowed" ? "Liberados" : "Bloqueados"}
            </button>
          ))}
        </div>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="py-10 flex justify-center"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">Nenhum e-mail na lista.</p>
      ) : (
        <div className="space-y-2">
          {paged.map((r) => (
            <div key={r.id} className="rounded-xl border p-3">
              <div className="flex items-start justify-between gap-2">
                <button className="min-w-0 text-left" onClick={() => openDetail(r)}>
                  <p className="font-semibold text-sm truncate">{r.email}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {r.status === "allowed" ? "Liberado" : "Bloqueado"} ·{" "}
                    {r.has_account ? "com conta" : "pré-autorizado"} · {r.sessions} sessões · {dur(r.total_ms)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Último acesso: {fmt(r.last_event_at ?? r.last_seen_at)}
                    {r.expires_at ? ` · expira ${fmt(r.expires_at)}` : ""}
                  </p>
                  {r.note && <p className="text-[11px] text-muted-foreground italic truncate">{r.note}</p>}
                </button>
                <div className="flex gap-1 shrink-0">
                  {r.status === "allowed" ? (
                    <Button size="sm" variant="outline" onClick={() => act(r.id, "block")} title="Bloquear">
                      <Ban className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => act(r.id, "allow")} title="Liberar">
                      <CheckCircle2 className="h-4 w-4" />
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => act(r.id, "remove")} title="Remover">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
          {paged.length < filtered.length && (
            <Button variant="outline" className="w-full" onClick={() => setPage((p) => p + 1)}>
              Carregar mais ({filtered.length - paged.length})
            </Button>
          )}
        </div>
      )}

      {/* Detalhe */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-6" onClick={() => setDetail(null)}>
          <div className="bg-background w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-background border-b p-4 flex items-center justify-between">
              <div className="min-w-0">
                <p className="font-bold text-sm truncate">{detail.row.email}</p>
                <p className="text-[11px] text-muted-foreground">
                  {detail.row.sessions} sessões · {dur(detail.row.total_ms)} de uso
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setDetail(null)}><X className="h-4 w-4" /></Button>
            </div>
            <div className="p-4 space-y-2">
              {detail.events.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem eventos registrados.</p>
              ) : (
                detail.events.map((e) => (
                  <div key={e.id} className="rounded-lg border p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{e.event_type}</span>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {fmt(e.created_at)}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground break-all">
                      {e.route ?? "—"}{e.duration_ms ? ` · ${dur(e.duration_ms)}` : ""}
                    </p>
                    {e.detail && <p className="text-[11px] text-muted-foreground">{e.detail}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const SOURCE_LABEL: Record<string, string> = {
  garagem: "Minha Garagem",
  scanner: "Scanner OBD2",
  "beta-modal": "Tela do beta",
  unknown: "Não identificado",
};

function AffiliateBlock() {
  const [stats, setStats] = useState<(AffiliateStats & { config: { url: string; label: string } }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [showRecent, setShowRecent] = useState(false);

  const load = async () => {
    try {
      const res = await getAffiliateStats();
      setStats(res);
      setUrl(res.config.url);
      setLabel(res.config.label);
    } catch (e: any) {
      toast.error(`Falha ao carregar cliques: ${e?.message ?? e}`);
    }
  };

  useEffect(() => { void load(); }, []);

  const save = async () => {
    setBusy(true);
    try {
      await setAffiliateConfig({ data: { url: url.trim(), label: label.trim() } });
      toast.success("Link atualizado");
      await load();
    } catch (e: any) {
      toast.error(`Falha ao salvar: ${e?.message ?? e}`);
    }
    setBusy(false);
  };

  return (
    <div className="rounded-xl border p-3 space-y-3">
      <div className="flex items-center gap-2">
        <div className="p-2 bg-amber-100 rounded-lg"><ShoppingCart className="h-4 w-4 text-amber-600" /></div>
        <div>
          <p className="font-bold text-sm leading-tight">Loja — adaptador OBD2</p>
          <p className="text-[11px] text-muted-foreground">Cliques no link de parceria</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {[
          { label: "Cliques totais", value: stats?.total ?? 0 },
          { label: "Últimos 7d", value: stats?.last7d ?? 0 },
          { label: "Últimos 30d", value: stats?.last30d ?? 0 },
          { label: "Logados / visitantes", value: `${stats?.loggedIn ?? 0} / ${stats?.anonymous ?? 0}` },
        ].map((c) => (
          <div key={c.label} className="rounded-lg border p-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{c.label}</p>
            <p className="text-lg font-black">{c.value}</p>
          </div>
        ))}
      </div>

      {stats && stats.bySource.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Por origem</p>
          {stats.bySource.map((s) => (
            <div key={s.source} className="flex items-center justify-between text-sm">
              <span>{SOURCE_LABEL[s.source] ?? s.source}</span>
              <span className="font-bold">{s.count}</span>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
          className="w-full rounded-lg border bg-background p-2 text-sm"
        />
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Nome do produto recomendado"
          className="w-full rounded-lg border bg-background p-2 text-sm"
        />
        <Button size="sm" className="w-full" onClick={save} disabled={busy || !url.trim()}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Salvar link de afiliado
        </Button>
      </div>

      <Button variant="outline" size="sm" className="w-full" onClick={() => setShowRecent((v) => !v)}>
        {showRecent ? "Ocultar cliques recentes" : `Ver cliques recentes (${stats?.recent.length ?? 0})`}
      </Button>

      {showRecent && stats && (
        <div className="space-y-1 max-h-72 overflow-y-auto">
          {stats.recent.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhum clique registrado.</p>
          ) : stats.recent.map((r) => (
            <div key={r.id} className="rounded-lg border p-2">
              <p className="text-xs font-semibold truncate">{r.email ?? "Visitante"}</p>
              <p className="text-[11px] text-muted-foreground">
                {SOURCE_LABEL[r.source] ?? r.source} · {fmt(r.created_at)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
