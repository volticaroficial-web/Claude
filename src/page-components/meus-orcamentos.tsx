import { useEffect, useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useRouterState } from "@tanstack/react-router";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import {
  listQuotes, getQuote, respondQuote, updateClientRequest, cancelQuote,
  type QuoteListRow, type QuoteFull,
} from "@/lib/quotes.functions";
import { StatusBadge, fmtBRL, fmtDate, fmtDateTime, waLink, QuotePhotos } from "./quotes-shared";
import { Loader2, FileText, ArrowLeft, Check, X, MessageCircleQuestion, Printer, MessageCircle, Edit3, Ban, Eye, EyeOff, Wrench } from "lucide-react";
import WorkshopQuotesTab from "@/page-components/workshop-quotes-tab";
import { apiFetch } from "@/lib/api-fetch";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function MeusOrcamentos() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const [items, setItems] = useState<QuoteListRow[] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"requested" | "received">("requested");
  const [hasWorkshopPanel, setHasWorkshopPanel] = useState(false);
  const fetchList = useServerFn(listQuotes);

  useEffect(() => {
    if (!loading && !user) navigate("/entrar?returnTo=/meu-painel/orcamentos");
  }, [loading, user, navigate]);

  const search = useRouterState({ select: s => s.location.search }) as unknown as Record<string, unknown>;

  // pick up ?orcamento=xx / ?recebidos=1 from URL (reactive)
  useEffect(() => {
    const recebidos = String((search as any)?.recebidos ?? "");
    const rawOrcamento = (search as any)?.orcamento;
    const normalizedOrcamento = typeof rawOrcamento === "string" ? rawOrcamento.replace(/^"|"$/g, "") : rawOrcamento;
    const quoteId = Number(normalizedOrcamento);
    if (recebidos === "1") {
      setActiveTab("received");
      setSelectedId(null);
    } else if (Number.isFinite(quoteId) && quoteId > 0) {
      setSelectedId(quoteId);
    } else {
      setSelectedId(null);
    }
  }, [search]);

  useEffect(() => {
    if (!user) return;
    fetchList({ data: { scope: "client" } }).then(r => setItems(r.items)).catch(() => setItems([]));
    apiFetch(`${BASE}/api/workshops/mine`)
      .then(r => r.ok ? r.json() : { workshops: [] })
      .then(d => setHasWorkshopPanel(Array.isArray(d.workshops) && d.workshops.length > 0))
      .catch(() => setHasWorkshopPanel(false));
  }, [user, fetchList]);

  if (loading || !user) return <Layout><div className="p-12 text-center text-muted-foreground"><Loader2 className="inline w-5 h-5 animate-spin" /> Carregando…</div></Layout>;

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/meu-painel")} className="p-2 rounded-lg hover:bg-gray-100"><ArrowLeft className="w-4 h-4" /></button>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2"><FileText className="w-6 h-6 text-primary" /> Meus orçamentos</h1>
              <p className="text-sm text-muted-foreground">Acompanhe pedidos feitos e recebidos pela sua oficina/serviço</p>
            </div>
          </div>
        </div>

        {hasWorkshopPanel && (
          <div className="flex gap-1 bg-gray-100 rounded-lg p-1 mb-5 w-full sm:w-fit">
            <button onClick={() => setActiveTab("requested")} className={`flex-1 sm:flex-none px-4 py-2 text-sm font-semibold rounded-md transition ${activeTab === "requested" ? "bg-white shadow-sm text-foreground" : "text-muted-foreground"}`}>Solicitados por mim</button>
            <button onClick={() => setActiveTab("received")} className={`flex-1 sm:flex-none px-4 py-2 text-sm font-semibold rounded-md transition ${activeTab === "received" ? "bg-white shadow-sm text-foreground" : "text-muted-foreground"}`}>Recebidos</button>
          </div>
        )}

        {activeTab === "received" ? (
          <div className="bg-card border border-border rounded-2xl p-5">
            <WorkshopQuotesTab />
          </div>
        ) : selectedId ? (
          <QuoteDetail id={selectedId} onClose={() => { setSelectedId(null); navigate("/meu-painel/orcamentos"); }} onChanged={() => fetchList({ data: { scope: "client" } }).then(r => setItems(r.items))} />
        ) : items === null ? (
          <div className="p-12 text-center"><Loader2 className="inline w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-gray-100 rounded-2xl p-12 text-center">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 mb-1 font-semibold">Você ainda não pediu nenhum orçamento</p>
            <p className="text-sm text-gray-400 mb-6">Procure uma oficina e clique em "Pedir orçamento"</p>
            <button onClick={() => navigate("/oficinas")} className="bg-primary text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-primary/90 transition">Buscar oficinas</button>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map(q => (
              <button key={q.id} onClick={() => setSelectedId(q.id)} className="block w-full text-left bg-white border border-gray-100 hover:border-primary/30 hover:shadow-sm rounded-xl p-4 transition">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-bold text-gray-900">#{q.id}</span>
                      <StatusBadge status={q.status} />
                    </div>
                    <p className="font-semibold text-gray-900 truncate">{(q.workshop_snapshot as any)?.name ?? `Oficina #${q.workshop_id}`}</p>
                    {q.vehicle_snapshot && (
                      <p className="text-xs text-gray-500 truncate">{(q.vehicle_snapshot as any).brand} {(q.vehicle_snapshot as any).model} {(q.vehicle_snapshot as any).year ?? ""}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-extrabold text-primary">{q.total ? fmtBRL(q.total) : "—"}</p>
                    <p className="text-xs text-gray-400">{fmtDateTime(q.updated_at)}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}

function QuoteDetail({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const fetchQ = useServerFn(getQuote);
  const respondFn = useServerFn(respondQuote);
  const [data, setData] = useState<{ quote: QuoteFull; role: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState("");
  const [mode, setMode] = useState<null | "reject" | "revision">(null);
  const [, navigate] = useLocation();

  const reload = useCallback(() => {
    setLoadError(null);
    fetchQ({ data: { id } })
      .then(d => { setData(d); setLoadError(null); })
      .catch((e: any) => { console.error("[orçamento] load failed", e); setLoadError(e?.message ?? "Não foi possível carregar este orçamento."); });
  }, [fetchQ, id]);

  useEffect(() => { reload(); }, [reload]);

  async function doRespond(action: "approve" | "reject" | "request_revision") {
    if ((action === "reject" || action === "request_revision") && !comment.trim()) {
      alert(action === "reject" ? "Conte o motivo da recusa" : "Conte o que precisa ser revisado");
      return;
    }
    setBusy(true);
    try {
      const res = await respondFn({ data: { id, action, comment: comment.trim() || undefined } });
      if (action === "approve" && res.appointment_id) {
        alert("✅ Orçamento aprovado! Um agendamento foi criado e a oficina foi avisada.");
      } else if (action === "reject") {
        alert("Orçamento recusado.");
      } else if (action === "request_revision") {
        alert("Pedido de revisão enviado à oficina.");
      }
      setComment("");
      setMode(null);
      reload();
      onChanged();
    } catch (e: any) {
      alert(e?.message ?? "Erro ao responder");
    } finally {
      setBusy(false);
    }
  }

  const updateReq = useServerFn(updateClientRequest);
  const cancelFn = useServerFn(cancelQuote);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");

  async function doCancel() {
    const reason = prompt("Por que está cancelando? (opcional)") ?? "";
    if (!confirm("Cancelar este pedido?")) return;
    setBusy(true);
    try { await cancelFn({ data: { id, reason } }); reload(); onChanged(); }
    catch (e: any) { alert(e?.message ?? "Erro"); }
    finally { setBusy(false); }
  }

  async function saveEdit() {
    if (editText.trim().length < 5) { alert("Descreva o serviço (mín. 5)."); return; }
    setBusy(true);
    try {
      await updateReq({ data: { id, client_request: editText.trim() } });
      setEditing(false); reload();
    } catch (e: any) { alert(e?.message ?? "Erro"); }
    finally { setBusy(false); }
  }

  if (loadError) return (
    <div className="space-y-3">
      <button onClick={onClose} className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Voltar para a lista</button>
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center">
        <p className="text-rose-900 font-semibold mb-1">Não foi possível abrir o orçamento #{id}</p>
        <p className="text-sm text-rose-700 mb-3">{loadError}</p>
        <button onClick={reload} className="bg-rose-600 hover:bg-rose-700 text-white font-semibold px-4 py-2 rounded-lg text-sm">Tentar novamente</button>
      </div>
    </div>
  );
  if (!data) return <div className="p-12 text-center"><Loader2 className="inline w-5 h-5 animate-spin" /></div>;
  const q = data.quote;
  const ws = q.workshop_snapshot as any;
  const wsName = ws?.name ?? "Oficina";
  const canRespond = q.status === "sent" || q.status === "viewed";
  const canEditOrCancel = ["requested", "in_preparation", "draft", "revision_requested"].includes(q.status);
  const wa = waLink(ws?.whatsapp || ws?.phone, `Olá ${wsName}! Sobre o orçamento #${q.id} na VoltiCar.`);

  return (
    <div className="space-y-4">
      <button onClick={onClose} className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Voltar para a lista</button>

      <div className="bg-white border border-gray-100 rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm text-gray-400">Orçamento</span>
              <span className="font-bold">#{q.id}</span>
              <StatusBadge status={q.status} />
            </div>
            <h2 className="text-xl font-bold text-gray-900">{wsName}</h2>
            {ws?.city && <p className="text-sm text-gray-500">{ws.city} · {ws.state}</p>}
          </div>
          <div className="text-right">
            <p className="text-2xl font-extrabold text-primary">{fmtBRL(q.total)}</p>
            {q.valid_until && <p className="text-xs text-gray-400">Válido até {fmtDate(q.valid_until)}</p>}
          </div>
        </div>

        {q.vehicle_snapshot && (
          <div className="bg-gray-50 rounded-lg px-4 py-2.5 text-sm mb-4">
            <span className="text-gray-400">Veículo: </span>
            <span className="font-semibold text-gray-900">{(q.vehicle_snapshot as any).brand} {(q.vehicle_snapshot as any).model} {(q.vehicle_snapshot as any).year ?? ""}</span>
            {(q.vehicle_snapshot as any).plate && <span className="text-gray-500"> · {(q.vehicle_snapshot as any).plate}</span>}
          </div>
        )}

        {/* Receipt indicator */}
        <div className="flex flex-wrap gap-2 mb-4 text-xs">
          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border ${q.received_at ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-gray-50 border-gray-200 text-gray-500"}`}>
            {q.received_at ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            {q.received_at ? `Oficina recebeu em ${fmtDateTime(q.received_at)}` : "Aguardando oficina visualizar"}
          </span>
          {q.in_preparation_at && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700"><Wrench className="w-3 h-3" /> Em preparação desde {fmtDateTime(q.in_preparation_at)}</span>
          )}
        </div>

        {q.client_request && !editing && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold text-gray-400 uppercase">Sua solicitação</p>
              {canEditOrCancel && (
                <button onClick={() => { setEditText(q.client_request ?? ""); setEditing(true); }} className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"><Edit3 className="w-3 h-3" /> Editar</button>
              )}
            </div>
            <p className="text-sm text-gray-700 whitespace-pre-line">{q.client_request}</p>
          </div>
        )}
        {editing && (
          <div className="mb-4 bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="text-xs font-semibold text-amber-900 uppercase mb-2">Editar solicitação</p>
            <textarea value={editText} onChange={e => setEditText(e.target.value)} rows={4} maxLength={2000} className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white text-sm" />
            <div className="flex gap-2 mt-2">
              <button disabled={busy} onClick={saveEdit} className="bg-primary text-white font-semibold px-4 py-2 rounded-lg text-sm disabled:opacity-50">Salvar</button>
              <button disabled={busy} onClick={() => setEditing(false)} className="bg-white border border-gray-200 px-4 py-2 rounded-lg text-sm">Cancelar</button>
            </div>
          </div>
        )}

        <div className="mb-4">
          <QuotePhotos quoteId={q.id} photos={q.photos} canUpload={["requested","in_preparation","draft","revision_requested"].includes(q.status)} onChanged={reload} role="client" />
        </div>


        {q.items.length > 0 && (
          <div className="mb-4">
            <p className="text-xs font-semibold text-gray-400 uppercase mb-2">Itens do orçamento</p>
            <div className="border border-gray-100 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr><th className="text-left px-3 py-2">Item</th><th className="text-right px-3 py-2 w-16">Qtd</th><th className="text-right px-3 py-2 w-24">Unit.</th><th className="text-right px-3 py-2 w-28">Total</th></tr>
                </thead>
                <tbody>
                  {q.items.map(it => (
                    <tr key={it.id} className="border-t border-gray-100">
                      <td className="px-3 py-2">
                        <p className="font-medium text-gray-900">{it.description}</p>
                        <p className="text-xs text-gray-400">{it.kind === "service" ? "Serviço" : "Peça"}{it.brand ? ` · ${it.brand}` : ""}</p>
                      </td>
                      <td className="px-3 py-2 text-right">{it.quantity}</td>
                      <td className="px-3 py-2 text-right">{fmtBRL(it.unit_price)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{fmtBRL(it.total ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50 text-sm">
                  <tr><td colSpan={3} className="px-3 py-1.5 text-right text-gray-500">Subtotal</td><td className="px-3 py-1.5 text-right">{fmtBRL(q.subtotal)}</td></tr>
                  {Number(q.discount) > 0 && <tr><td colSpan={3} className="px-3 py-1.5 text-right text-gray-500">Desconto</td><td className="px-3 py-1.5 text-right text-rose-600">- {fmtBRL(q.discount)}</td></tr>}
                  <tr className="font-bold"><td colSpan={3} className="px-3 py-2 text-right">Total</td><td className="px-3 py-2 text-right text-primary">{fmtBRL(q.total)}</td></tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {(q.estimated_duration || q.payment_terms || q.workshop_notes) && (
          <div className="grid sm:grid-cols-2 gap-3 mb-4 text-sm">
            {q.estimated_duration && <div><p className="text-xs font-semibold text-gray-400 uppercase mb-0.5">Prazo</p><p>{q.estimated_duration}</p></div>}
            {q.payment_terms && <div><p className="text-xs font-semibold text-gray-400 uppercase mb-0.5">Pagamento</p><p>{q.payment_terms}</p></div>}
            {q.workshop_notes && <div className="sm:col-span-2"><p className="text-xs font-semibold text-gray-400 uppercase mb-0.5">Observações</p><p className="whitespace-pre-line">{q.workshop_notes}</p></div>}
          </div>
        )}

        {q.rejection_reason && q.status === "rejected" && (
          <div className="bg-rose-50 border border-rose-100 rounded-lg p-3 mb-4 text-sm">
            <p className="text-xs font-semibold text-rose-600 mb-0.5">Motivo da recusa</p>
            <p className="text-rose-900">{q.rejection_reason}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-100">
          {canRespond && !mode && (
            <>
              <button disabled={busy} onClick={() => doRespond("approve")} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2.5 rounded-lg flex items-center gap-2 disabled:opacity-50"><Check className="w-4 h-4" /> Aprovar orçamento</button>
              <button disabled={busy} onClick={() => setMode("revision")} className="bg-orange-500 hover:bg-orange-600 text-white font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 disabled:opacity-50"><MessageCircleQuestion className="w-4 h-4" /> Pedir revisão</button>
              <button disabled={busy} onClick={() => setMode("reject")} className="bg-rose-100 hover:bg-rose-200 text-rose-700 font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 disabled:opacity-50"><X className="w-4 h-4" /> Recusar</button>
            </>
          )}
          {canEditOrCancel && !mode && (
            <button disabled={busy} onClick={doCancel} className="bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 disabled:opacity-50"><Ban className="w-4 h-4" /> Cancelar pedido</button>
          )}
          <button onClick={() => window.open(`/orcamentos/${q.id}/imprimir`, "_blank")} className="ml-auto bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2"><Printer className="w-4 h-4" /> Imprimir / PDF</button>
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="bg-[#25D366] hover:bg-[#1da851] text-white font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2"><MessageCircle className="w-4 h-4" /> WhatsApp</a>}
        </div>

        {mode && (
          <div className="mt-4 bg-amber-50 border border-amber-100 rounded-lg p-4">
            <p className="text-sm font-semibold text-amber-900 mb-2">{mode === "reject" ? "Por que está recusando?" : "O que precisa ser revisado?"}</p>
            <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3} maxLength={2000} className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white text-sm" placeholder="Sua mensagem para a oficina…" />
            <div className="flex gap-2 mt-2">
              <button disabled={busy} onClick={() => doRespond(mode === "reject" ? "reject" : "request_revision")} className="bg-amber-600 hover:bg-amber-700 text-white font-semibold px-4 py-2 rounded-lg text-sm disabled:opacity-50">Enviar</button>
              <button disabled={busy} onClick={() => { setMode(null); setComment(""); }} className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancelar</button>
            </div>
          </div>
        )}
      </div>

      {/* History */}
      {q.history.length > 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-5">
          <p className="text-xs font-semibold text-gray-400 uppercase mb-3">Histórico</p>
          <ol className="space-y-2">
            {q.history.map(h => (
              <li key={h.id} className="text-sm flex items-start gap-3 border-l-2 border-gray-200 pl-3">
                <div className="flex-1">
                  <p><span className="font-semibold">{h.to_status}</span>{h.actor_role && <span className="text-gray-400"> · {h.actor_role}</span>}</p>
                  {h.comment && <p className="text-gray-600 italic">"{h.comment}"</p>}
                </div>
                <span className="text-xs text-gray-400 shrink-0">{fmtDateTime(h.created_at)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {q.appointment_id && (
        <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5 text-sm">
          <p className="font-semibold text-emerald-900 mb-1 flex items-center gap-2"><Check className="w-4 h-4" /> Agendamento criado</p>
          <p className="text-emerald-800">A oficina vai confirmar data e horário em breve.</p>
        </div>
      )}
    </div>
  );
}
