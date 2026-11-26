import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import {
  Zap, MapPin, ChevronRight, ArrowLeft, CheckCircle, BatteryCharging,
  Clock, Phone, DollarSign, LogIn, Building2, Car, Wifi, Coffee,
  ParkingSquare, Accessibility, Utensils, ShieldCheck, ChevronLeft,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ─── Constants ──────────────────────────────────────────────────────────────
const LOCAL_TYPES = [
  { value: "shopping", label: "Shopping", icon: "🏬" },
  { value: "hotel", label: "Hotel", icon: "🏨" },
  { value: "highway", label: "Rodovia", icon: "🛣️" },
  { value: "gas_station", label: "Posto", icon: "⛽" },
  { value: "company", label: "Empresa", icon: "🏢" },
  { value: "condo", label: "Condomínio", icon: "🏠" },
  { value: "school", label: "Faculdade", icon: "🎓" },
  { value: "airport", label: "Aeroporto", icon: "✈️" },
  { value: "supermarket", label: "Mercado", icon: "🛒" },
  { value: "parking", label: "Estacionamento", icon: "🅿️" },
  { value: "restaurant", label: "Restaurante", icon: "🍽️" },
  { value: "other", label: "Outro", icon: "📍" },
];

const NETWORKS = [
  { value: "shell_recharge", label: "Shell Recharge" },
  { value: "byd", label: "BYD Eletroposto" },
  { value: "weg", label: "WEG" },
  { value: "blink", label: "Blink" },
  { value: "tesla", label: "Tesla Supercharger" },
  { value: "clevercharge", label: "Clevercharge" },
  { value: "everon", label: "Everon" },
  { value: "zletric", label: "Zletric" },
  { value: "be_charge", label: "Be Charge" },
  { value: "sem_rede", label: "Sem rede / Particular" },
  { value: "outro", label: "Outro" },
];

const CONNECTORS = [
  { value: "tipo2", label: "Tipo 2", sub: "Mennekes — mais comum no Brasil", icon: "⚡" },
  { value: "ccs", label: "CCS", sub: "Combo — carregamento rápido DC", icon: "🔋" },
  { value: "chademo", label: "CHAdeMO", sub: "Nissan, Mitsubishi", icon: "⚡" },
  { value: "tesla", label: "Tesla", sub: "Supercharger", icon: "🚗" },
  { value: "schuko", label: "Schuko", sub: "Tomada padrão europeia", icon: "🔌" },
  { value: "j1772", label: "J1772", sub: "Tipo 1 — importados EUA", icon: "🔌" },
];

const POWER_OPTIONS = [
  { value: 3.7, label: "3,7 kW", sub: "Residencial lento" },
  { value: 7.4, label: "7,4 kW", sub: "Wallbox residencial" },
  { value: 11, label: "11 kW", sub: "Wallbox trifásico" },
  { value: 22, label: "22 kW", sub: "Wallbox comercial" },
  { value: 50, label: "50 kW", sub: "Rápido" },
  { value: 150, label: "150 kW", sub: "Ultra-rápido" },
];

const PRICE_TYPES = [
  { value: "free", label: "Gratuito", sub: "Sem custo para o usuário" },
  { value: "per_kwh", label: "Por kWh", sub: "Cobrança pelo consumo" },
  { value: "per_hour", label: "Por hora", sub: "Cobrança por tempo de uso" },
  { value: "paid", label: "Pago", sub: "Valor fixo ou outro modelo" },
];

const AMENITIES = [
  { value: "wifi", label: "Wi-Fi", icon: <Wifi className="w-3.5 h-3.5" /> },
  { value: "restroom", label: "Banheiro", icon: <Building2 className="w-3.5 h-3.5" /> },
  { value: "restaurant", label: "Restaurante", icon: <Utensils className="w-3.5 h-3.5" /> },
  { value: "coffee", label: "Café", icon: <Coffee className="w-3.5 h-3.5" /> },
  { value: "parking", label: "Estacionamento", icon: <ParkingSquare className="w-3.5 h-3.5" /> },
  { value: "accessible", label: "Acessível", icon: <Accessibility className="w-3.5 h-3.5" /> },
];

const STATES = [
  "AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT",
  "PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO",
];

// ─── CEP lookup ──────────────────────────────────────────────────────────────
async function fetchCep(cep: string) {
  const clean = cep.replace(/\D/g, "");
  if (clean.length !== 8) return null;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
    const d = await r.json();
    if (d.erro) return null;
    return { address: d.logradouro, bairro: d.bairro, city: d.localidade, state: d.uf };
  } catch { return null; }
}

// ─── Step indicator ──────────────────────────────────────────────────────────
const STEPS = ["Tipo", "Localização", "Carregador", "Confirmar"];

function StepBar({ step }: { step: number }) {
  return (
    <div className="mb-8">
      <div className="flex items-center gap-0">
        {STEPS.map((label, i) => (
          <div key={label} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                step > i + 1 ? "bg-primary text-primary-foreground" :
                step === i + 1 ? "bg-primary text-primary-foreground ring-4 ring-primary/20" :
                "bg-muted text-muted-foreground"
              }`}>
                {step > i + 1 ? <CheckCircle className="w-4 h-4" /> : i + 1}
              </div>
              <span className={`text-[10px] whitespace-nowrap font-medium ${step >= i + 1 ? "text-primary" : "text-muted-foreground"}`}>
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mx-2 mb-5 rounded-full transition-all ${step > i + 1 ? "bg-primary" : "bg-muted"}`} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────
export default function AdicionarEletroposto() {
  const [, navigate] = useLocation();
  const { user, loading: authLoading } = useAuth();
  const [step, setStep] = useState(1);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate(`/entrar?returnTo=${encodeURIComponent("/adicionar-eletroposto")}`);
    }
  }, [authLoading, user]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Form state
  const [localType, setLocalType] = useState("");
  const [network, setNetwork] = useState("");
  const [name, setName] = useState("");
  const [cep, setCep] = useState("");
  const [address, setAddress] = useState("");
  const [bairro, setBairro] = useState("");
  const [complement, setComplement] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [connectorType, setConnectorType] = useState("");
  const [powerKw, setPowerKw] = useState<number | null>(null);
  const [isPublic, setIsPublic] = useState(true);
  const [hours, setHours] = useState("");
  const [priceType, setPriceType] = useState("");
  const [pricePerKwh, setPricePerKwh] = useState("");
  const [pricePerHour, setPricePerHour] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [description, setDescription] = useState("");
  const [amenities, setAmenities] = useState<string[]>([]);
  const [cepLoading, setCepLoading] = useState(false);

  // CEP auto-fill
  useEffect(() => {
    const clean = cep.replace(/\D/g, "");
    if (clean.length !== 8) return;
    setCepLoading(true);
    fetchCep(clean).then((d) => {
      if (d) {
        if (d.address) setAddress(d.address);
        if (d.bairro) setBairro(d.bairro);
        setCity(d.city);
        setState(d.state);
        toast.success("Endereço preenchido via CEP!");
      } else {
        toast.error("CEP não encontrado");
      }
      setCepLoading(false);
    });
  }, [cep]);

  function toggleAmenity(v: string) {
    setAmenities((a) => a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
  }

  function clearError(k: string) {
    setErrors((e) => { const n = { ...e }; delete n[k]; return n; });
  }

  function validateStep1() {
    const e: Record<string, string> = {};
    if (!localType) e.localType = "Selecione o tipo de local";
    if (!name.trim()) e.name = "Nome do local é obrigatório";
    setErrors(e);
    return !Object.keys(e).length;
  }

  function validateStep2() {
    const e: Record<string, string> = {};
    if (!address.trim()) e.address = "Endereço é obrigatório";
    if (!city.trim()) e.city = "Cidade é obrigatória";
    if (!state.trim()) e.state = "Estado é obrigatório";
    setErrors(e);
    return !Object.keys(e).length;
  }

  function validateStep3() {
    const e: Record<string, string> = {};
    if (!connectorType) e.connectorType = "Selecione o tipo de conector";
    if (!powerKw) e.powerKw = "Selecione a potência";
    if (!priceType) e.priceType = "Selecione o modelo de preço";
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function handleSubmit() {
    setLoading(true);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      // Compose description with amenities + user description
      const amenityLabels = amenities.map((a) => AMENITIES.find((x) => x.value === a)?.label).filter(Boolean).join(", ");
      const fullDescription = [
        description.trim(),
        amenityLabels ? `Comodidades: ${amenityLabels}` : "",
        bairro ? `Bairro: ${bairro}` : "",
      ].filter(Boolean).join(" | ") || null;

      const { data: au } = await supabase.auth.getUser();
      const submittedBy = au.user?.id ?? null;

      import("@/lib/permission-nudge").then(m => m.nudgePushPermission("register-station")).catch(() => {});

      // Se o usuário não informou coordenada, tenta geocodificar pelo endereço.
      let finalLat: number | null = lat ? parseFloat(lat) : null;
      let finalLng: number | null = lng ? parseFloat(lng) : null;
      if (finalLat === null || finalLng === null || Number.isNaN(finalLat) || Number.isNaN(finalLng)) {
        try {
          const key = import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY as string | undefined;
          if (key) {
            const q = encodeURIComponent(`${address.trim()}, ${city.trim()} - ${state.trim()}, Brasil`);
            const r = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${q}&key=${key}`);
            const d = await r.json();
            const loc = d?.results?.[0]?.geometry?.location;
            if (loc && typeof loc.lat === "number" && typeof loc.lng === "number") {
              finalLat = loc.lat; finalLng = loc.lng;
            }
          }
        } catch { /* segue sem coordenada — admin ajusta depois */ }
      }

      const { error } = await supabase.from("charging_stations").insert({
        name: name.trim(),
        description: fullDescription,
        address: `${address.trim()}${complement ? `, ${complement.trim()}` : ""}`,
        city: city.trim(),
        state: state.trim(),
        lat: finalLat,
        lng: finalLng,
        power_kw: powerKw as number,
        connector_type: connectorType,
        price_type: priceType,
        price_per_kwh: pricePerKwh ? parseFloat(pricePerKwh) : null,
        price_per_hour: pricePerHour ? parseFloat(pricePerHour) : null,
        hours: hours || null,
        phone: phone || null,
        whatsapp: whatsapp || null,
        is_public: isPublic,
        local_type: localType || null,
        network: network || null,
        submitted_by: submittedBy,
        submitted_by_type: "user",
      });
      if (error) {
        toast.error(error.message || "Erro ao cadastrar");
      } else {
        // Notifica admin + envia confirmação por e-mail ao usuário (best-effort)
        try {
          const details = {
            Cidade: `${city.trim()}/${state.trim()}`,
            Conector: connectorType,
            Potência: `${powerKw} kW`,
            Rede: network || "",
            Telefone: phone || "",
            "Usuário": user?.email || "",
          };
          const [{ notifyAdminEvent }, { sendEntityCreatedEmail }] = await Promise.all([
            import("@/lib/admin-notify.functions"),
            import("@/lib/notify.functions"),
          ]);
          await Promise.allSettled([
            notifyAdminEvent({ data: { kind: "station_created", title: name.trim(), details } }),
            sendEntityCreatedEmail({ data: { kind: "station", title: name.trim(), details } }),
          ]);
        } catch (e) { console.warn("station notify failed", e); }
        toast.success("Eletroposto recebido! Enviamos um e-mail com os detalhes. Ele passará por revisão do admin antes de aparecer no mapa público.");
        import("@/lib/support-nudge").then((m) => m.maybeShowSupportNudge("station_added")).catch(() => {});
        navigate("/mapa-recarga");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro de conexão");
    } finally {
      setLoading(false);
    }
  }

  // Auth guard — enquanto useEffect redireciona, mostra loader.
  if (!user) {
    return (
      <Layout>
        <div className="min-h-[calc(100dvh-64px)] bg-background flex flex-col items-center justify-center px-4">
          <div className="w-12 h-12 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-[calc(100dvh-64px)] bg-background">
        <div className="max-w-2xl mx-auto px-4 py-6 md:py-10 pb-24 md:pb-12">
          {/* Back */}
          <button
            onClick={() => step === 1 ? navigate("/mapa-recarga") : setStep(step - 1)}
            className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm mb-6"
          >
            <ChevronLeft className="w-4 h-4" />
            {step === 1 ? "Voltar ao mapa" : "Voltar"}
          </button>

          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-foreground leading-tight">Cadastrar Eletroposto</h1>
                <p className="text-sm text-muted-foreground">Ajude a comunidade elétrica brasileira a crescer</p>
              </div>
            </div>
          </div>

          <StepBar step={step} />

          {/* ── Step 1: Tipo + Rede + Nome ── */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <Label className="text-sm font-semibold mb-3 block">Tipo de local *</Label>
                {errors.localType && <p className="text-red-500 text-xs mb-2">{errors.localType}</p>}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {LOCAL_TYPES.map((t) => (
                    <button
                      key={t.value}
                      onClick={() => { setLocalType(t.value); clearError("localType"); }}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center transition-all ${
                        localType === t.value
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-muted/50"
                      }`}
                    >
                      <span className="text-2xl leading-none">{t.icon}</span>
                      <span className="text-[11px] font-medium leading-tight">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-sm font-semibold mb-2 block">Nome do local *</Label>
                <Input
                  placeholder="Ex: Shopping Iguatemi — Estacionamento G2"
                  value={name}
                  onChange={(e) => { setName(e.target.value); clearError("name"); }}
                  className={`h-11 ${errors.name ? "border-red-500" : ""}`}
                />
                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
              </div>

              <div>
                <Label className="text-sm font-semibold mb-2 block">Rede / Operadora</Label>
                <select
                  value={network}
                  onChange={(e) => setNetwork(e.target.value)}
                  className="w-full h-11 rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">Selecionar rede (opcional)</option>
                  {NETWORKS.map((n) => <option key={n.value} value={n.value}>{n.label}</option>)}
                </select>
              </div>

              <Button className="w-full h-12 text-base font-semibold" onClick={() => validateStep1() && setStep(2)}>
                Continuar <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          )}

          {/* ── Step 2: Localização ── */}
          {step === 2 && (
            <div className="space-y-5">
              {/* CEP */}
              <div>
                <Label className="text-sm font-semibold mb-2 block">CEP</Label>
                <div className="relative">
                  <Input
                    placeholder="00000-000"
                    value={cep}
                    onChange={(e) => setCep(e.target.value.replace(/\D/g, "").replace(/(\d{5})(\d)/, "$1-$2").slice(0, 9))}
                    className="h-11 pr-10"
                    maxLength={9}
                  />
                  {cepLoading && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Digite o CEP para preencher o endereço automaticamente</p>
              </div>

              <div>
                <Label className="text-sm font-semibold mb-2 block">Endereço *</Label>
                <Input
                  placeholder="Rua, Avenida, etc."
                  value={address}
                  onChange={(e) => { setAddress(e.target.value); clearError("address"); }}
                  className={`h-11 ${errors.address ? "border-red-500" : ""}`}
                />
                {errors.address && <p className="text-red-500 text-xs mt-1">{errors.address}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Número / Comp.</Label>
                  <Input placeholder="Ex: 1500, Piso 2" value={complement} onChange={(e) => setComplement(e.target.value)} className="h-11" />
                </div>
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Bairro</Label>
                  <Input placeholder="Bairro" value={bairro} onChange={(e) => setBairro(e.target.value)} className="h-11" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Cidade *</Label>
                  <Input
                    placeholder="São Paulo"
                    value={city}
                    onChange={(e) => { setCity(e.target.value); clearError("city"); }}
                    className={`h-11 ${errors.city ? "border-red-500" : ""}`}
                  />
                  {errors.city && <p className="text-red-500 text-xs mt-1">{errors.city}</p>}
                </div>
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Estado *</Label>
                  <select
                    value={state}
                    onChange={(e) => { setState(e.target.value); clearError("state"); }}
                    className={`w-full h-11 rounded-lg border bg-background px-3 text-sm ${errors.state ? "border-red-500" : "border-input"}`}
                  >
                    <option value="">UF</option>
                    {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  {errors.state && <p className="text-red-500 text-xs mt-1">{errors.state}</p>}
                </div>
              </div>

              {/* GPS */}
              <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-blue-500" /> Coordenadas GPS <span className="text-xs font-normal text-muted-foreground">(opcional)</span>
                  </h3>
                  <button
                    onClick={() => {
                      navigator.geolocation?.getCurrentPosition(
                        (pos) => { setLat(String(pos.coords.latitude)); setLng(String(pos.coords.longitude)); clearError("lat"); toast.success("Localização capturada!"); },
                        () => toast.error("Não foi possível obter localização")
                      );
                    }}
                    className="text-xs text-blue-500 font-medium underline"
                  >
                    Usar minha localização
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Se preferir, deixe em branco — vamos geocodificar automaticamente pelo endereço. Você também pode usar sua localização ou colar coordenadas do Google Maps.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs mb-1 block">Latitude</Label>
                    <Input placeholder="-23.5505" value={lat} onChange={(e) => { setLat(e.target.value); clearError("lat"); }} className={`h-9 text-sm font-mono ${errors.lat ? "border-red-500" : ""}`} />
                  </div>
                  <div>
                    <Label className="text-xs mb-1 block">Longitude</Label>
                    <Input placeholder="-46.6333" value={lng} onChange={(e) => { setLng(e.target.value); clearError("lat"); }} className="h-9 text-sm font-mono" />
                  </div>
                </div>
                {errors.lat && <p className="text-red-500 text-xs">{errors.lat}</p>}
                {lat && lng && (
                  <a
                    href={`https://www.google.com/maps?q=${lat},${lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-primary underline"
                  >
                    Verificar no Google Maps ↗
                  </a>
                )}
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 h-12" onClick={() => setStep(1)}>Voltar</Button>
                <Button className="flex-1 h-12 font-semibold" onClick={() => validateStep2() && setStep(3)}>
                  Continuar <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* ── Step 3: Carregador + Preço + Contato ── */}
          {step === 3 && (
            <div className="space-y-6">
              {/* Connector type */}
              <div>
                <Label className="text-sm font-semibold mb-3 block">Tipo de conector *</Label>
                {errors.connectorType && <p className="text-red-500 text-xs mb-2">{errors.connectorType}</p>}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CONNECTORS.map((c) => (
                    <button
                      key={c.value}
                      onClick={() => { setConnectorType(c.value); clearError("connectorType"); }}
                      className={`flex items-start gap-2 p-3 rounded-xl border text-left transition-all ${
                        connectorType === c.value
                          ? "border-primary bg-primary/5"
                          : "border-border bg-card hover:border-primary/40 hover:bg-muted/50"
                      }`}
                    >
                      <BatteryCharging className={`w-4 h-4 mt-0.5 shrink-0 ${connectorType === c.value ? "text-primary" : "text-muted-foreground"}`} />
                      <div>
                        <p className={`text-sm font-semibold leading-tight ${connectorType === c.value ? "text-primary" : "text-foreground"}`}>{c.label}</p>
                        <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">{c.sub}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Power */}
              <div>
                <Label className="text-sm font-semibold mb-3 block">Potência *</Label>
                {errors.powerKw && <p className="text-red-500 text-xs mb-2">{errors.powerKw}</p>}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {POWER_OPTIONS.map((p) => (
                    <button
                      key={p.value}
                      onClick={() => { setPowerKw(p.value); clearError("powerKw"); }}
                      className={`flex flex-col items-start p-3 rounded-xl border transition-all ${
                        powerKw === p.value
                          ? "border-primary bg-primary/5"
                          : "border-border bg-card hover:border-primary/40 hover:bg-muted/50"
                      }`}
                    >
                      <span className={`text-base font-bold ${powerKw === p.value ? "text-primary" : "text-foreground"}`}>{p.label}</span>
                      <span className="text-[11px] text-muted-foreground mt-0.5">{p.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Access + Hours */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Acesso</Label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setIsPublic(true)}
                      className={`flex-1 h-10 rounded-lg border text-sm font-medium transition-all ${isPublic ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:border-primary/30"}`}
                    >
                      Público
                    </button>
                    <button
                      onClick={() => setIsPublic(false)}
                      className={`flex-1 h-10 rounded-lg border text-sm font-medium transition-all ${!isPublic ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:border-primary/30"}`}
                    >
                      Privado
                    </button>
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Horário</Label>
                  <Input placeholder="24h ou 08:00 – 22:00" value={hours} onChange={(e) => setHours(e.target.value)} className="h-10" />
                </div>
              </div>

              {/* Price */}
              <div>
                <Label className="text-sm font-semibold mb-3 block">Modelo de preço *</Label>
                {errors.priceType && <p className="text-red-500 text-xs mb-2">{errors.priceType}</p>}
                <div className="grid grid-cols-2 gap-2">
                  {PRICE_TYPES.map((p) => (
                    <button
                      key={p.value}
                      onClick={() => { setPriceType(p.value); clearError("priceType"); }}
                      className={`flex items-start gap-2 p-3 rounded-xl border text-left transition-all ${
                        priceType === p.value
                          ? "border-primary bg-primary/5"
                          : "border-border bg-card hover:border-primary/40 hover:bg-muted/50"
                      }`}
                    >
                      <DollarSign className={`w-4 h-4 mt-0.5 shrink-0 ${priceType === p.value ? "text-primary" : "text-muted-foreground"}`} />
                      <div>
                        <p className={`text-sm font-semibold leading-tight ${priceType === p.value ? "text-primary" : "text-foreground"}`}>{p.label}</p>
                        <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">{p.sub}</p>
                      </div>
                    </button>
                  ))}
                </div>

                {priceType === "per_kwh" && (
                  <div className="mt-3">
                    <Label className="text-xs mb-1 block">Valor por kWh (R$)</Label>
                    <Input placeholder="Ex: 1.25" value={pricePerKwh} onChange={(e) => setPricePerKwh(e.target.value)} type="number" step="0.01" className="h-10" />
                  </div>
                )}
                {priceType === "per_hour" && (
                  <div className="mt-3">
                    <Label className="text-xs mb-1 block">Valor por hora (R$)</Label>
                    <Input placeholder="Ex: 5.00" value={pricePerHour} onChange={(e) => setPricePerHour(e.target.value)} type="number" step="0.01" className="h-10" />
                  </div>
                )}
              </div>

              {/* Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-semibold mb-2 block flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5" /> Telefone
                  </Label>
                  <Input placeholder="(11) 99999-9999" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11" />
                </div>
                <div>
                  <Label className="text-sm font-semibold mb-2 block flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-green-500" /> WhatsApp
                  </Label>
                  <Input placeholder="5511999999999" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="h-11" />
                </div>
              </div>

              {/* Amenities */}
              <div>
                <Label className="text-sm font-semibold mb-3 block">Comodidades no local</Label>
                <div className="flex flex-wrap gap-2">
                  {AMENITIES.map((a) => (
                    <button
                      key={a.value}
                      onClick={() => toggleAmenity(a.value)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${
                        amenities.includes(a.value)
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:border-primary/30"
                      }`}
                    >
                      {a.icon} {a.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div>
                <Label className="text-sm font-semibold mb-2 block">Descrição adicional</Label>
                <textarea
                  placeholder="Ex: Carregador no estacionamento coberto, nível P2, ao lado do elevador..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 h-12" onClick={() => setStep(2)}>Voltar</Button>
                <Button className="flex-1 h-12 font-semibold" onClick={() => validateStep3() && setStep(4)}>
                  Revisar <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* ── Step 4: Confirm ── */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="bg-muted/50 rounded-2xl p-5 space-y-4">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-primary" /> Revisão do cadastro
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Local</p>
                    <p className="font-semibold">{name}</p>
                    <p className="text-muted-foreground text-xs">
                      {LOCAL_TYPES.find((t) => t.value === localType)?.icon} {LOCAL_TYPES.find((t) => t.value === localType)?.label}
                      {network && ` · ${NETWORKS.find((n) => n.value === network)?.label}`}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Endereço</p>
                    <p className="font-medium text-sm">{address}{complement ? `, ${complement}` : ""}</p>
                    <p className="text-muted-foreground text-xs">{bairro && `${bairro}, `}{city} – {state}</p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Carregador</p>
                    <p className="font-semibold">{powerKw} kW · {CONNECTORS.find((c) => c.value === connectorType)?.label}</p>
                    <p className="text-muted-foreground text-xs">{isPublic ? "Acesso público" : "Acesso privado"}{hours ? ` · ${hours}` : ""}</p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Preço</p>
                    <p className="font-semibold">{PRICE_TYPES.find((p) => p.value === priceType)?.label}</p>
                    {pricePerKwh && <p className="text-muted-foreground text-xs">R$ {pricePerKwh}/kWh</p>}
                    {pricePerHour && <p className="text-muted-foreground text-xs">R$ {pricePerHour}/hora</p>}
                  </div>
                </div>

                {amenities.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-2">Comodidades</p>
                    <div className="flex flex-wrap gap-1.5">
                      {amenities.map((a) => {
                        const am = AMENITIES.find((x) => x.value === a);
                        return am ? (
                          <span key={a} className="flex items-center gap-1 px-2.5 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium">
                            {am.icon} {am.label}
                          </span>
                        ) : null;
                      })}
                    </div>
                  </div>
                )}

                {(phone || whatsapp) && (
                  <div className="flex items-center gap-4 text-sm">
                    {phone && <span className="flex items-center gap-1.5 text-muted-foreground"><Phone className="w-3.5 h-3.5" />{phone}</span>}
                    {whatsapp && <span className="flex items-center gap-1.5 text-muted-foreground"><Phone className="w-3.5 h-3.5 text-green-500" />{whatsapp}</span>}
                  </div>
                )}
              </div>

              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
                <p className="text-sm text-amber-700 dark:text-amber-400">
                  <strong>Aviso importante:</strong> O eletroposto <strong>não aparece imediatamente</strong> no mapa público. Ele passa por <strong>revisão do admin VoltiCar</strong> — você receberá um e-mail assim que for aprovado e publicado.
                </p>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 h-12" onClick={() => setStep(3)}>Voltar</Button>
                <Button
                  className="flex-1 h-12 font-semibold"
                  onClick={handleSubmit}
                  disabled={loading}
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Cadastrando...
                    </span>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 mr-1.5" /> Confirmar cadastro
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
