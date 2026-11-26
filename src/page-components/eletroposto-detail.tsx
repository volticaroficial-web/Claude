import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-fetch";
import { waLink, waMessages } from "@/lib/whatsapp";
import { useLocation, useRoute } from "wouter";
import { StationsMiniMap } from "@/components/stations-mini-map";
import { 
  getStationStats, 
  submitCheckin, 
  submitPriceUpdate 
} from "@/lib/charging-stations.functions";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

import { motion, AnimatePresence } from "framer-motion";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import {
  Zap, MapPin, Navigation, Clock, Phone, CheckCircle, AlertCircle,
  BatteryCharging, DollarSign, Share2, ChevronLeft, Shield,
  CreditCard, Car, ExternalLink, ThumbsUp, TriangleAlert,
  Radio, Building2, Wifi, Star, Users,
} from "lucide-react";


import { useAuth } from "@/hooks/use-auth";
import { useUserVehicles } from "@/hooks/use-garage";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ChargingStation {
  id: number;
  name: string;
  description: string | null;
  lat: number;
  lng: number;
  address: string;
  city: string;
  state: string;
  powerKw: number;
  connectorType: string;
  priceType: string;
  pricePerKwh: number | null;
  pricePerHour: number | null;
  status: string;
  hours: string | null;
  isVerified: boolean;
  isPublic: boolean;
  phone: string | null;
  whatsapp: string | null;
  network: string | null;
  localType: string | null;
  submittedByType: string;
  workshopId: number | null;
  createdAt?: string;
}

function connectorLabel(t: string) {
  const map: Record<string, string> = {
    tipo2: "Tipo 2", ccs: "CCS", chademo: "CHAdeMO", tesla: "Tesla",
    schuko: "Schuko", j1772: "J1772", gb_t: "GB/T",
  };
  return map[t] || t;
}

function connectorIcon(t: string) {
  const map: Record<string, string> = {
    tipo2: "⚡", ccs: "🔌", chademo: "⚡", tesla: "🔋",
    schuko: "🔌", j1772: "⚡", gb_t: "🔌",
  };
  return map[t] || "⚡";
}

function statusLabel(s: string) {
  const map: Record<string, string> = {
    available: "Disponível", occupied: "Ocupado",
    maintenance: "Em manutenção", offline: "Offline",
  };
  return map[s] || s;
}

function statusTheme(s: string) {
  if (s === "available") return {
    bg: "bg-emerald-500", text: "text-emerald-600", light: "bg-emerald-500/10",
    border: "border-emerald-500/20", gradient: "from-emerald-800/70",
    dot: "bg-emerald-400", pulse: "animate-pulse",
  };
  if (s === "occupied") return {
    bg: "bg-amber-500", text: "text-amber-600", light: "bg-amber-500/10",
    border: "border-amber-500/20", gradient: "from-amber-800/70",
    dot: "bg-amber-400", pulse: "",
  };
  if (s === "maintenance") return {
    bg: "bg-orange-500", text: "text-orange-600", light: "bg-orange-500/10",
    border: "border-orange-500/20", gradient: "from-orange-800/70",
    dot: "bg-orange-400", pulse: "",
  };
  return {
    bg: "bg-red-500", text: "text-red-600", light: "bg-red-500/10",
    border: "border-red-500/20", gradient: "from-red-800/70",
    dot: "bg-red-400", pulse: "",
  };
}

function priceLabel(t: string, perKwh?: number | null, perHour?: number | null) {
  if (t === "free") return { main: "Grátis", sub: "Sem cobrança" };
  if (t === "per_kwh" && perKwh) return { main: `R$ ${perKwh.toFixed(2)}/kWh`, sub: "Por energia consumida" };
  if (t === "per_hour" && perHour) return { main: `R$ ${perHour.toFixed(2)}/h`, sub: "Por tempo de ocupação" };
  if (t === "paid") return { main: "Pago", sub: "Consulte no local" };
  return { main: "Grátis", sub: "Sem cobrança" };
}

function localTypeLabel(t: string | null) {
  if (!t) return null;
  const map: Record<string, string> = {
    shopping: "Shopping", hotel: "Hotel", parking: "Estacionamento",
    dealer: "Concessionária", gas_station: "Posto de Gasolina",
    workplace: "Empresa", public: "Espaço Público", home: "Residencial",
  };
  return map[t] || t;
}



const REPORT_OPTIONS = [
  { id: "available", label: "Disponível", icon: <ThumbsUp className="w-4 h-4" />, color: "border-emerald-400 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" },
  { id: "occupied", label: "Ocupado", icon: <Car className="w-4 h-4" />, color: "border-amber-400 text-amber-600 bg-amber-50 dark:bg-amber-950/30" },
  { id: "maintenance", label: "Manutenção", icon: <TriangleAlert className="w-4 h-4" />, color: "border-orange-400 text-orange-600 bg-orange-50 dark:bg-orange-950/30" },
  { id: "offline", label: "Offline", icon: <Radio className="w-4 h-4" />, color: "border-red-400 text-red-600 bg-red-50 dark:bg-red-950/30" },
];

export default function EletropostoDetail() {
  const [, params] = useRoute("/eletroposto/:id");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { data: vehicles } = useUserVehicles();
  const queryClient = useQueryClient();
  
  const [station, setStation] = useState<ChargingStation | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportedStatus, setReportedStatus] = useState<string | null>(null);
  const [reportSent, setReportSent] = useState(false);

  const [checkinOpen, setCheckinOpen] = useState(false);
  const [submittingCheckin, setSubmittingCheckin] = useState(false);
  const [checkinType, setCheckinType] = useState<string | null>(null);
  const [powerObserved, setPowerObserved] = useState<string>("");
  const [checkinComment, setCheckinComment] = useState("");
  const [checkinRating, setCheckinRating] = useState(0);
  const [checkinHover, setCheckinHover] = useState(0);

  const stationId = params?.id ? parseInt(params.id) : null;

  const getStatsFn = useServerFn(getStationStats);
  const submitCheckinFn = useServerFn(submitCheckin);

  const { data: collabData, isLoading: loadingCollab } = useQuery({
    queryKey: ['station-stats', stationId],
    queryFn: () => getStatsFn({ data: { stationId: stationId! } }),
    enabled: !!stationId
  });


  useEffect(() => {
    if (!stationId) return;
    apiFetch(`${BASE}/api/charging-stations/${stationId}`)
      .then((r) => r.json())
      .then((data) => { setStation(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [stationId]);


  async function handleShare() {
    try {
      const { shareContent } = await import("@/lib/native/share");
      await shareContent({
        title: station?.name,
        text: station?.name ? `Confira ${station.name} na VoltiCar` : undefined,
        url: window.location.href,
      });
    } catch { /* user cancelled or fallback */ }
  }

  async function handleReport(statusId: string) {
    setReportedStatus(statusId);
    setReportSent(true);
    try {
      await apiFetch(`${BASE}/api/charging-stations/${stationId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: statusId }),
      });
    } catch {
      // silent — best effort
    }
  }

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen">
          <div className="h-[45vh] bg-muted animate-pulse" />
          <div className="px-4 py-6 space-y-4">
            <div className="h-7 bg-muted rounded-xl w-3/4 animate-pulse" />
            <div className="h-4 bg-muted rounded w-1/2 animate-pulse" />
            <div className="h-32 bg-muted rounded-2xl animate-pulse" />
          </div>
        </div>
      </Layout>
    );
  }

  if (!station) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center px-4">
          <div className="text-center">
            <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Eletroposto não encontrado</h2>
            <p className="text-muted-foreground mb-4">O ponto que você procura não existe ou foi removido.</p>
            <Button onClick={() => navigate("/mapa-recarga")}>
              <ChevronLeft className="w-4 h-4 mr-1" /> Voltar ao mapa
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  const theme = statusTheme(station.status);
  const price = priceLabel(station.priceType, station.pricePerKwh, station.pricePerHour);
  const userVehicle = vehicles?.[0];
  const rangeKm = userVehicle?.version?.rangeKm ?? null;

  return (
    <Layout>
      <div className="min-h-screen pb-24">

        {/* ── HERO MAP ────────────────────────────────── */}
        <div className="relative h-[45vh] min-h-[280px] max-h-[480px]">
          <StationsMiniMap
            stations={[{ id: station.id, lat: station.lat, lng: station.lng, name: station.name }]}
            center={[station.lat, station.lng]}
            zoom={15}
            className="h-full w-full"
          />


          {/* Cinematic gradient overlay */}
          <div className={`absolute inset-0 bg-gradient-to-t ${theme.gradient} via-transparent to-black/20 pointer-events-none`} style={{ zIndex: 2 }} />

          {/* Floating controls */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 pt-4 z-10" style={{ zIndex: 10 }}>
            <button
              onClick={() => navigate("/mapa-recarga")}
              className="flex items-center gap-1.5 bg-black/30 backdrop-blur-md text-white px-3 py-2 rounded-full text-sm font-medium transition-all hover:bg-black/50"
            >
              <ChevronLeft className="w-4 h-4" />
              Mapa
            </button>
            <button
              onClick={handleShare}
              className="bg-black/30 backdrop-blur-md text-white p-2.5 rounded-full hover:bg-black/50 transition-all"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>

          {/* Station name overlay at bottom of map */}
          <div className="absolute bottom-0 left-0 right-0 px-4 pb-5 z-10" style={{ zIndex: 10 }}>
            <div className="flex items-center gap-2 mb-1">
              <span className={`flex items-center gap-1.5 ${theme.light} ${theme.border} border rounded-full px-2.5 py-0.5`}>
                <span className={`w-1.5 h-1.5 rounded-full ${theme.dot} ${theme.pulse}`} />
                <span className={`text-xs font-semibold ${theme.text}`}>{statusLabel(station.status)}</span>
              </span>
              {station.isVerified && (
                <span className="flex items-center gap-1 bg-white/20 backdrop-blur-sm text-white text-xs font-medium px-2.5 py-0.5 rounded-full border border-white/30">
                  <CheckCircle className="w-3 h-3" /> Verificado
                </span>
              )}
            </div>
            <h1 className="text-white font-bold text-xl leading-tight drop-shadow-lg line-clamp-2">
              {station.name}
            </h1>
            <p className="text-white/80 text-sm mt-0.5 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              {station.address}, {station.city} — {station.state}
            </p>
          </div>
        </div>

        {/* ── CONTENT CARD ───────────────────────────── */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="relative bg-background rounded-t-3xl -mt-5 z-20"
          style={{ zIndex: 20 }}
        >
        <div className="max-w-2xl mx-auto px-4 pt-6">
          {/* Drag handle */}
          <div className="w-10 h-1 bg-border rounded-full mx-auto mb-5" />

          {/* ── CTAs ── */}
          <div className="flex gap-2 mb-6">
            <Button
              className="flex-1 h-12 gap-2 text-base font-semibold rounded-xl"
              onClick={() => {
                const url = `https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lng}`;
                window.open(url, "_blank");
              }}
            >
              <Navigation className="w-5 h-5" /> Traçar rota
            </Button>
            {station.whatsapp && (
              <Button
                variant="outline"
                className="h-12 w-12 p-0 rounded-xl border-emerald-400/50 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                onClick={() => { const h = waLink(station.whatsapp, waMessages.posto(station.name)); if (h) window.open(h, "_blank"); }}
                title="WhatsApp"
              >
                <Phone className="w-5 h-5" />
              </Button>
            )}
            <Button
              variant="outline"
              className="h-12 w-12 p-0 rounded-xl"
              onClick={() => {
                const url = `https://www.google.com/maps/search/?api=1&query=${station.lat},${station.lng}`;
                window.open(url, "_blank");
              }}
              title="Ver no Google Maps"
            >
              <ExternalLink className="w-4 h-4" />
            </Button>
          </div>

          {/* ── CONNECTOR CARD — destaque ── */}
          <div className={`${theme.light} ${theme.border} border rounded-2xl p-4 mb-4 flex items-center gap-4`}>
            <div className={`w-14 h-14 rounded-2xl ${theme.bg} flex items-center justify-center text-2xl shrink-0 shadow-lg`}>
              {connectorIcon(station.connectorType)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="font-bold text-lg">{station.powerKw} kW</span>
                <span className="text-muted-foreground">•</span>
                <span className="font-semibold">{connectorLabel(station.connectorType)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-sm font-medium ${theme.text}`}>{price.main}</span>
                <span className="text-xs text-muted-foreground">{price.sub}</span>
              </div>
            </div>
            {station.network && (
              <Badge variant="outline" className="shrink-0 text-xs">{station.network}</Badge>
            )}
          </div>

          {/* ── SPECS GRID ── */}
          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <div className="bg-muted/40 rounded-xl p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                <BatteryCharging className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="font-bold text-base leading-tight">{station.powerKw} kW</p>
                <p className="text-[11px] text-muted-foreground">Potência</p>
              </div>
            </div>
            <div className="bg-muted/40 rounded-xl p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-violet-500/10 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5 text-violet-500" />
              </div>
              <div>
                <p className="font-bold text-base leading-tight">{connectorLabel(station.connectorType)}</p>
                <p className="text-[11px] text-muted-foreground">Conector</p>
              </div>
            </div>
            <div className="bg-muted/40 rounded-xl p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-sky-500/10 flex items-center justify-center shrink-0">
                <Wifi className="w-5 h-5 text-sky-500" />
              </div>
              <div>
                <p className="font-bold text-base leading-tight">{station.isPublic ? "Público" : "Privado"}</p>
                <p className="text-[11px] text-muted-foreground">Acesso</p>
              </div>
            </div>
            <div className="bg-muted/40 rounded-xl p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                <DollarSign className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <p className="font-bold text-base leading-tight truncate max-w-[90px]">{price.main}</p>
                <p className="text-[11px] text-muted-foreground">Preço</p>
              </div>
            </div>
          </div>

          {/* Hours + type */}
          {(station.hours || station.localType) && (
            <div className="flex gap-2.5 mb-4">
              {station.hours && (
                <div className="flex-1 bg-muted/40 rounded-xl p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{station.hours}</p>
                    <p className="text-[11px] text-muted-foreground">Horário</p>
                  </div>
                </div>
              )}
              {station.localType && (
                <div className="flex-1 bg-muted/40 rounded-xl p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5 text-indigo-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{localTypeLabel(station.localType)}</p>
                    <p className="text-[11px] text-muted-foreground">Tipo de local</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Description */}
          {station.description && (
            <div className="bg-muted/30 rounded-xl p-4 mb-4">
              <p className="text-sm text-muted-foreground leading-relaxed">{station.description}</p>
            </div>
          )}

          {/* ── COMO ESTÁ AGORA? ── */}
          <div className="mb-4">
            <h3 className="text-sm font-bold mb-3 flex items-center gap-2">
              <Radio className="w-4 h-4 text-muted-foreground" />
              Como está agora?
              <span className="text-xs text-muted-foreground font-normal">Ajude outros usuários</span>
            </h3>
            <AnimatePresence mode="wait">
              {!reportSent ? (
                <motion.div
                  key="options"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="grid grid-cols-2 gap-2"
                >
                  {REPORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => handleReport(opt.id)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all active:scale-95 ${opt.color}`}
                    >
                      {opt.icon}
                      {opt.label}
                    </button>
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  key="thanks"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-muted/40 rounded-xl p-3.5 flex items-center gap-3"
                >
                  <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">Obrigado pelo feedback!</p>
                    <p className="text-xs text-muted-foreground">
                      Reportado como: <strong>{REPORT_OPTIONS.find(o => o.id === reportedStatus)?.label}</strong>
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── COLABORAÇÃO (Check-ins) ── */}
          <div className="mb-8 p-5 border border-border rounded-2xl bg-card">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" />
                Check-ins e Avaliações
              </h3>
              {collabData?.checkins && collabData.checkins.length > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-500/10 rounded-lg border border-amber-500/20">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                  <span className="text-[10px] font-bold text-amber-600">
                    {(collabData.checkins.reduce((acc: number, c: any) => acc + (c.rating || 5), 0) / collabData.checkins.length).toFixed(1)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between mb-5">
              <div className="flex flex-col">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Último status</p>
                {collabData?.checkins && collabData.checkins[0] ? (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`w-2 h-2 rounded-full animate-pulse ${
                      collabData.checkins[0].checkin_type === 'success' ? 'bg-emerald-500' :
                      collabData.checkins[0].checkin_type === 'occupied' ? 'bg-amber-500' : 'bg-red-500'
                    }`} />
                    <span className="text-xs font-bold text-foreground capitalize">
                      {collabData.checkins[0].checkin_type === 'success' ? 'Disponível' : 
                       collabData.checkins[0].checkin_type === 'occupied' ? 'Ocupado' :
                       collabData.checkins[0].checkin_type === 'failed' ? 'Com Defeito' : 'Restrito'}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground italic">Sem check-ins</span>
                )}
              </div>
              {user ? (
                <Dialog open={checkinOpen} onOpenChange={setCheckinOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline" className="h-8 text-xs font-bold gap-1.5">
                      Fazer Check-in
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px] rounded-3xl p-0 overflow-y-auto max-h-[90vh] border-none shadow-2xl">
                    <DialogHeader className="p-6 pb-0">
                      <DialogTitle className="text-xl font-bold flex items-center gap-2">
                        <Zap className="w-5 h-5 text-primary" />
                        Como foi sua recarga?
                      </DialogTitle>
                    </DialogHeader>
                    <div className="p-6 space-y-6">
                      {/* Estado do Carregador */}
                      <div className="space-y-3">
                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Estado do Carregador</label>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { id: 'success', label: 'Sucesso', icon: ThumbsUp, color: 'text-emerald-500 border-emerald-500/20 bg-emerald-500/5 hover:bg-emerald-500/10 active:bg-emerald-500/20' },
                            { id: 'occupied', label: 'Ocupado', icon: Car, color: 'text-amber-500 border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 active:bg-amber-500/20' },
                            { id: 'failed', label: 'Com Falha', icon: AlertCircle, color: 'text-red-500 border-red-500/20 bg-red-500/5 hover:bg-red-500/10 active:bg-red-500/20' },
                            { id: 'restricted', label: 'Restrito', icon: Shield, color: 'text-blue-500 border-blue-500/20 bg-blue-500/5 hover:bg-blue-500/10 active:bg-blue-500/20' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              onClick={() => setCheckinType(opt.id)}
                              className={`flex flex-col items-center justify-center p-3 rounded-2xl border-2 transition-all ${
                                checkinType === opt.id 
                                  ? `border-current ${opt.color.replace('bg-emerald-500/5', 'bg-emerald-500/15').replace('bg-amber-500/5', 'bg-amber-500/15').replace('bg-red-500/5', 'bg-red-500/15').replace('bg-blue-500/5', 'bg-blue-500/15')}` 
                                  : 'border-transparent bg-muted/30'
                              } ${opt.color.split(' ')[0]}`}
                            >
                              <opt.icon className="w-5 h-5 mb-1.5" />
                              <span className="text-xs font-bold">{opt.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Avaliação por Estrelas */}
                      <div className="space-y-3">
                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Avaliação</label>
                        <div className="flex justify-center gap-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              onMouseEnter={() => setCheckinHover(star)}
                              onMouseLeave={() => setCheckinHover(0)}
                              onClick={() => setCheckinRating(star)}
                              className="p-1 transition-transform active:scale-90"
                            >
                              <Star 
                                className={`w-8 h-8 transition-colors ${
                                  star <= (checkinHover || checkinRating) 
                                    ? "fill-amber-400 text-amber-400" 
                                    : "text-muted-foreground/20"
                                }`} 
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Potência (kW)</label>
                          <Input 
                            type="number" 
                            placeholder="Ex: 50" 
                            value={powerObserved}
                            onChange={(e) => setPowerObserved(e.target.value)}
                            className="rounded-xl"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Preço (R$/kWh)</label>
                          <Input 
                            type="number" 
                            placeholder="Ex: 2.10" 
                            className="rounded-xl"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Comentário</label>
                        <Textarea 
                          placeholder="Conte detalhes sobre sua experiência..." 
                          value={checkinComment}
                          onChange={(e) => setCheckinComment(e.target.value)}
                          className="rounded-xl min-h-[80px]"
                        />
                      </div>

                      <div className="pb-8 sticky bottom-0 bg-background pt-2 mt-auto">
                        <Button 
                          className="w-full h-12 rounded-xl font-bold text-base shadow-lg shadow-primary/20 bg-primary hover:opacity-90 text-primary-foreground"
                          disabled={submittingCheckin || !checkinType || !checkinRating}
                          onClick={async () => {
                            setSubmittingCheckin(true);
                            try {
                              await submitCheckinFn({ 
                                data: { 
                                  stationId: stationId!, 
                                  type: checkinType as any,
                                  powerKw: powerObserved ? parseFloat(powerObserved) : undefined,
                                  rating: checkinRating,
                                  comment: checkinComment.trim() || undefined
                                } 
                              });
                              await queryClient.invalidateQueries({ queryKey: ['station-stats', stationId] });
                              setCheckinOpen(false);
                              // Reset local state
                              setCheckinType(null);
                              setCheckinRating(0);
                              setPowerObserved("");
                              setCheckinComment("");
                            } catch (e) {
                              console.error(e);
                            } finally {
                              setSubmittingCheckin(false);
                            }
                          }}
                        >
                          {submittingCheckin ? "Enviando..." : "Publicar Check-in"}
                        </Button>
                      </div>
                      
                      <p className="text-[10px] text-muted-foreground text-center">
                        Sua colaboração ajuda a manter a comunidade VoltiCar atualizada.
                      </p>
                    </div>
                  </DialogContent>
                </Dialog>
              ) : (
                <Button size="sm" variant="ghost" className="h-8 text-[11px] underline" onClick={() => navigate('/login')}>
                  Entre para avaliar
                </Button>
              )}
            </div>

            {loadingCollab ? (
              <div className="space-y-3">
                <div className="h-12 bg-muted/30 rounded-xl animate-pulse" />
                <div className="h-12 bg-muted/30 rounded-xl animate-pulse" />
              </div>
            ) : collabData?.checkins && collabData.checkins.length > 0 ? (
              <div className="space-y-4">
                {collabData.checkins.map((checkin: any) => (
                  <div key={checkin.id} className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0 overflow-hidden">
                      {checkin.profiles?.avatar_url ? (
                        <img src={checkin.profiles.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Users className="w-4 h-4 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate">
                          {checkin.profiles?.full_name || 'Usuário VoltiCar'}
                        </span>
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {formatDistanceToNow(new Date(checkin.created_at), { addSuffix: true, locale: ptBR })}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge variant="outline" className={`text-[9px] px-1.5 py-0 h-4 border-none ${
                          checkin.checkin_type === 'success' ? 'bg-emerald-500/10 text-emerald-600' :
                          checkin.checkin_type === 'occupied' ? 'bg-amber-500/10 text-amber-600' :
                          checkin.checkin_type === 'failed' ? 'bg-red-500/10 text-red-600' :
                          'bg-blue-500/10 text-blue-600'
                        }`}>
                          {checkin.checkin_type === 'success' ? 'Carregou com sucesso' :
                           checkin.checkin_type === 'occupied' ? 'Estava ocupado' :
                           checkin.checkin_type === 'failed' ? 'Falhou / Com defeito' :
                           'Acesso restrito'}
                        </Badge>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star 
                              key={s} 
                              className={`w-2.5 h-2.5 ${s <= (checkin.rating || 5) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/20"}`} 
                            />
                          ))}
                        </div>
                        {checkin.power_observed_kw && (
                          <span className="text-[10px] text-muted-foreground font-medium">
                            • {checkin.power_observed_kw}kW
                          </span>
                        )}
                      </div>
                      {checkin.comment && (
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                          {checkin.comment}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 border-2 border-dashed border-muted rounded-2xl">
                <Users className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-xs text-muted-foreground font-medium">Ainda não há check-ins neste local.</p>
                <p className="text-[10px] text-muted-foreground">Seja o primeiro a colaborar com a comunidade!</p>
              </div>
            )}
          </div>


          {user && userVehicle && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="bg-blue-500/5 border border-blue-500/15 rounded-2xl p-4 mb-4"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                  <Car className="w-5 h-5 text-blue-500" />
                </div>
                <div>
                  <p className="text-sm font-bold">
                    {userVehicle.vehicle.nickname || `${userVehicle.brand?.name} ${userVehicle.model?.name}`}
                  </p>
                  {rangeKm && <p className="text-xs text-muted-foreground">{rangeKm} km de autonomia</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-blue-600 bg-blue-500/10 rounded-lg px-3 py-2">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Compatível com conector {connectorLabel(station.connectorType)}</span>
              </div>
            </motion.div>
          )}

          {/* ── PAGAMENTO ── */}
          <div className="border border-border rounded-2xl p-4 mb-4">
            <h3 className="text-sm font-bold mb-3 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-muted-foreground" />
              Formas de pagamento
            </h3>
            <div className="flex flex-wrap gap-2">
              {station.priceType === "free" ? (
                <span className="flex items-center gap-1.5 bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 rounded-lg px-3 py-1.5 text-xs font-semibold">
                  🆓 Gratuito — sem pagamento necessário
                </span>
              ) : (
                <>
                  <Badge variant="outline" className="text-xs">💳 Cartão de crédito</Badge>
                  <Badge variant="outline" className="text-xs">💳 Cartão de débito</Badge>
                  <Badge variant="outline" className="text-xs">📱 PIX</Badge>
                  <Badge variant="outline" className="text-xs">📱 App da rede</Badge>
                </>
              )}
            </div>
          </div>

          {/* ── CONTATO ── */}
          {station.phone && (
            <div className="border border-border rounded-2xl p-4 mb-4">
              <h3 className="text-sm font-bold mb-3 flex items-center gap-2">
                <Phone className="w-4 h-4 text-muted-foreground" />
                Contato
              </h3>
              <div className="flex gap-2">
                <a
                  href={`tel:${station.phone}`}
                  className="flex items-center gap-2 bg-muted/40 rounded-xl px-4 py-2.5 text-sm font-medium flex-1 justify-center"
                >
                  <Phone className="w-4 h-4" /> {station.phone}
                </a>
                {station.whatsapp && (
                  <button
                    onClick={() => { const h = waLink(station.whatsapp, waMessages.posto(station.name)); if (h) window.open(h, "_blank"); }}
                    className="flex items-center gap-2 bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 rounded-xl px-4 py-2.5 text-sm font-semibold"
                  >
                    💬 WhatsApp
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ── VERIFICAÇÃO ── */}
          <div className="border border-border rounded-2xl p-4 mb-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${station.isVerified ? "bg-emerald-500/10" : "bg-muted"}`}>
                {station.isVerified
                  ? <Shield className="w-5 h-5 text-emerald-500" />
                  : <AlertCircle className="w-5 h-5 text-muted-foreground" />
                }
              </div>
              <div>
                <p className="text-sm font-bold">
                  {station.isVerified ? "Verificado pela VoltiCar" : "Não verificado"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {station.isVerified
                    ? "Este eletroposto foi confirmado pela nossa equipe"
                    : `Cadastrado por ${station.submittedByType === "user" ? "usuário da comunidade" : "oficina parceira"}`
                  }
                </p>
              </div>
            </div>
          </div>

          {/* ── REPORTAR ── */}
          <div className="text-center pt-2 pb-6">
            <p className="text-xs text-muted-foreground mb-2">Informação incorreta ou eletroposto com problema?</p>
            <button
              className="text-xs text-destructive/70 underline underline-offset-2"
              onClick={() => navigate("/mapa-recarga")}
            >
              Reportar problema
            </button>
          </div>
        </div>
        </motion.div>
      </div>
    </Layout>
  );
}
