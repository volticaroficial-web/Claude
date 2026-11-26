import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useParams as useTsrParams } from "@tanstack/react-router";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import {
  ArrowLeft, MapPin, Zap, Heart, Share2, ExternalLink,
  ChevronLeft, ChevronRight, MessageCircle, Calendar,
  Gauge, Palette, Settings2, Car, Shield, Battery,
  X, Send, Check, BatteryFull, Plug, Activity,
  User, Lock, Loader2, Mail
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { waLink, waMessages } from "@/lib/whatsapp";
import { trackAdsConversion } from "@/lib/gtag";
import { shareContent } from "@/lib/native/share";
import { ObdReportCard, type ObdReportPayload } from "@/components/obd-pro/obd-report-card";
import { buildObdReport, listVehiclesWithObd } from "@/lib/obd-report.functions";
import { useListingFavorites } from "@/hooks/use-listing-favorites";
import { trackListingClick } from "@/lib/listing-tracking";



const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ── EV specs (fetched from /api/ev-specs, AI-estimated + cached) ─────────────
interface EvSpecs {
  batteryKwh: number;
  rangeKm: number;
  connectors: string[];
  fastChargeKw: number;
  fastChargeTime: string;
  accel0100: string;
  potenciaKw?: number;
  tipo?: string;
  nota?: string;
  estimated?: boolean;
}


// ── Types ────────────────────────────────────────────────────────────────────
interface Veiculo {
  id: number; nome: string; slug: string; url: string; descricao: string | null;
  marca: string | null; modelo: string | null; ano: string | null;
  sistema: string | null; cambio: string | null; quilometragem: number | null;
  cor: string | null; categoria: string | null; tracao: string | null;
  portas: string | null; preco: number | null;
  cidade: string; estado: string;
  thumbnail: string | null; galeria: string[]; destaque: boolean;
  opcionais: string[]; seguranca: string[];
  vendedor: { id: number; nome: string; url?: string } | null;
  whatsapp?: string | null;
}

interface ListingMessage {
  id: number; content: string; created_at: string;
  obd_report_json?: unknown;
  sender_id?: number;
}


function fmtPreco(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtKm(n: number) { return `${n.toLocaleString("pt-BR")} km`; }

function SistemaTag({ sistema }: { sistema: string | null }) {
  if (!sistema) return null;
  const s = sistema.toLowerCase();
  if (s === "elétrico" || s === "eletrico")
    return <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-green-100 text-green-700 border border-green-200"><Zap className="w-3 h-3" />Elétrico</span>;
  if (s.includes("híbrido") || s.includes("hibrido"))
    return <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-blue-100 text-blue-700 border border-blue-200">🔋 Híbrido</span>;
  return <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-purple-100 text-purple-700 border border-purple-200">🔌 PHEV</span>;
}

// ── Main component ───────────────────────────────────────────────────────────
export default function ClassificadosDetail() {
  const params = useTsrParams({ strict: false }) as { id?: string };
  const [, navigate] = useLocation();
  const { user, login, register } = useAuth();
  const [car, setCar] = useState<Veiculo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const { isFavorite, toggle: toggleListingFav } = useListingFavorites();
  const [evSpecs, setEvSpecs] = useState<EvSpecs | null>(null);
  const [evSpecsLoading, setEvSpecsLoading] = useState(false);

  // Messaging state
  const [msgOpen, setMsgOpen] = useState(false);
  const [msgText, setMsgText] = useState("");
  const [msgSending, setMsgSending] = useState(false);
  const [msgSent, setMsgSent] = useState(false);
  const [prevMsgs, setPrevMsgs] = useState<ListingMessage[]>([]);
  const msgAreaRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  const lbTouchStartX = useRef<number | null>(null);

  // Quick auth modal state
  const [quickRegOpen, setQuickRegOpen] = useState(false);
  const [regTab, setRegTab] = useState<"entrar" | "cadastrar">("cadastrar");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState("");
  const [regDone, setRegDone] = useState(false);

  useEffect(() => {
    if (!params.id) return;
    setLoading(true);
    fetch(`${BASE}/api/classificados/${params.id}`)
      .then(r => { if (!r.ok) { setNotFound(true); return null; } return r.json(); })
      .then(d => { if (d) setCar(d); })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    if (!params.id) return;
    fetch(`${BASE}/api/classificados/${params.id}/view`, { method: "POST" }).catch(() => {});
  }, [params.id]);

  // Load previous messages when panel opens
  useEffect(() => {
    if (!msgOpen || !params.id || !user) return;
    (async () => {
      const headers = await authHeaders();
      const r = await fetch(`${BASE}/api/listing-messages?listingId=${params.id}`, {
        credentials: "include",
        headers,
      });
      if (r.ok) {
        const data = await r.json();
        setPrevMsgs(Array.isArray(data) ? data : []);
      }
    })().catch(() => {});
  }, [msgOpen, params.id, user]);

  // Scroll to bottom of messages
  useEffect(() => {
    if (msgAreaRef.current) msgAreaRef.current.scrollTop = msgAreaRef.current.scrollHeight;
  }, [prevMsgs]);

  async function sendMessage(extra?: { content?: string; obdReportJson?: ObdReportPayload | null }) {
    const content = extra?.content ?? msgText.trim();
    if (!content || !car || !user) return;
    setMsgSending(true);
    try {
      // Reabre prompt de notificações enquanto ainda não foi concedido
      import("@/lib/permission-nudge").then(m => m.nudgePushPermission("send-message")).catch(() => {});
      const headers = await authHeaders();
      const r = await fetch(`${BASE}/api/listing-messages`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          listingId: car.id,
          listingTitle: car.nome,
          listingImage: car.thumbnail ?? "",
          vendorWpId: car.vendedor?.id,
          vendorName: car.vendedor?.nome,
          content,
          obdReportJson: extra?.obdReportJson ?? undefined,
        }),
      });
      if (r.ok) {
        const result = await r.json();
        const msg = result.message ?? result;
        if (msg && msg.id) {
          setPrevMsgs(p => [...p, msg]);
        }
        if (!extra) setMsgText("");
        setMsgSent(true);
        setTimeout(() => setMsgSent(false), 3000);
      } else {
        const err = await r.json().catch(() => ({}));
        setRegError(err?.error || "Não foi possível enviar a mensagem.");
      }
    } finally {
      setMsgSending(false);
    }
  }

  // Envia relatório OBD2 completo (anunciante → comprador)
  const [sendingReport, setSendingReport] = useState(false);
  const [vehiclePickerOpen, setVehiclePickerOpen] = useState(false);
  const [myVehicles, setMyVehicles] = useState<Array<{ id: number; nickname: string | null; brand_text: string | null; model_text: string | null }>>([]);

  async function openSendReport() {
    if (!user) { setQuickRegOpen(true); return; }
    try {
      const list = await listVehiclesWithObd();
      setMyVehicles(list);
      if (list.length === 0) {
        setRegError("Adicione um veículo à sua garagem primeiro.");
        return;
      }
      if (list.length === 1) {
        await doSendReport(list[0].id);
      } else {
        setVehiclePickerOpen(true);
      }
    } catch {
      setRegError("Falha ao carregar veículos.");
    }
  }

  async function doSendReport(vehicleId: number) {
    setVehiclePickerOpen(false);
    setSendingReport(true);
    try {
      const payload = await buildObdReport({ data: { vehicleId } });
      await sendMessage({
        content: "📋 Relatório OBD2 completo enviado",
        obdReportJson: payload,
      });
    } catch (e) {
      setRegError("Falha ao montar relatório: " + (e instanceof Error ? e.message : "erro"));
    } finally {
      setSendingReport(false);
    }
  }


  async function handleQuickAuth(e: React.FormEvent) {
    e.preventDefault();
    setRegLoading(true);
    setRegError("");
    try {
      if (regTab === "entrar") {
        await login(regEmail, regPassword);
        setQuickRegOpen(false);
        setMsgOpen(true);
      } else {
        const result = await register(regName, regEmail, regPassword);
        if (result?.devVerifyLink) {
          setRegDone(true);
        } else {
          setRegDone(true);
        }
      }
    } catch (err: unknown) {
      setRegError((err as { message?: string })?.message ?? "Erro ao processar. Tente novamente.");
    } finally {
      setRegLoading(false);
    }
  }

  const images = car ? (car.galeria.length ? car.galeria : car.thumbnail ? [car.thumbnail] : []) : [];
  const isEv = !!(car?.sistema && (car.sistema.toLowerCase().includes("létrico") || car.sistema.toLowerCase().includes("híbrido") || car.sistema.toLowerCase().includes("phev")));

  useEffect(() => {
    if (!isEv || !car?.marca || !car?.modelo) { setEvSpecs(null); return; }
    const ac = new AbortController();
    setEvSpecsLoading(true);
    const qs = new URLSearchParams({
      brand: car.marca,
      model: car.modelo,
      ...(car.ano ? { year: String(parseInt(car.ano, 10) || "") } : {}),
    });
    fetch(`/api/ev-specs?${qs.toString()}`, { signal: ac.signal })
      .then(r => r.ok ? r.json() : null)
      .then(j => { if (j?.specs) setEvSpecs(j.specs); else setEvSpecs(null); })
      .catch(() => {})
      .finally(() => setEvSpecsLoading(false));
    return () => ac.abort();
  }, [isEv, car?.marca, car?.modelo, car?.ano]);

  if (loading) return (
    <Layout>
      <div className="px-4 py-8 animate-pulse max-w-screen-2xl mx-auto">
        <div className="aspect-[21/9] bg-gray-100 rounded-2xl mb-4" />
        <div className="h-7 bg-gray-100 rounded w-2/3 mb-3" />
        <div className="h-9 bg-gray-100 rounded w-1/3 mb-6" />
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl" />)}
        </div>
      </div>
    </Layout>
  );

  if (notFound || !car) return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <div className="text-5xl mb-4">🔍</div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Veículo não encontrado</h2>
        <button onClick={() => navigate("/classificados")} className="text-primary font-semibold hover:underline">← Voltar aos classificados</button>
      </div>
    </Layout>
  );

  return (
    <Layout>
      <div className="min-h-screen bg-gray-50 overflow-x-hidden">
        {/* Back bar — full width */}
        <div className="bg-white border-b border-gray-100 sticky safe-sticky-top md:top-14 z-20">
          <div className="px-4 md:px-8 xl:px-14 h-12 flex items-center justify-between">
            <button onClick={() => navigate("/classificados")} className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 transition-colors font-medium">
              <ArrowLeft className="w-4 h-4" /> Classificados
            </button>
            <div className="flex items-center gap-2">
              {(() => { const liked = car ? isFavorite(car.id) : false; return (
              <button onClick={() => car && toggleListingFav(car.id)} className={`p-2 rounded-xl transition-colors ${liked ? "text-red-500 bg-red-50" : "text-gray-400 hover:bg-gray-100"}`}>
                <Heart className={`w-4 h-4 ${liked ? "fill-red-500" : ""}`} />
              </button>
              ); })()}
              <button onClick={() => shareContent({ title: car.nome, text: `Confira ${car.nome} na VoltiCar`, url: window.location.href }).catch(() => {})}
                className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 transition-colors">
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Main layout */}
        <div className="max-w-screen-2xl mx-auto px-4 md:px-6 lg:px-8 py-5 overflow-x-hidden pb-5">
          <div className="grid lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_360px] 2xl:grid-cols-[1fr_400px] gap-5 items-start">

            {/* ── LEFT: Gallery + Details ── */}
            <div className="min-w-0">
              {/* Main gallery */}
              <div
                className="relative aspect-[16/9] bg-gray-100 rounded-2xl overflow-hidden mb-2 select-none"
                onTouchStart={e => { touchStartX.current = e.touches[0].clientX; }}
                onTouchEnd={e => {
                  if (touchStartX.current === null || images.length <= 1) return;
                  const dx = e.changedTouches[0].clientX - touchStartX.current;
                  if (Math.abs(dx) > 40) {
                    setImgIndex(i => dx < 0 ? (i + 1) % images.length : (i - 1 + images.length) % images.length);
                  }
                  touchStartX.current = null;
                }}
              >
                {images.length > 0
                  ? <img
                      src={images[imgIndex]}
                      alt={car.nome}
                      className="w-full h-full object-cover cursor-zoom-in"
                      draggable={false}
                      onClick={() => setLightboxOpen(true)}
                    />
                  : <div className="w-full h-full flex items-center justify-center text-gray-200"><Car className="w-20 h-20" /></div>
                }
                {images.length > 1 && (
                  <>
                    <button onClick={() => setImgIndex(i => (i - 1 + images.length) % images.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 backdrop-blur text-white flex items-center justify-center hover:bg-black/70 transition-colors">
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button onClick={() => setImgIndex(i => (i + 1) % images.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 backdrop-blur text-white flex items-center justify-center hover:bg-black/70 transition-colors">
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <span className="absolute bottom-3 right-3 bg-black/50 backdrop-blur text-white text-xs px-2 py-0.5 rounded-full">
                      {imgIndex + 1}/{images.length}
                    </span>
                  </>
                )}
                {car.destaque && (
                  <span className="absolute top-3 left-3 text-xs font-extrabold px-2.5 py-1 rounded-full bg-primary text-primary-foreground shadow">⭐ DESTAQUE</span>
                )}
              </div>

              {/* Thumbnails strip */}
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto scrollbar-hide mb-5 pb-1">
                  {images.slice(0, 12).map((src, i) => (
                    <button key={i} onClick={() => setImgIndex(i)}
                      className={`flex-shrink-0 w-20 h-14 rounded-lg overflow-hidden border-2 transition-all ${i === imgIndex ? "border-primary" : "border-transparent opacity-60 hover:opacity-90"}`}>
                      <img src={src} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Specs grid */}
              <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-4">
                <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Settings2 className="w-4 h-4 text-primary" /> Especificações
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                  {[
                    { icon: Calendar,  label: "Ano/Modelo",     val: car.ano },
                    { icon: Gauge,     label: "Quilometragem",   val: car.quilometragem !== null ? fmtKm(car.quilometragem) : null },
                    { icon: Settings2, label: "Câmbio",          val: car.cambio },
                    { icon: Car,       label: "Categoria",       val: car.categoria },
                    { icon: Palette,   label: "Cor",             val: car.cor },
                    { icon: Shield,    label: "Tração",          val: car.tracao },
                    { icon: Car,       label: "Portas",          val: car.portas },
                  ].filter(s => s.val).map(({ icon: Icon, label, val }) => (
                    <div key={label} className="bg-gray-50/80 rounded-xl p-3 border border-gray-100 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <Icon className="w-3 h-3 text-gray-400 shrink-0" />
                        <p className="text-xs text-gray-400 leading-snug">{label}</p>
                      </div>
                      <p className="text-sm font-semibold text-gray-900 break-words">{val}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* EV / Hybrid tech specs */}
              {isEv && (
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-2xl p-5 mb-4">
                  <div className="flex items-center gap-2 mb-4">
                    <Zap className="w-5 h-5 text-green-600" />
                    <h3 className="font-bold text-green-800">Dados do Sistema Elétrico</h3>
                    <SistemaTag sistema={car.sistema} />
                  </div>

                  {evSpecs ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                        {evSpecs.batteryKwh > 0 && (
                          <div className="bg-white/80 rounded-xl p-3 border border-green-100">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <BatteryFull className="w-3 h-3 text-green-500" />
                              <p className="text-xs text-green-600">Bateria</p>
                            </div>
                            <p className="text-sm font-bold text-green-900">{evSpecs.batteryKwh} kWh</p>
                          </div>
                        )}
                        {evSpecs.rangeKm > 0 && (
                          <div className="bg-white/80 rounded-xl p-3 border border-green-100">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <Activity className="w-3 h-3 text-green-500" />
                              <p className="text-xs text-green-600">Autonomia (WLTP)</p>
                            </div>
                            <p className="text-sm font-bold text-green-900">{evSpecs.rangeKm} km</p>
                          </div>
                        )}
                        {evSpecs.fastChargeKw > 0 && (
                          <div className="bg-white/80 rounded-xl p-3 border border-green-100">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <Zap className="w-3 h-3 text-green-500" />
                              <p className="text-xs text-green-600">Recarga rápida</p>
                            </div>
                            <p className="text-sm font-bold text-green-900">{evSpecs.fastChargeKw} kW</p>
                          </div>
                        )}
                        {evSpecs.fastChargeTime !== "Sem plug-in" && (
                          <div className="bg-white/80 rounded-xl p-3 border border-green-100">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <Battery className="w-3 h-3 text-green-500" />
                              <p className="text-xs text-green-600">Tempo recarga</p>
                            </div>
                            <p className="text-sm font-bold text-green-900">{evSpecs.fastChargeTime}</p>
                          </div>
                        )}
                        <div className="bg-white/80 rounded-xl p-3 border border-green-100">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <Activity className="w-3 h-3 text-green-500" />
                            <p className="text-xs text-green-600">0–100 km/h</p>
                          </div>
                          <p className="text-sm font-bold text-green-900">{evSpecs.accel0100}</p>
                        </div>
                        {evSpecs.potenciaKw && (
                          <div className="bg-white/80 rounded-xl p-3 border border-green-100">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <Zap className="w-3 h-3 text-green-500" />
                              <p className="text-xs text-green-600">Potência</p>
                            </div>
                            <p className="text-sm font-bold text-green-900">{evSpecs.potenciaKw} kW <span className="text-xs font-normal text-green-700">({Math.round(evSpecs.potenciaKw * 1.36)} cv)</span></p>
                          </div>
                        )}
                        {evSpecs.connectors.length > 0 && (
                          <div className="bg-white/80 rounded-xl p-3 border border-green-100 col-span-2">
                            <div className="flex items-center gap-1.5 mb-1">
                              <Plug className="w-3 h-3 text-green-500" />
                              <p className="text-xs text-green-600">Conectores</p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {evSpecs.connectors.map((c: string) => (
                                <span key={c} className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-800 border border-green-200">{c}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      {evSpecs.nota && (
                        <p className="text-xs text-green-600 bg-green-100/60 rounded-lg px-3 py-2 border border-green-200">
                          ℹ️ {evSpecs.nota}
                        </p>
                      )}
                      <p className="text-[11px] text-green-600/80 mt-2 flex items-center gap-1">
                        <span className="inline-block px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-semibold text-[10px]">IA</span>
                        Dados estimados por IA a partir de marca/modelo/ano. Pode variar conforme a versão específica.
                      </p>
                    </>
                  ) : evSpecsLoading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 animate-pulse">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="h-14 bg-white/60 rounded-xl border border-green-100" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { label: "Sistema", val: car.sistema },
                        { label: "Tração", val: car.tracao },
                      ].filter(s => s.val).map(({ label, val }) => (
                        <div key={label} className="bg-white/70 rounded-xl p-3 border border-green-100">
                          <p className="text-xs text-green-600 mb-0.5">{label}</p>
                          <p className="text-sm font-bold text-green-900">{val}</p>
                        </div>
                      ))}
                      <p className="text-xs text-green-600 col-span-full opacity-70 mt-1">Dados detalhados de bateria e autonomia disponíveis na descrição do anúncio.</p>
                    </div>
                  )}
                </div>
              )}

              {/* Description */}
              {car.descricao && (
                <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-4">
                  <h3 className="font-bold text-gray-900 mb-3">Descrição</h3>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">{car.descricao}</p>
                </div>
              )}

              {/* Opcionais */}
              {car.opcionais.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-4">
                  <h3 className="font-bold text-gray-900 mb-3">Opcionais</h3>
                  <div className="flex flex-wrap gap-2">
                    {car.opcionais.map(op => (
                      <span key={op} className="text-xs px-3 py-1 rounded-full bg-gray-100 text-gray-600 border border-gray-200">{op}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Segurança */}
              {car.seguranca?.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-4">
                  <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2"><Shield className="w-4 h-4 text-primary" /> Segurança</h3>
                  <div className="flex flex-wrap gap-2">
                    {car.seguranca.map(s => (
                      <span key={s} className="text-xs px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">{s}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ── RIGHT: Price + Contact card ── */}
            <div className="lg:sticky lg:top-[105px]">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-4">
                {/* Title */}
                <div className="mb-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h1 className="font-extrabold text-gray-900 text-xl leading-tight">
                      {car.marca} {car.modelo}
                    </h1>
                    <SistemaTag sistema={car.sistema} />
                  </div>
                  <p className="text-gray-400 text-sm">{car.ano}{car.cor ? ` · ${car.cor}` : ""}{car.categoria ? ` · ${car.categoria}` : ""}</p>
                </div>

                {/* Price */}
                <div className="bg-gray-50 rounded-xl p-4 mb-4">
                  <p className="text-xs text-gray-400 mb-0.5">Preço pedido</p>
                  <p className="text-3xl font-extrabold text-primary">
                    {car.preco ? fmtPreco(car.preco) : "Consultar"}
                  </p>
                </div>



                {/* Location */}
                {car.cidade && (
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-5">
                    <MapPin className="w-4 h-4 text-primary shrink-0" />
                    <span>{car.cidade}{car.estado ? `, ${car.estado}` : ""}</span>
                  </div>
                )}

                {/* CTA Buttons */}
                <div className="space-y-2.5">
                  {user ? (
                    <button
                      onClick={() => setMsgOpen(true)}
                      className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                    >
                      <MessageCircle className="w-4 h-4" /> Enviar mensagem ao vendedor
                    </button>
                  ) : (
                    <button
                      onClick={() => setQuickRegOpen(true)}
                      className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                    >
                      <MessageCircle className="w-4 h-4" /> Entre para contatar o vendedor
                    </button>
                  )}

                  {car.whatsapp && (() => {
                    const href = waLink(car.whatsapp, waMessages.classificado(car.marca, car.modelo, car.ano));
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => { trackListingClick(car.id, "whatsapp"); trackAdsConversion("contact_lead"); }}
                        className="w-full bg-[#25D366] text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow-sm"
                      >
                        <MessageCircle className="w-4 h-4" /> Contatar via WhatsApp
                      </a>
                    ) : null;
                  })()}

                  {/* Solicitar relatório OBD ao vendedor */}
                  <button
                    onClick={() => {
                      if (!user) { setQuickRegOpen(true); return; }
                      setMsgText(
                        `Olá! Tenho interesse no ${car.marca ?? ""} ${car.modelo ?? ""} ${car.ano ?? ""}. ` +
                        `Você pode compartilhar comigo o relatório OBD2 (VoltiCar OBD2) do veículo? ` +
                        `Quero conferir os códigos de falha, health score e leituras atuais antes de visitar. Obrigado!`,
                      );
                      setMsgOpen(true);
                    }}
                    className="w-full border-2 border-emerald-500/60 text-emerald-700 bg-emerald-50/60 font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 hover:bg-emerald-50 transition-all"
                  >
                    <Activity className="w-4 h-4" /> Solicitar relatório OBD2
                  </button>


                  <a href={car.url} target="_blank" rel="noopener noreferrer"
                    onClick={() => { trackListingClick(car.id, "external"); trackAdsConversion("contact_lead"); }}
                    className="w-full border border-gray-200 text-gray-700 font-semibold py-3 rounded-xl text-sm flex items-center justify-center gap-2 hover:border-primary/40 hover:text-primary transition-all">
                    <ExternalLink className="w-4 h-4" /> Ver anúncio completo
                  </a>

                  <a href="https://volticar.com.br/login-register/" target="_blank" rel="noopener noreferrer"
                    className="w-full text-center text-xs text-gray-400 hover:text-primary transition-colors block pt-1">
                    Quer anunciar? Crie seu anúncio →
                  </a>
                </div>

                {/* Seller info */}
                {car.vendedor?.nome && (
                  <div className="border-t border-gray-100 mt-5 pt-4 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-primary font-bold text-sm">{car.vendedor.nome[0]}</span>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400">Anunciante</p>
                      <p className="text-sm font-semibold text-gray-900">{car.vendedor.nome}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Safety tip */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-xs text-amber-700 leading-relaxed">
                  <Shield className="w-3 h-3 inline mr-1" />
                  <strong>Dica de segurança:</strong> Nunca transfira dinheiro sem ver o veículo presencialmente. Prefira transações com documentação.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>


      {/* ── Message Drawer ───────────────────────────────────────────────── */}
      {msgOpen && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-0">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMsgOpen(false)} />
          <div className="relative bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-lg shadow-2xl flex flex-col max-h-[calc(85vh-5rem)] sm:max-h-[85vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                  {car.thumbnail
                    ? <img src={car.thumbnail} alt="" className="w-full h-full object-cover" />
                    : <Car className="w-6 h-6 text-gray-300 m-auto mt-2" />}
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-sm leading-tight">{car.marca} {car.modelo}</p>
                  <p className="text-xs text-gray-400">{car.vendedor?.nome ?? "Vendedor"}</p>
                </div>
              </div>
              <button onClick={() => setMsgOpen(false)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages area */}
            <div ref={msgAreaRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3 min-h-[120px]">
              {prevMsgs.length === 0 ? (
                <div className="text-center py-6">
                  <MessageCircle className="w-10 h-10 text-gray-200 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">Envie uma mensagem ao vendedor</p>
                  <p className="text-xs text-gray-300 mt-1">Você receberá uma resposta pelo site ou email</p>
                </div>
              ) : (
                prevMsgs.map(m => {
                  const report = m.obd_report_json as ObdReportPayload | null;
                  const reply = (m as ListingMessage & { reply?: string | null; replied_at?: string | null }).reply;
                  const repliedAt = (m as ListingMessage & { replied_at?: string | null }).replied_at;
                  return (
                    <div key={m.id} className="space-y-1.5">
                      <div className="flex justify-end">
                        <div className="max-w-[92%] space-y-2">
                          {report?.kind === "obd_full_report" && (
                            <ObdReportCard report={report} />
                          )}
                          {m.content && (
                            <div className="bg-primary text-primary-foreground rounded-2xl rounded-br-sm px-4 py-2.5">
                              <p className="text-sm">{m.content}</p>
                              <p className="text-[10px] opacity-60 mt-0.5 text-right">
                                {new Date(m.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                      {reply && (
                        <div className="flex justify-start">
                          <div className="max-w-[92%]">
                            <p className="text-[10px] text-gray-500 font-semibold pl-1 mb-1">{car.vendedor?.nome ?? "Vendedor"} respondeu</p>
                            <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-4 py-2.5 text-gray-900">
                              <p className="text-sm whitespace-pre-line">{reply}</p>
                              {repliedAt && (
                                <p className="text-[10px] text-gray-400 mt-0.5 text-right">
                                  {new Date(repliedAt).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              {msgSent && (
                <div className="flex items-center justify-center gap-1.5 text-green-600 text-xs">
                  <Check className="w-3.5 h-3.5" /> Mensagem enviada!
                </div>
              )}
            </div>

            {/* Input */}
            <div className="px-4 py-3 border-t border-gray-100 space-y-2">
              {user && (
                <button
                  type="button"
                  onClick={openSendReport}
                  disabled={sendingReport}
                  className="w-full flex items-center justify-center gap-2 text-xs font-bold py-2 rounded-xl border-2 border-emerald-500/60 text-emerald-700 bg-emerald-50/60 hover:bg-emerald-50 transition disabled:opacity-50"
                >
                  {sendingReport ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
                  {sendingReport ? "Enviando relatório…" : "Enviar relatório OBD2 do meu veículo"}
                </button>
              )}
              <div className="flex gap-2 items-end">
                <textarea
                  value={msgText}
                  onChange={e => setMsgText(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                  placeholder="Escreva sua mensagem..."
                  rows={2}
                  className="flex-1 resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:border-primary text-gray-900 placeholder:text-gray-400"
                />
                <button
                  onClick={() => sendMessage()}
                  disabled={!msgText.trim() || msgSending}
                  className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-40 hover:opacity-90 transition-opacity shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Picker de veículo para enviar relatório */}
      {vehiclePickerOpen && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-0">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setVehiclePickerOpen(false)} />
          <div className="relative bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-sm shadow-2xl p-5">
            <h3 className="text-base font-bold mb-3">Qual veículo enviar?</h3>
            <div className="space-y-2">
              {myVehicles.map((v) => (
                <button key={v.id} onClick={() => doSendReport(v.id)}
                  className="w-full text-left p-3 rounded-xl border border-gray-200 hover:border-emerald-400 hover:bg-emerald-50 transition">
                  <p className="font-bold text-sm">{v.nickname || `${v.brand_text ?? ""} ${v.model_text ?? ""}`.trim() || `Veículo #${v.id}`}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* ── Quick Auth Modal ─────────────────────────────────────────────── */}
      {quickRegOpen && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => { setQuickRegOpen(false); setRegError(""); setRegDone(false); }} />
          <div className="relative bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-sm shadow-2xl p-5">

            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Contatar vendedor</h2>
              <button
                onClick={() => { setQuickRegOpen(false); setRegError(""); setRegDone(false); }}
                className="p-2 rounded-xl hover:bg-gray-100 text-gray-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {regDone ? (
              <div className="text-center py-4">
                <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
                  <Check className="w-7 h-7 text-green-600" />
                </div>
                <p className="font-bold text-gray-900 mb-1">Conta criada!</p>
                <p className="text-sm text-gray-500 mb-4">
                  Verifique seu e-mail para ativar a conta e depois entre para enviar sua mensagem.
                </p>
                <button
                  onClick={() => { setRegDone(false); setRegTab("entrar"); setRegError(""); }}
                  className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl text-sm hover:opacity-90 transition-opacity"
                >
                  Já verifiquei — Entrar
                </button>
              </div>
            ) : (
              <>
                <div className="flex bg-gray-100 rounded-xl p-1 mb-4">
                  <button
                    onClick={() => { setRegTab("cadastrar"); setRegError(""); }}
                    className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${regTab === "cadastrar" ? "bg-white shadow text-gray-900" : "text-gray-500"}`}
                  >
                    Criar conta
                  </button>
                  <button
                    onClick={() => { setRegTab("entrar"); setRegError(""); }}
                    className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${regTab === "entrar" ? "bg-white shadow text-gray-900" : "text-gray-500"}`}
                  >
                    Entrar
                  </button>
                </div>

                <form onSubmit={handleQuickAuth} className="space-y-3">
                  {regTab === "cadastrar" && (
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Nome</label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text" value={regName} onChange={e => setRegName(e.target.value)}
                          placeholder="Seu nome" required
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">E-mail</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)}
                        placeholder="seu@email.com" required
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Senha</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="password" value={regPassword} onChange={e => setRegPassword(e.target.value)}
                        placeholder={regTab === "cadastrar" ? "Mínimo 6 caracteres" : "Sua senha"}
                        required minLength={regTab === "cadastrar" ? 6 : undefined}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  {regError && (
                    <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg border border-red-100">{regError}</p>
                  )}

                  <button
                    type="submit" disabled={regLoading}
                    className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {regLoading
                      ? <Loader2 className="w-4 h-4 animate-spin" />
                      : <MessageCircle className="w-4 h-4" />
                    }
                    {regTab === "cadastrar" ? "Criar conta" : "Entrar e contatar"}
                  </button>
                </form>

                <p className="text-center text-xs text-gray-400 mt-3">
                  Para sua garagem e perfil completo,{" "}
                  <button onClick={() => navigate("/garagem/entrar")} className="text-primary hover:underline font-semibold">
                    acesse a Garagem
                  </button>.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Lightbox fullscreen ── */}
      {lightboxOpen && images.length > 0 && (
        <div
          className="fixed inset-0 z-[10000] bg-black flex flex-col"
          onTouchStart={e => { lbTouchStartX.current = e.touches[0].clientX; }}
          onTouchEnd={e => {
            if (lbTouchStartX.current === null || images.length <= 1) return;
            const dx = e.changedTouches[0].clientX - lbTouchStartX.current;
            if (Math.abs(dx) > 40) {
              setImgIndex(i => dx < 0 ? (i + 1) % images.length : (i - 1 + images.length) % images.length);
            }
            lbTouchStartX.current = null;
          }}
        >
          {/* Top bar */}
          <div
            className="flex items-center justify-between px-4 py-3 shrink-0"
            style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)" }}
          >
            <span className="text-white/70 text-sm font-medium">
              {imgIndex + 1} / {images.length}
            </span>
            <button
              onClick={() => setLightboxOpen(false)}
              aria-label="Fechar"
              className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25 active:bg-white/35 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Image */}
          <div className="flex-1 flex items-center justify-center px-2 min-h-0">
            <img
              src={images[imgIndex]}
              alt={car?.nome ?? ""}
              className="max-w-full max-h-full object-contain select-none"
              draggable={false}
            />
          </div>

          {/* Nav arrows — only when >1 image */}
          {images.length > 1 && (
            <div className="flex items-center justify-between px-4 py-4 shrink-0">
              <button
                onClick={() => setImgIndex(i => (i - 1 + images.length) % images.length)}
                className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 active:bg-white/30 transition-colors"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              {/* Dot indicators */}
              <div className="flex gap-1.5 items-center">
                {images.slice(0, 12).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setImgIndex(i)}
                    className={`rounded-full transition-all ${i === imgIndex ? "w-5 h-2 bg-white" : "w-2 h-2 bg-white/40 hover:bg-white/60"}`}
                  />
                ))}
              </div>

              <button
                onClick={() => setImgIndex(i => (i + 1) % images.length)}
                className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 active:bg-white/30 transition-colors"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
