import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  listQuotes, getQuote, saveQuoteDraft, sendQuote, markInPreparation,
  type QuoteListRow, type QuoteFull, type QuoteItem,
} from "@/lib/quotes.functions";
import { StatusBadge, fmtBRL, fmtDate, fmtDateTime, waLink, QuotePhotos } from "./quotes-shared";
import { Loader2, FileText, ArrowLeft, Plus, Trash2, Send, Save, Printer, MessageCircle, Wrench, Eye } from "lucide-react";
import { ObdReportCard } from "@/components/obd-pro/obd-report-card";

export default function WorkshopQuotesTab() {
  const [items, setItems] = useState<QuoteListRow[] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [filter, setFilter] = useState<"all" | "active" | "done">("all");
  const fetchList = useServerFn(listQuotes);

  const reload = useCallback(() => {
    fetchList({ data: { scope: "workshop" } }).then(r => setItems(r.items)).catch(() => setItems([]));
  }, [fetchList]);

  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("orcamento");
    if (p) setSelectedId(Number(p));
  }, []);

  if (selectedId) return <QuoteEditor id={selectedId} onClose={() => { setSelectedId(null); window.history.replaceState({}, "", window.location.pathname); reload(); }} />;

  const filtered = (items ?? []).filter(q => {
    if (filter === "active") return ["requested", "in_preparation", "draft", "sent", "viewed", "revision_requested"].includes(q.status);
    if (filter === "done") return ["approved", "rejected", "expired", "cancelled"].includes(q.status);
    return true;
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2"><FileText className="w-5 h-5 text-primary" /> Orçamentos</h2>
          <p className="text-sm text-muted-foreground">Solicitações dos clientes e propostas enviadas.</p>
        </div>
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          {[["all", "Todos"], ["active", "Em andamento"], ["done", "Encerrados"]].map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k as any)} className={`px-3 py-1 text-xs font-semibold rounded-md transition ${filter === k ? "bg-white shadow-sm text-foreground" : "text-muted-foreground"}`}>{label}</button>
          ))}
        </div>
      </div>

      {items === null ? (
        <div className="p-10 text-center"><Loader2 className="inline w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-gray-50 border border-gray-100 rounded-xl p-10 text-center">
          <FileText className="w-10 h-10 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Nenhum orçamento {filter === "active" ? "em andamento" : filter === "done" ? "encerrado" : ""}.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(q => (
            <button key={q.id} onClick={() => setSelectedId(q.id)} className="block w-full text-left bg-white border border-gray-100 hover:border-primary/30 hover:shadow-sm rounded-xl p-4 transition">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-bold">#{q.id}</span>
                    <StatusBadge status={q.status} />
                  </div>
                  <p className="font-semibold text-gray-900 truncate">{(q.client_snapshot as any)?.name ?? `Cliente #${q.client_user_id}`}</p>
                  {q.vehicle_snapshot && (
                    <p className="text-xs text-muted-foreground truncate">{(q.vehicle_snapshot as any).brand} {(q.vehicle_snapshot as any).model} {(q.vehicle_snapshot as any).version ?? ""} {(q.vehicle_snapshot as any).year ?? ""}{(q.vehicle_snapshot as any).plate ? ` · ${(q.vehicle_snapshot as any).plate}` : ""}</p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-extrabold text-primary">{q.total ? fmtBRL(q.total) : "—"}</p>
                  <p className="text-xs text-muted-foreground">{fmtDateTime(q.updated_at)}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function QuoteEditor({ id, onClose }: { id: number; onClose: () => void }) {
  const fetchQ = useServerFn(getQuote);
  const saveFn = useServerFn(saveQuoteDraft);
  const sendFn = useServerFn(sendQuote);
  const prepFn = useServerFn(markInPreparation);
  const [data, setData] = useState<{ quote: QuoteFull } | null>(null);
  const [items, setItems] = useState<QuoteItem[]>([]);
  const [notes, setNotes] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [duration, setDuration] = useState("");
  const [discount, setDiscount] = useState<number>(0);
  const [validUntil, setValidUntil] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    fetchQ({ data: { id } }).then(d => setData(d)).catch(() => onClose());
  }, [fetchQ, id, onClose]);

  useEffect(() => {
    fetchQ({ data: { id } }).then(d => {
      setData(d);
      const q = d.quote;
      setItems(q.items.length ? q.items : []);
      setNotes(q.workshop_notes ?? "");
      setPaymentTerms(q.payment_terms ?? "");
      setDuration(q.estimated_duration ?? "");
      setDiscount(Number(q.discount ?? 0));
      setValidUntil(q.valid_until ?? new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10));
    }).catch(() => onClose());
  }, [id, fetchQ, onClose]);

  if (!data) return <div className="p-12 text-center"><Loader2 className="inline w-5 h-5 animate-spin" /></div>;
  const q = data.quote;
  const client = q.client_snapshot as any;
  const veh = q.vehicle_snapshot as any;
  const editable = ["requested", "in_preparation", "draft", "revision_requested"].includes(q.status);

  const subtotal = items.reduce((sum, it) => sum + (Number(it.quantity) * Number(it.unit_price)), 0);
  const total = Math.max(subtotal - discount, 0);

  function addItem(kind: "service" | "part") {
    setItems([...items, { kind, description: "", quantity: 1, unit_price: 0, brand: "" }]);
  }
  function updateItem(idx: number, patch: Partial<QuoteItem>) {
    setItems(items.map((it, i) => i === idx ? { ...it, ...patch } : it));
  }
  function removeItem(idx: number) {
    setItems(items.filter((_, i) => i !== idx));
  }

  async function save(thenSend = false) {
    setBusy(true);
    try {
      for (const it of items) {
        if (!it.description.trim()) throw new Error("Há item sem descrição.");
        if (!(Number(it.quantity) > 0)) throw new Error("Quantidade deve ser maior que zero.");
      }
      await saveFn({ data: {
        id,
        workshop_notes: notes || null,
        payment_terms: paymentTerms || null,
        estimated_duration: duration || null,
        discount: Number(discount) || 0,
        valid_until: validUntil || null,
        items: items.map(it => ({
          kind: it.kind, description: it.description.trim(),
          brand: it.brand || null, quantity: Number(it.quantity), unit_price: Number(it.unit_price),
        })),
      } });
      if (thenSend) {
        await sendFn({ data: { id } });
        alert("✅ Orçamento enviado ao cliente! Ele recebeu por e-mail e no app.");
        onClose();
      } else {
        alert("Rascunho salvo.");
        const d = await fetchQ({ data: { id } });
        setData(d);
      }
    } catch (e: any) {
      alert(e?.message ?? "Erro");
    } finally {
      setBusy(false);
    }
  }

  const clientPhone = typeof client?.phone === "string" ? client.phone : null;
  const wa = waLink(clientPhone, `Olá ${client?.name ?? "cliente"}! Sobre o orçamento #${q.id} na VoltiCar.`);

  return (
    <div className="space-y-4">
      <button onClick={onClose} className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Voltar</button>

      <div className="bg-white border border-gray-100 rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm text-muted-foreground">Orçamento</span>
              <span className="font-bold">#{q.id}</span>
              <StatusBadge status={q.status} />
            </div>
            <h2 className="text-xl font-bold">{client?.name ?? "Cliente"}</h2>
            <p className="text-sm text-muted-foreground">{client?.email}{client?.phone ? ` · ${client.phone}` : ""}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-extrabold text-primary">{fmtBRL(total)}</p>
            {q.sent_at && <p className="text-xs text-muted-foreground">Enviado em {fmtDate(q.sent_at)}</p>}
          </div>
        </div>

        {veh && (
          <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-3 mb-4">
            <p className="text-xs font-bold text-blue-900 uppercase tracking-wide mb-1.5">Veículo do cliente</p>
            <p className="text-base font-bold text-foreground">
              {veh.brand} {veh.model} {veh.version ? <span className="font-semibold text-muted-foreground">{veh.version}</span> : null} {veh.year ?? ""}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mt-1">
              {veh.nickname && <span>Apelido: <strong className="text-foreground">{veh.nickname}</strong></span>}
              {veh.plate && <span>Placa: <strong className="text-foreground">{veh.plate}</strong></span>}
              {veh.color && <span>Cor: <strong className="text-foreground">{veh.color}</strong></span>}
              {veh.km != null && <span>KM: <strong className="text-foreground">{Number(veh.km).toLocaleString("pt-BR")}</strong></span>}
              {veh.battery_kwh && <span>Bateria: <strong className="text-foreground">{veh.battery_kwh} kWh</strong></span>}
              {veh.motor_hp && <span>Motor: <strong className="text-foreground">{veh.motor_hp} cv</strong></span>}
              {veh.range_km && <span>Autonomia: <strong className="text-foreground">{veh.range_km} km</strong></span>}
            </div>
          </div>
        )}

        {(() => {
          const snap = (q as { obd_snapshot_json?: unknown }).obd_snapshot_json as { vin?: string; protocol?: string | null; dtcs?: string[]; healthScore?: number; km?: number; readings?: Record<string, { value?: number; unit?: string; label?: string }>; capturedAt?: string } | null;
          const manual = (q as { client_manual_report_json?: unknown }).client_manual_report_json as {
            captured_at?: string;
            purchase_year?: number | null;
            service_records?: Array<{ title: string; date?: string | null; km?: number | null; workshop?: string | null; cost?: number | null }>;
            expenses_count?: number;
          } | null;
          if (!snap && !manual) return null;
          const report: import("@/components/obd-pro/obd-report-card").ObdReportPayload = {
            kind: "obd_full_report",
            generated_at: snap?.capturedAt ?? manual?.captured_at ?? new Date().toISOString(),
            vehicle: {
              brand: veh?.brand ?? null,
              model: veh?.model ?? null,
              year: veh?.year ?? null,
              color: veh?.color ?? null,
              nickname: veh?.nickname ?? null,
              current_km: snap?.km ?? veh?.km ?? null,
              plate: veh?.plate ?? null,
            },
            manual_data: {
              purchase_year: manual?.purchase_year ?? null,
              service_records: (manual?.service_records ?? []).map((s) => ({
                title: s.title,
                date: s.date ?? undefined,
                km: s.km ?? null,
              })),
              expenses_count: manual?.expenses_count ?? 0,
            },
            obd_data: {
              vin: snap?.vin ?? null,
              protocol: snap?.protocol ?? null,
              health_score: snap?.healthScore ?? null,
              dtcs: snap?.dtcs ?? [],
              last_session_at: snap?.capturedAt ?? null,
              readings: snap?.readings ?? {},
            },
          };
          return (
            <div className="mb-4">
              <ObdReportCard report={report} />
            </div>
          );
        })()}



        <div className="flex flex-wrap gap-2 mb-3 text-xs">
          {q.viewed_at ? (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700"><Eye className="w-3 h-3" /> Cliente visualizou em {fmtDateTime(q.viewed_at)}</span>
          ) : q.sent_at ? (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-gray-50 border border-gray-200 text-gray-600">Enviado · aguardando leitura</span>
          ) : null}
        </div>

        {(() => {
          const lastRevision = [...q.history].reverse().find(h => h.to_status === "revision_requested" && h.comment);
          if (q.status === "revision_requested" && lastRevision) {
            return (
              <div className="mb-4 bg-orange-50 border-2 border-orange-300 rounded-lg p-4">
                <p className="text-xs font-bold text-orange-800 uppercase mb-1 flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5" /> Cliente pediu revisão · {fmtDateTime(lastRevision.created_at)}
                </p>
                <p className="text-sm text-orange-950 whitespace-pre-line font-medium">{lastRevision.comment}</p>
                <p className="text-xs text-orange-700 mt-2">Ajuste o orçamento abaixo e reenvie ao cliente.</p>
              </div>
            );
          }
          return null;
        })()}

        {q.status === "rejected" && q.rejection_reason && (
          <div className="mb-4 bg-rose-50 border-2 border-rose-300 rounded-lg p-4">
            <p className="text-xs font-bold text-rose-800 uppercase mb-1">Motivo da recusa pelo cliente</p>
            <p className="text-sm text-rose-950 whitespace-pre-line">{q.rejection_reason}</p>
          </div>
        )}

        {q.status === "approved" && (
          <div className="mb-4 bg-emerald-50 border-2 border-emerald-300 rounded-lg p-4">
            <p className="text-xs font-bold text-emerald-800 uppercase mb-2">✅ Orçamento aprovado pelo cliente</p>
            <div className="text-sm text-emerald-950 space-y-1">
              <p><span className="font-semibold">{client?.name ?? "Cliente"}</span></p>
              {client?.email && <p className="text-xs">📧 {client.email}</p>}
              {clientPhone ? <p className="text-xs">📞 {clientPhone}</p> : <p className="text-xs font-semibold text-amber-700">Telefone/WhatsApp do cliente não informado no cadastro.</p>}
            </div>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white font-semibold px-4 py-2 rounded-lg text-sm">
                <MessageCircle className="w-4 h-4" /> Falar com {client?.name?.split(" ")[0] ?? "o cliente"} no WhatsApp
              </a>
            )}
          </div>
        )}

        {q.client_request && (
          <div className="mb-4 bg-blue-50 border border-blue-100 rounded-lg p-3">
            <p className="text-xs font-semibold text-blue-900 uppercase mb-1">Solicitação original do cliente</p>
            <p className="text-sm text-blue-950 whitespace-pre-line">{q.client_request}</p>
          </div>
        )}

        <div className="mb-4">
          <QuotePhotos quoteId={q.id} photos={q.photos} canUpload={editable} onChanged={reload} role="workshop" />
        </div>

        {q.status === "requested" && (
          <button disabled={busy} onClick={async () => { setBusy(true); try { await prepFn({ data: { id } }); reload(); } catch (e: any) { alert(e?.message ?? "Erro"); } finally { setBusy(false); } }} className="mb-4 w-full bg-sky-600 hover:bg-sky-700 text-white font-semibold px-4 py-2.5 rounded-lg flex items-center justify-center gap-2 disabled:opacity-50">
            <Wrench className="w-4 h-4" /> Marcar como "Em preparação" e avisar o cliente
          </button>
        )}


        {/* Items editor */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-bold">Itens do orçamento</p>
            {editable && (
              <div className="flex gap-2">
                <button onClick={() => addItem("service")} className="text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 px-3 py-1.5 rounded-md flex items-center gap-1"><Plus className="w-3 h-3" /> Serviço</button>
                <button onClick={() => addItem("part")} className="text-xs font-semibold bg-purple-100 text-purple-700 hover:bg-purple-200 px-3 py-1.5 rounded-md flex items-center gap-1"><Plus className="w-3 h-3" /> Peça</button>
              </div>
            )}
          </div>

          {items.length === 0 ? (
            <div className="text-center py-6 bg-gray-50 rounded-lg text-sm text-muted-foreground">
              {editable ? "Adicione serviços e peças acima." : "Sem itens."}
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((it, idx) => (
                <div key={idx} className={`border ${it.kind === "service" ? "border-primary/20 bg-primary/5" : "border-purple-200 bg-purple-50/40"} rounded-lg p-3`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs font-bold uppercase ${it.kind === "service" ? "text-primary" : "text-purple-700"}`}>{it.kind === "service" ? "Serviço" : "Peça"}</span>
                    {editable && <button onClick={() => removeItem(idx)} className="text-rose-500 hover:text-rose-700"><Trash2 className="w-4 h-4" /></button>}
                  </div>
                  <input
                    type="text" disabled={!editable}
                    placeholder="Descrição (ex: Revisão completa, Filtro de cabine, etc.)"
                    value={it.description}
                    onChange={e => updateItem(idx, { description: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-md border border-gray-200 bg-white mb-2 disabled:bg-gray-100"
                  />
                  <div className="grid grid-cols-12 gap-2 text-sm">
                    {it.kind === "part" && (
                      <input type="text" disabled={!editable} placeholder="Marca" value={it.brand ?? ""} onChange={e => updateItem(idx, { brand: e.target.value })} className="col-span-4 px-2 py-1.5 rounded-md border border-gray-200 bg-white disabled:bg-gray-100" />
                    )}
                    <input type="number" min={0.01} step="0.01" disabled={!editable} placeholder="Qtd" value={it.quantity} onChange={e => updateItem(idx, { quantity: Number(e.target.value) })} className={`${it.kind === "part" ? "col-span-2" : "col-span-3"} px-2 py-1.5 rounded-md border border-gray-200 bg-white disabled:bg-gray-100 text-right`} />
                    <input type="number" min={0} step="0.01" disabled={!editable} placeholder="Unit (R$)" value={it.unit_price} onChange={e => updateItem(idx, { unit_price: Number(e.target.value) })} className={`${it.kind === "part" ? "col-span-3" : "col-span-5"} px-2 py-1.5 rounded-md border border-gray-200 bg-white disabled:bg-gray-100 text-right`} />
                    <div className="col-span-3 text-right font-semibold pt-1.5">{fmtBRL(Number(it.quantity) * Number(it.unit_price))}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-gray-100 mt-3 pt-3 space-y-1 text-sm">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{fmtBRL(subtotal)}</span></div>
            <div className="flex justify-between items-center text-muted-foreground">
              <span>Desconto (R$)</span>
              <input type="number" min={0} step="0.01" disabled={!editable} value={discount} onChange={e => setDiscount(Number(e.target.value))} className="w-28 px-2 py-1 text-right rounded-md border border-gray-200 disabled:bg-gray-100" />
            </div>
            <div className="flex justify-between text-lg font-bold pt-1 border-t border-gray-100"><span>Total</span><span className="text-primary">{fmtBRL(total)}</span></div>
          </div>
        </div>

        {/* Meta fields */}
        <div className="grid sm:grid-cols-2 gap-3 mb-4">
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase block mb-1">Prazo estimado</label>
            <input type="text" disabled={!editable} value={duration} onChange={e => setDuration(e.target.value)} placeholder="Ex: 2 dias úteis" className="w-full px-3 py-2 text-sm rounded-md border border-gray-200 disabled:bg-gray-100" />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase block mb-1">Validade da proposta</label>
            <input type="date" disabled={!editable} value={validUntil} onChange={e => setValidUntil(e.target.value)} className="w-full px-3 py-2 text-sm rounded-md border border-gray-200 disabled:bg-gray-100" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-muted-foreground uppercase block mb-1">Condições de pagamento</label>
            <input type="text" disabled={!editable} value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} placeholder="Ex: 50% na entrada, restante na entrega · Aceita Pix e cartão em até 3x" className="w-full px-3 py-2 text-sm rounded-md border border-gray-200 disabled:bg-gray-100" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-muted-foreground uppercase block mb-1">Observações para o cliente</label>
            <textarea disabled={!editable} value={notes} onChange={e => setNotes(e.target.value)} rows={3} maxLength={4000} placeholder="Detalhes do serviço, garantia oferecida, recomendações…" className="w-full px-3 py-2 text-sm rounded-md border border-gray-200 disabled:bg-gray-100" />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-100">
          {editable ? (
            <>
              <button disabled={busy} onClick={() => save(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2.5 rounded-lg flex items-center gap-2 disabled:opacity-50"><Send className="w-4 h-4" /> Salvar e enviar ao cliente</button>
              <button disabled={busy} onClick={() => save(false)} className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 disabled:opacity-50"><Save className="w-4 h-4" /> Salvar rascunho</button>
            </>
          ) : (
            <div className="text-sm text-muted-foreground italic">Este orçamento está {q.status === "sent" || q.status === "viewed" ? "aguardando resposta do cliente" : "encerrado"}.</div>
          )}
          <button onClick={() => window.open(`/orcamentos/${q.id}/imprimir`, "_blank")} className="ml-auto bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2"><Printer className="w-4 h-4" /> Imprimir / PDF</button>
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="bg-[#25D366] hover:bg-[#1da851] text-white font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2"><MessageCircle className="w-4 h-4" /> WhatsApp</a>}
        </div>
      </div>

      {/* History */}
      {q.history.length > 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-5">
          <p className="text-xs font-semibold text-muted-foreground uppercase mb-3">Histórico</p>
          <ol className="space-y-2">
            {q.history.map(h => (
              <li key={h.id} className="text-sm flex items-start gap-3 border-l-2 border-gray-200 pl-3">
                <div className="flex-1">
                  <p><span className="font-semibold">{h.to_status}</span>{h.actor_role && <span className="text-muted-foreground"> · {h.actor_role}</span>}</p>
                  {h.comment && <p className="text-muted-foreground italic">"{h.comment}"</p>}
                </div>
                <span className="text-xs text-muted-foreground shrink-0">{fmtDateTime(h.created_at)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
