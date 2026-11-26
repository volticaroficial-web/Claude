import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircle, Car, ArrowLeft, ExternalLink, Send, Loader2, Check, CheckCheck, MoreVertical, Flag } from "lucide-react";
import { ObdReportCard, type ObdReportPayload } from "@/components/obd-pro/obd-report-card";
import { useQueryClient } from "@tanstack/react-query";
import { markMessageNotificationsRead } from "@/hooks/use-message-unread-count";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ListingMessage {
  id: number;
  listing_id: number;
  listing_title: string | null;
  listing_image: string | null;
  vendor_name: string | null;
  vendor_wp_id: number | null;
  sender_id: number;
  content: string;
  reply: string | null;
  replied_at: string | null;
  read_at: string | null;
  obd_report_json?: unknown;
  created_at: string;
  direction: "sent" | "received";
  mine: boolean;
  conversation_id?: string | null;
}

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Cada conversa é isolada por conversation_id (anúncio + comprador), nunca
// só pelo anúncio — dois compradores no mesmo anúncio jamais se cruzam.
function groupByConversation(msgs: ListingMessage[]) {
  const map = new Map<string, { id: string; listingId: number; title: string; image: string | null; vendorName: string | null; messages: ListingMessage[] }>();
  for (const m of msgs) {
    const key = m.conversation_id ?? `listing-${m.listing_id}`;
    if (!map.has(key)) {
      map.set(key, {
        id: key,
        listingId: m.listing_id,
        title: m.listing_title ?? `Veículo #${m.listing_id}`,
        image: m.listing_image,
        vendorName: m.vendor_name,
        messages: [],
      });
    }
    map.get(key)!.messages.push(m);
  }
  return Array.from(map.values()).sort((a, b) => {
    const aLast = a.messages[a.messages.length - 1]?.created_at ?? "";
    const bLast = b.messages[b.messages.length - 1]?.created_at ?? "";
    return bLast.localeCompare(aLast);
  });
}

export default function Mensagens() {
  const [, navigate] = useLocation();
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [msgs, setMsgs] = useState<ListingMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [composer, setComposer] = useState<Record<string, string>>({});
  const [composerSending, setComposerSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Respostas rápidas contextuais (curtas, editáveis antes de enviar)
  const QUICK_REPLIES_BUYER = [
    "Ainda está disponível?",
    "Aceita proposta?",
    "Onde fica o veículo?",
    "Tem laudo/OBD?",
  ];
  const QUICK_REPLIES_SELLER = [
    "Sim, disponível!",
    "Podemos conversar sobre valor.",
    "Posso te mandar mais fotos.",
    "Prefere WhatsApp?",
  ];

  const reload = async () => {
    const headers = await authHeaders();
    const r = await fetch(`${BASE}/api/listing-messages`, { credentials: "include", headers });
    if (r.ok) {
      setMsgs(await r.json());
      if (user?.authUserId) {
        await markMessageNotificationsRead(user.authUserId);
        queryClient.invalidateQueries({ queryKey: ["message-unread", user.authUserId] });
      }
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate(`/entrar?returnTo=/mensagens`); return; }
    reload().catch(() => {}).finally(() => setLoading(false));
  }, [user, authLoading]);

  // Realtime: novas mensagens e atualizações (read_at, reply) — estilo WhatsApp
  useEffect(() => {
    if (!user?.authUserId) return;
    const ch = supabase
      .channel(`listing-msgs-${user.authUserId}`)
      .on("postgres_changes" as never, { event: "*", schema: "public", table: "listing_messages" }, (payload: { new?: { sender_auth_id?: string } }) => {
        reload().catch(() => {});
        // Ao receber uma mensagem nova (de outra pessoa), reabre o prompt
        if (payload?.new?.sender_auth_id && payload.new.sender_auth_id !== user.authUserId) {
          import("@/lib/permission-nudge").then(m => m.nudgePushPermission("receive-message")).catch(() => {});
        }
      })
      .subscribe();
    // Refetch on tab focus para garantir entrega
    const onFocus = () => reload().catch(() => {});
    window.addEventListener("focus", onFocus);
    const interval = window.setInterval(onFocus, 20000);
    return () => {
      supabase.removeChannel(ch);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [user?.authUserId]);

  const groups = groupByConversation(msgs);
  const selectedGroup = selected !== null ? groups.find(g => g.id === selected) : null;
  // Papel do usuário nesta conversa: quem MANDOU a 1ª mensagem é o comprador.
  const firstMsg = selectedGroup?.messages[0];
  const iAmSeller = !!(firstMsg && !firstMsg.mine);

  // Auto-scroll pro fim ao trocar de conversa ou receber msg nova
  useEffect(() => {
    if (selected !== null) {
      requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
    }
  }, [selected, selectedGroup?.messages.length]);

  // Trava o scroll da página quando a conversa está aberta (overlay full-screen estilo WhatsApp)
  useEffect(() => {
    if (selected === null) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [selected]);

  // Compositor unificado — comprador OU vendedor enviam mensagens seguidas
  async function sendNewMessage(group: NonNullable<typeof selectedGroup>) {
    const text = (composer[group.id] ?? "").trim();
    if (!text || composerSending) return;
    // Descobre metadados do anúncio a partir de qualquer mensagem do thread
    const anyMsg = group.messages[0];
    if (!anyMsg) return;
    setComposerSending(true);
    try {
      import("@/lib/permission-nudge").then(m => m.nudgePushPermission("send-message")).catch(() => {});
      const headers = await authHeaders();
      const r = await fetch(`${BASE}/api/listing-messages`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          conversationId: group.messages[0]?.conversation_id ?? null,
          listingId: group.listingId,
          listingTitle: group.title,
          listingImage: group.image,
          vendorWpId: anyMsg.vendor_wp_id,
          vendorName: anyMsg.vendor_name,
          content: text,
        }),
      });
      if (r.ok) {
        setComposer(prev => { const n = { ...prev }; delete n[group.id]; return n; });
        await reload();
      } else {
        const err = await r.json().catch(() => ({}));
        alert(err?.error || "Falha ao enviar mensagem");
      }
    } finally {
      setComposerSending(false);
    }
  }

  function reportThread(group: NonNullable<typeof selectedGroup>) {
    setMenuOpen(false);
    const subject = `Denúncia — conversa do anúncio "${group.title}" (#${group.listingId})`;
    const body = `Olá equipe VoltiCar,\n\nGostaria de denunciar a conversa referente ao anúncio "${group.title}" (ID ${group.listingId}) por:\n\n[ ] Spam\n[ ] Golpe/fraude\n[ ] Ofensa/assédio\n[ ] Outro: _______\n\nDetalhes:\n`;
    window.location.href = `mailto:contato@volticar.com.br?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  if (authLoading || loading) return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 py-10 animate-pulse space-y-3">
        {[1, 2, 3].map(i => <div key={i} className="h-20 bg-gray-100 rounded-2xl" />)}
      </div>
    </Layout>
  );

  return (
    <Layout>
      <div className="min-h-screen bg-gray-50">
        {/* Barra secundária só na LISTA — na conversa o cabeçalho vira o do WhatsApp */}
        {selected === null && (
          <div className="bg-white border-b border-gray-100 sticky safe-sticky-top md:top-14 z-20">
            <div className="max-w-4xl mx-auto px-4 h-12 flex items-center gap-3">
              <button onClick={() => navigate("/classificados")} className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 font-medium">
                <ArrowLeft className="w-4 h-4" /> Classificados
              </button>
              <span className="text-sm font-semibold text-gray-900">Minhas Mensagens</span>
            </div>
          </div>
        )}

        <div className={`max-w-4xl mx-auto ${selected === null ? "px-4 py-5" : "px-0 sm:px-4 sm:py-5"}`}>
          {/* Thread list */}
          {selected === null && (
            <>
              {groups.length === 0 ? (
                <div className="text-center py-20">
                  <MessageCircle className="w-14 h-14 text-gray-200 mx-auto mb-4" />
                  <h2 className="fluid-lg font-bold text-gray-700 mb-1">Nenhuma mensagem ainda</h2>
                  <p className="text-sm text-gray-400 mb-5">Encontre um veículo e entre em contato com o vendedor.</p>
                  <button onClick={() => navigate("/classificados")}
                    className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold px-5 py-2.5 rounded-xl text-sm hover:opacity-90 transition-opacity">
                    Ver classificados
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-gray-400 mb-3">{groups.length} conversa{groups.length !== 1 ? "s" : ""}</p>
                  {groups.map(g => {
                    const last = g.messages[g.messages.length - 1];
                    const anyReceived = g.messages.some(m => m.direction === "received");
                    return (
                      <button key={g.id} onClick={() => setSelected(g.id)}
                        className="w-full bg-white rounded-2xl border border-gray-100 p-4 flex items-center gap-3 hover:border-primary/30 hover:shadow-sm transition-all text-left">
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                          {g.image
                            ? <img src={g.image} alt="" className="w-full h-full object-cover" />
                            : <Car className="w-8 h-8 text-gray-300 m-auto mt-3" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-gray-900 text-sm truncate">{g.title}</p>
                            {anyReceived && <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-bold">RECEBIDA</span>}
                          </div>
                          {g.vendorName && <p className="text-xs text-gray-400 mb-0.5">Vendedor: {g.vendorName}</p>}
                          <p className="text-xs text-gray-500 truncate">{last?.content}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[11px] text-gray-400">
                            {new Date(last?.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                          </p>
                          <span className="inline-block mt-1 text-[11px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                            {g.messages.length} msg{g.messages.length !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Message thread */}
          {selected !== null && selectedGroup && (
            <div className="fixed inset-0 z-[1100] bg-white flex flex-col" style={{ height: "100dvh" }}>
              {/* Cabeçalho estilo WhatsApp — FIXO no topo */}
              <div className="shrink-0 flex items-center gap-3 px-3 py-2.5 border-b border-gray-100 bg-white pt-2.5">
                <button
                  onClick={() => setSelected(null)}
                  className="p-1.5 -ml-1 rounded-full hover:bg-gray-100 shrink-0"
                  aria-label="Voltar"
                >
                  <ArrowLeft className="w-5 h-5 text-gray-700" />
                </button>
                <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 shrink-0 grid place-items-center">
                  {selectedGroup.image
                    ? <img src={selectedGroup.image} alt="" className="w-full h-full object-cover" />
                    : <Car className="w-6 h-6 text-gray-300" />}
                </div>
                <button
                  onClick={() => navigate(`/classificados/${selectedGroup.listingId}`)}
                  className="flex-1 min-w-0 text-left"
                >
                  <p className="font-semibold text-gray-900 text-sm truncate">{selectedGroup.title}</p>
                  {selectedGroup.vendorName && <p className="text-[11px] text-gray-500 truncate">{selectedGroup.vendorName}</p>}
                </button>
                <div className="relative shrink-0">
                  <button
                    onClick={() => setMenuOpen(v => !v)}
                    className="p-2 rounded-full hover:bg-gray-100"
                    aria-label="Mais opções"
                  >
                    <MoreVertical className="w-5 h-5 text-gray-600" />
                  </button>
                  {menuOpen && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                      <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-40 min-w-[180px] py-1">
                        <button
                          onClick={() => { setMenuOpen(false); navigate(`/classificados/${selectedGroup.listingId}`); }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2"
                        >
                          <ExternalLink className="w-4 h-4 text-gray-500" /> Ver anúncio
                        </button>
                        <button
                          onClick={() => reportThread(selectedGroup)}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 text-red-600"
                        >
                          <Flag className="w-4 h-4" /> Denunciar
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Messages bidirectional — bolhas estilo WhatsApp */}
              <div className="flex-1 min-h-0 p-3 sm:p-4 space-y-1.5 overflow-y-auto overscroll-contain bg-[#efeae2] [background-image:radial-gradient(rgba(0,0,0,0.03)_1px,transparent_1px)] [background-size:14px_14px]">
                {selectedGroup.messages.map((m, idx) => {
                  const report = m.obd_report_json as ObdReportPayload | null;
                  const isMine = m.mine;
                  const prev = selectedGroup.messages[idx - 1];
                  const showAuthor = !prev || prev.mine !== m.mine;
                  return (
                    <div key={m.id} className="space-y-1">
                      <div className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                        <div className="max-w-[85%] space-y-1">
                          {!isMine && showAuthor && (
                            <p className="text-[10px] text-emerald-700 font-semibold pl-2">
                              {m.direction === "received" ? "Comprador" : (m.vendor_name ?? "Vendedor")}
                            </p>
                          )}
                          {report?.kind === "obd_full_report" && <ObdReportCard report={report} />}
                          {m.content && (
                            <div className={`relative rounded-lg px-2.5 pt-1.5 pb-1 shadow-sm ${
                              isMine
                                ? "bg-[#d9fdd3] text-gray-900 rounded-tr-sm"
                                : "bg-white text-gray-900 rounded-tl-sm"
                            }`}>
                              <p className="text-[14px] leading-snug whitespace-pre-line pr-14">{m.content}</p>
                              <div className="float-right flex items-center gap-1 ml-2 -mt-0.5 text-[10px] text-gray-500 select-none">
                                <span>{new Date(m.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                                {isMine && (
                                  m.read_at
                                    ? <CheckCheck className="w-3.5 h-3.5 text-sky-500" aria-label="Lida" />
                                    : <CheckCheck className="w-3.5 h-3.5 text-gray-400" aria-label="Entregue" />
                                )}
                              </div>
                              <div className="clear-both" />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Réplica legada armazenada no campo `reply` (mensagens antigas) */}
                      {m.reply && (
                        <div className={`flex ${isMine ? "justify-start" : "justify-end"}`}>
                          <div className="max-w-[85%]">
                            {isMine && <p className="text-[10px] text-emerald-700 font-semibold pl-2 mb-0.5">{m.vendor_name ?? "Vendedor"}</p>}
                            <div className={`relative rounded-lg px-2.5 pt-1.5 pb-1 shadow-sm ${
                              isMine ? "bg-white text-gray-900 rounded-tl-sm" : "bg-[#d9fdd3] text-gray-900 rounded-tr-sm"
                            }`}>
                              <p className="text-[14px] leading-snug whitespace-pre-line pr-14">{m.reply}</p>
                              {m.replied_at && (
                                <div className="float-right text-[10px] text-gray-500 -mt-0.5 ml-2">
                                  {new Date(m.replied_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                                </div>
                              )}
                              <div className="clear-both" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {/* Composer unificado — FIXO no rodapé, respeita safe-area e teclado */}
              <div className="shrink-0 border-t border-gray-100 bg-[#f0f2f5]" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px))" }}>
                {/* Respostas rápidas */}
                {!(composer[selectedGroup.id] ?? "").trim() && (
                  <div className="flex gap-1.5 overflow-x-auto px-3 pt-2 pb-1 no-scrollbar">
                    {(iAmSeller ? QUICK_REPLIES_SELLER : QUICK_REPLIES_BUYER).map(q => (
                      <button
                        key={q}
                        onClick={() => setComposer(prev => ({ ...prev, [selectedGroup.id]: q }))}
                        className="shrink-0 text-xs bg-white border border-gray-200 text-gray-700 rounded-full px-3 py-1 hover:border-primary/40"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
                <div className="p-2 flex items-end gap-2">
                  <textarea
                    value={composer[selectedGroup.id] ?? ""}
                    onChange={e => setComposer(prev => ({ ...prev, [selectedGroup.id]: e.target.value }))}
                    onKeyDown={e => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        sendNewMessage(selectedGroup);
                      }
                    }}
                    placeholder={iAmSeller ? "Responder ao comprador..." : "Escreva uma mensagem..."}
                    rows={1}
                    className="flex-1 resize-none text-sm rounded-3xl bg-white border border-transparent px-4 py-2.5 focus:outline-none focus:border-primary max-h-32 shadow-sm"
                  />
                  <button
                    onClick={() => sendNewMessage(selectedGroup)}
                    disabled={!(composer[selectedGroup.id] ?? "").trim() || composerSending}
                    className="shrink-0 bg-primary text-primary-foreground rounded-full w-11 h-11 flex items-center justify-center disabled:opacity-40 shadow-sm"
                    aria-label="Enviar"
                  >
                    {composerSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
