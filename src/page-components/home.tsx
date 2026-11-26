import { useState, useEffect, useMemo, Suspense, lazy } from "react";
import { Link, useLocation } from "wouter";
import {
  Zap, Wrench, Star, BatteryCharging, MapPin, Tag, ShoppingBag, Car, Search,
  Bell, Sun, ArrowRight, MoreHorizontal, Flame, CheckCircle, Lightbulb,
  Snowflake, Gauge, ShieldCheck, ChevronRight, FileSearch, Scale, FileText, Clock,
  Calculator, Newspaper, Users, MessageCircle, ArrowUpRight, ChevronDown,
} from "lucide-react";
import { useListFeaturedWorkshops, useGetMarketplaceStats } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Layout } from "@/components/layout";
import { getVehiclePhoto } from "@/lib/vehicle-photos";
import { ApoiarBanner } from "@/components/apoiar-banner";
import { DonationThanksCard } from "@/components/donation-thanks-card";
import { HubTopbar } from "@/components/hub/hub-topbar";
import { HubMobileHeader } from "@/components/hub/hub-mobile-header";
import { HubMobileMap } from "@/components/hub/hub-mobile-map";

// Componentes abaixo da dobra na home são carregados sob demanda para reduzir
// o JS crítico da primeira pintura (CommandCenter puxa leaflet via mini-mapa).
const CommandCenter = lazy(() => import("@/components/command-center").then(m => ({ default: m.CommandCenter })));
const HomeObdPromo = lazy(() => import("@/components/home-obd-promo").then(m => ({ default: m.HomeObdPromo })));

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia!";
  if (h < 18) return "Boa tarde!";
  return "Boa noite!";
}

/* ─────────────── PRIMITIVAS DE SEÇÃO (Design System VoltiCar) ─────────────── */
function VcSection({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`container mx-auto px-4 lg:px-8 mt-10 lg:mt-14 ${className}`}>
      {children}
    </section>
  );
}

function CollapsibleSection({
  eyebrow,
  title,
  meta,
  action,
  defaultOpen = false,
  children,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  meta?: React.ReactNode;
  action?: { label: string; href: string };
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <VcSection>
      <div className="vc-panel overflow-hidden">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="w-full grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-4 text-left"
        >
          <span className="min-w-0 block">
            {eyebrow && <span className="vc-eyebrow block mb-1">{eyebrow}</span>}
            <span className="vc-display text-[19px] lg:text-[23px] block break-words">{title}</span>
          </span>
          <span className="shrink-0 flex items-center gap-2">
            {meta && <span className="hidden sm:inline text-xs text-muted-foreground font-medium">{meta}</span>}
            <span className="vc-icon-tile rounded-full">
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
            </span>
          </span>
        </button>
        {open && (
          <div className="px-5 pb-5">
            {children}
            {action && (
              <Link
                href={action.href}
                className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary hover:gap-1.5 transition-all"
              >
                {action.label} <ArrowUpRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        )}
      </div>
    </VcSection>
  );
}

function SectionHead({
  eyebrow,
  title,
  action,
  meta,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  action?: { label: string; href: string; external?: boolean };
  meta?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4 mb-4 lg:mb-6">
      <div className="min-w-0">
        {eyebrow && <p className="vc-eyebrow mb-1.5">{eyebrow}</p>}
        <h2 className="vc-display text-[22px] lg:text-[27px] break-words">{title}</h2>
      </div>
      {action ? (
        <Link
          href={action.href}
          className="shrink-0 text-sm font-bold text-primary inline-flex items-center gap-1 hover:gap-1.5 transition-all"
        >
          {action.label} <ArrowUpRight className="h-4 w-4" />
        </Link>
      ) : meta ? (
        <span className="shrink-0 text-xs text-muted-foreground font-medium">{meta}</span>
      ) : null}
    </div>
  );
}

/* ─────────────── HERO (compacto) ─────────────── */
function Hero({ stats, chargingStats, city }: {
  stats?: { totalWorkshops: number; totalReviews: number } | null;
  chargingStats?: { totalStations: number } | null;
  city?: string | null;
}) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#05080f] via-[#0a1320] to-[#071a13] text-white">
      {/* Apple-style ambient glows */}
      <div className="absolute -top-32 -right-24 h-72 w-72 rounded-full bg-primary/20 blur-[100px] pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-emerald-500/10 blur-[100px] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.04),transparent_60%)] pointer-events-none" />

      <div className="container mx-auto px-4 py-6 md:py-9 relative">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-2xl bg-white/5 backdrop-blur-xl border border-white/10 flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
              <Zap className="h-5 w-5 text-primary" fill="currentColor" />
            </div>
            <div className="min-w-0">
              <h1 className="fluid-3xl font-semibold tracking-tight leading-none">
                VoltiCar
                <span className="sr-only"> — Hub de Mobilidade Elétrica no Brasil: carros elétricos, híbridos, oficinas e eletropostos</span>
              </h1>
              <p className="text-[11px] md:text-xs text-white/55 flex items-center gap-1.5 mt-1.5 font-medium">
                <Sun className="h-3 w-3 text-yellow-300" /> {greeting()}
                {city && <><span className="text-white/20">·</span><MapPin className="h-3 w-3" /> {city}</>}
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-xs text-white/75 bg-white/5 backdrop-blur-xl border border-white/10 rounded-full px-3 py-1.5">
            <span className="flex items-center gap-1 px-2"><Wrench className="h-3.5 w-3.5 text-primary" /> {stats?.totalWorkshops ?? 0}</span>
            <span className="h-3 w-px bg-white/15" />
            <span className="flex items-center gap-1 px-2"><BatteryCharging className="h-3.5 w-3.5 text-sky-400" /> {chargingStats?.totalStations ?? 0}</span>
            <span className="h-3 w-px bg-white/15" />
            <span className="flex items-center gap-1 px-2"><Star className="h-3.5 w-3.5 text-yellow-400" /> {stats?.totalReviews ?? 0}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────── QUICK GRID ─────────────── */
const QUICK_ITEMS = [
  { href: "/garagem", label: "Garagem", Icon: BatteryCharging, color: "bg-sky-500/10 text-sky-500" },
  { href: "/mapa-recarga", label: "Recarga", Icon: Zap, color: "bg-emerald-500/15 text-primary" },
  { href: "/classificados", label: "Classificados", Icon: Tag, color: "bg-amber-500/15 text-amber-500" },
  { href: "/oficinas", label: "Oficinas", Icon: Wrench, color: "bg-rose-500/15 text-rose-500" },
  { href: "/loja", label: "Loja", Icon: ShoppingBag, color: "bg-violet-500/15 text-violet-500" },
  { href: "/meu-painel", label: "Mais", Icon: MoreHorizontal, color: "bg-muted text-muted-foreground" },
];

function QuickGrid() {
  return (
    <section className="container mx-auto px-4 mt-4 relative z-10">
      <div className="grid grid-cols-3 md:grid-cols-6 gap-2.5 md:gap-3">
        {QUICK_ITEMS.map(({ href, label, Icon, color }) => (
          <Link key={label} href={href}>
            <div className="group rounded-2xl bg-card/80 backdrop-blur-xl border border-border/70 p-3.5 flex flex-col items-center justify-center gap-2 hover:border-primary/40 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.15)] transition-all duration-200 cursor-pointer">
              <div className={`h-11 w-11 rounded-2xl flex items-center justify-center ${color} group-hover:scale-105 transition-transform`}>
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-xs font-semibold text-foreground tracking-tight">{label}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ─────────────── FEATURED VEHICLES (carrossel) ─────────────── */
type Veiculo = {
  id: string | number;
  nome?: string;
  titulo?: string;
  marca?: string;
  modelo?: string;
  ano?: string | number;
  preco?: number | string;
  cidade?: string;
  estado?: string;
  lat?: number | null;
  lng?: number | null;
  imagem?: string;
  thumbnail?: string;
  galeria?: string[];
  slug?: string;
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function FeaturedVehicles({ city, state, coords }: { city?: string | null; state?: string | null; coords?: { lat: number; lng: number } | null }) {
  const [items, setItems] = useState<Veiculo[]>([]);
  const [scope, setScope] = useState<"proximity" | "city" | "state" | "all">("all");
  useEffect(() => {
    const tryFetch = (qs: URLSearchParams) =>
      fetch(`${BASE}/api/classificados?${qs}`).then((r) => (r.ok ? r.json() : null));

    const sortByCoords = (list: Veiculo[]) => {
      if (!coords) return list;
      return [...list].sort((a, b) => {
        const da = Number.isFinite(Number(a.lat)) ? haversineKm(coords.lat, coords.lng, Number(a.lat), Number(a.lng)) : Infinity;
        const db = Number.isFinite(Number(b.lat)) ? haversineKm(coords.lat, coords.lng, Number(b.lat), Number(b.lng)) : Infinity;
        return da - db;
      });
    };

    (async () => {
      // 1) prioridade: cidade do usuário (dados quase nunca trazem lat/lng, mas trazem cidade)
      if (city) {
        const p = new URLSearchParams({ per_page: "100" });
        p.set("cidade", city);
        const d = await tryFetch(p);
        const list: Veiculo[] = d?.results || [];
        if (list.length) return (setScope("city"), setItems(sortByCoords(list).slice(0, 12)));
      }
      // 2) estado
      if (state) {
        const p = new URLSearchParams({ per_page: "100" });
        p.set("estado", state);
        const d = await tryFetch(p);
        const list: Veiculo[] = d?.results || [];
        if (list.length) return (setScope("state"), setItems(sortByCoords(list).slice(0, 12)));
      }
      // 3) fallback: lote geral
      const p = new URLSearchParams({ per_page: "24" });
      const d = await tryFetch(p);
      const list: Veiculo[] = d?.results || [];
      setScope("all");
      setItems(sortByCoords(list).slice(0, 12));
    })().catch(() => {});
  }, [city, state, coords?.lat, coords?.lng]);

  if (items.length === 0) return null;

  const fmtPreco = (v: Veiculo["preco"]) => {
    const n = typeof v === "string" ? Number(v.replace(/\D/g, "")) : Number(v || 0);
    if (!n) return "Sob consulta";
    return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <VcSection>
      <SectionHead
        eyebrow="Classificados"
        title={
          scope === "city" && city ? <>Próximos a você <span className="text-muted-foreground font-normal text-base">· {city}</span></>
            : scope === "state" && state ? <>Veículos em destaque <span className="text-muted-foreground font-normal text-base">· {state}</span></>
            : <>Veículos em destaque</>
        }
        action={{ label: "Ver todos", href: "/classificados" }}
      />
      <div className="-mx-4 px-4 lg:mx-0 lg:px-0 overflow-x-auto lg:overflow-visible scrollbar-hide snap-x snap-mandatory">

        <div className="flex gap-3 pb-2 lg:grid lg:grid-cols-4 xl:grid-cols-5 lg:gap-5 lg:pb-0">
          {items.slice(0, 12).map((v) => {
            const title = v.nome || v.titulo || `${v.marca || ""} ${v.modelo || ""}`.trim() || "Veículo elétrico";
            const href = `/classificados/${v.slug || v.id}`;
            const img = v.thumbnail || v.imagem || (v.galeria && v.galeria[0]) || getVehiclePhoto(v.marca, v.modelo);
            return (
              <Link key={v.id} href={href} className="block shrink-0 snap-start w-[44%] sm:w-[30%] md:w-[24%] lg:w-auto">
                <div className="vc-panel vc-lift overflow-hidden cursor-pointer h-full flex flex-col">
                  <div className="aspect-[4/3] bg-surface relative overflow-hidden flex items-center justify-center">
                    {img ? (
                      <img src={img} alt={title} className="w-full h-full object-contain p-2" loading="lazy" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground"><Car className="h-10 w-10" /></div>
                    )}
                    {v.ano && (
                      <span className="absolute top-2.5 left-2.5 vc-chip bg-background/85 backdrop-blur-md">{v.ano}</span>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <h3 className="font-semibold text-sm leading-snug line-clamp-2 min-h-[2.5rem] break-words">{title}</h3>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1.5 truncate">
                      <MapPin className="h-3 w-3 shrink-0" /> {v.cidade || "—"}{v.estado ? `, ${v.estado}` : ""}
                    </p>
                    <p className="vc-metric text-lg text-foreground mt-3">{fmtPreco(v.preco)}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </VcSection>
  );
}

/* ─────────────── STATS ─────────────── */
function StatsRow({ stats, chargingStats }: {
  stats?: { totalWorkshops: number; totalReviews: number; citiesCount: number } | null;
  chargingStats?: { totalStations: number } | null;
}) {
  const items = [
    { Icon: Wrench, color: "bg-emerald-500/15 text-primary", value: stats?.totalWorkshops ?? 0, label: "Oficinas" },
    { Icon: Star, color: "bg-amber-500/15 text-amber-500", value: stats?.totalReviews ?? 0, label: "Avaliações" },
    { Icon: Zap, color: "bg-sky-500/15 text-sky-500", value: chargingStats?.totalStations ?? 0, label: "Eletropostos" },
    { Icon: MapPin, color: "bg-violet-500/15 text-violet-500", value: stats?.citiesCount ?? 0, label: "Cidades" },
  ];
  return (
    <VcSection>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 lg:gap-5">
        {items.map(({ Icon, value, label }) => (
          <div key={label} className="vc-panel vc-lift p-5 lg:p-6">
            <div className="flex items-center justify-between">
              <p className="vc-eyebrow">{label}</p>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="vc-metric text-3xl lg:text-4xl mt-3">{value.toLocaleString("pt-BR")}</div>
          </div>
        ))}
      </div>
    </VcSection>
  );
}

/* ─────────────── PLATE LOOKUP ─────────────── */
function PlateLookup() {
  const [, navigate] = useLocation();
  const [plate, setPlate] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = plate.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (p) navigate(`/classificados?placa=${p}`);
  };

  return (
    <section className="container mx-auto px-4 mt-6">
      <div className="relative group">
        {/* Spotlight ambient glow */}
        <div className="absolute -inset-1 bg-gradient-to-r from-primary/40 via-emerald-400/30 to-sky-400/30 rounded-3xl blur-xl opacity-30 group-focus-within:opacity-60 transition duration-700" />
        <div className="relative rounded-3xl bg-card/90 backdrop-blur-2xl border border-border/70 p-5 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.12)]">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-primary/10 text-primary flex items-center justify-center border border-primary/20">
              <FileSearch className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-semibold tracking-tight">Consultar Placa</h3>
              <p className="text-sm text-muted-foreground">Identifique qualquer veículo</p>
            </div>
          </div>

          <form onSubmit={submit} className="flex gap-2">
            <Input
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              placeholder="A B C - 1 2 3 4"
              maxLength={8}
              className="h-14 text-center text-lg font-bold tracking-[0.4em] bg-muted/50 border border-border/50 rounded-2xl focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary/40"
            />
            <Button type="submit" aria-label="Consultar placa" className="h-14 w-14 p-0 rounded-2xl bg-foreground text-background hover:opacity-90 shadow-lg">
              <ArrowRight className="h-5 w-5" />
            </Button>
          </form>

          <div className="flex flex-wrap gap-2 mt-4">
            {[
              { Icon: Scale, label: "Débitos e Multas" },
              { Icon: FileText, label: "Licenciamento e IPVA" },
              { Icon: Clock, label: "Histórico" },
            ].map(({ Icon, label }) => (
              <span key={label} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/60 border border-border/60 text-xs font-medium">
                <Icon className="h-3.5 w-3.5 text-muted-foreground" /> {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────── EV TIPS ─────────────── */
const TIPS = [
  { Icon: Zap, color: "text-yellow-500", title: "Carregue à noite", text: "Tarifas são menores entre 21h e 6h — programe a carga e economize na conta." },
  { Icon: Snowflake, color: "text-sky-500", title: "Pré-condicione a bateria", text: "Em dias frios, pré-aquecer enquanto plugado preserva autonomia e velocidade de recarga." },
  { Icon: Gauge, color: "text-emerald-500", title: "Modo eco no trânsito", text: "Regen máximo + Eco aumenta em até 18% a autonomia urbana." },
  { Icon: ShieldCheck, color: "text-violet-500", title: "Mantenha entre 20–80%", text: "Para uso diário, evite carga 100% — preserva a saúde da bateria a longo prazo." },
  { Icon: Lightbulb, color: "text-amber-500", title: "Pneus calibrados", text: "Pressão correta pode dar até 7% de autonomia extra." },
];

function EvTips() {
  return (
    <CollapsibleSection eyebrow="Conhecimento" title="Dicas para EV" meta={`${TIPS.length} dicas`}>
      <div className="flex gap-4 overflow-x-auto lg:overflow-visible pb-2 snap-x snap-mandatory -mx-4 px-4 lg:mx-0 lg:px-0 lg:grid lg:grid-cols-3 lg:gap-5 scrollbar-none">
        {TIPS.map(({ Icon, color, title, text }) => (
          <div key={title} className="snap-start shrink-0 w-[85%] md:w-[360px] lg:w-auto vc-panel vc-lift p-5 lg:p-6">
            <div className="flex items-start gap-4">
              <span className="vc-icon-tile shrink-0"><Icon className={`h-5 w-5 ${color}`} /></span>
              <div className="min-w-0">
                <h3 className="vc-display text-base mb-1.5 break-words">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed break-words">{text}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </CollapsibleSection>
  );
}

/* ─────────────── PRICING ─────────────── */
type PricingTab = "veiculo" | "oficina";

function Pricing() {
  const [tab, setTab] = useState<PricingTab>("veiculo");

  const veiculoPlans = [
    {
      name: "Básico", price: "39,90", priceSuffix: "/ plano",
      sub: "Ideal para um veículo único",
      features: ["1 veículo incluso", "Duração: 1 ano", "30 dias em destaque", "Selo prioritário"],
      cta: "/classificados/novo?plan=basico", highlight: false,
    },
    {
      name: "Intermediário", price: "99,90", priceSuffix: "/ plano",
      sub: "Apenas R$ 19,98/veículo",
      features: ["5 veículos inclusos", "1 ano por anúncio", "30 dias em destaque por veículo", "Perfeito para revendedores"],
      cta: "/classificados/novo?plan=intermediario", highlight: true, badge: "MAIS ESCOLHIDO",
    },
    {
      name: "Revenda Pro", price: "189,90", priceSuffix: "/ plano",
      sub: "Apenas R$ 18,99/veículo",
      features: ["10 veículos inclusos", "Todos sempre em destaque", "Logo + página da loja", "Suporte prioritário"],
      cta: "/classificados/novo?plan=revenda", highlight: false,
    },
  ];

  const oficinaPlans = [
    {
      name: "Anúncio Único — Oficina / Serviço", price: "39,00", priceSuffix: "/ único",
      sub: "Destaque seus Serviços (mecânico, elétrico, instalador, etc.)",
      features: [
        "Vale para oficina ou prestador de serviço",
        "Perfil completo",
        "Receba leads direto",
        "Aparece nas buscas locais",
        "Pagamento único, sem mensalidade",
      ],
      cta: "/cadastrar-oficina?tipo=oficina&plan=unico", highlight: true, badge: "PLANO ÚNICO",
    },
  ];

  const plans = tab === "veiculo" ? veiculoPlans : oficinaPlans;

  return (
    <VcSection>
      <div className="mb-5">
        <p className="vc-eyebrow mb-1.5">Planos</p>
        <h2 className="vc-display text-[22px] lg:text-[27px]">Anuncie na VoltiCar</h2>
        <p className="text-sm text-muted-foreground mt-1.5">Alcance milhares de compradores e proprietários de EV</p>
      </div>

      <div className="inline-flex p-1 rounded-full bg-surface border border-border mb-6">
        <button
          onClick={() => setTab("veiculo")}
          className={`px-5 py-2 rounded-full text-sm font-semibold flex items-center gap-2 transition ${tab === "veiculo" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          <Car className="h-4 w-4" /> Veículo
        </button>
        <button
          onClick={() => setTab("oficina")}
          className={`px-5 py-2 rounded-full text-sm font-semibold flex items-center gap-2 transition ${tab === "oficina" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          <Wrench className="h-4 w-4" /> Oficina
        </button>
      </div>

      <div className={`grid grid-cols-1 gap-5 ${tab === "oficina" ? "md:grid-cols-1 max-w-xl mx-auto" : "md:grid-cols-3"}`}>
        {plans.map((p) => (
          <div
            key={p.name}
            className={`relative p-6 lg:p-7 ${p.highlight ? "vc-panel-ink" : "vc-panel vc-lift"}`}
          >
            {p.badge && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary text-primary-foreground text-[11px] font-extrabold tracking-wide">
                <Flame className="h-3.5 w-3.5" /> {p.badge}
              </div>
            )}
            <h3 className="vc-display text-lg mb-3 break-words">{p.name}</h3>
            <div className="flex items-baseline gap-1 mb-1">
              {p.price !== "Sob consulta" && <span className="text-sm font-bold">R$</span>}
              <span className="vc-metric text-4xl">{p.price}</span>
              <span className={`text-sm ${p.highlight ? "text-white/70" : "text-muted-foreground"}`}>{p.priceSuffix}</span>
            </div>
            <p className={`text-sm mb-5 mt-1.5 ${p.highlight ? "text-white/60" : "text-muted-foreground"}`}>{p.sub}</p>
            <ul className="space-y-2.5 mb-6">
              {p.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <CheckCircle className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                  <span className="break-words">{f}</span>
                </li>
              ))}
            </ul>
            <a
              href={tab === "veiculo" ? "https://volticar.com.br/login-register/" : p.cta}
              target={tab === "veiculo" ? "_blank" : undefined}
              rel={tab === "veiculo" ? "noopener noreferrer" : undefined}
              className="block"
            >
              <span className="vc-btn w-full">Anunciar agora <ArrowRight className="h-4 w-4" /></span>
            </a>
          </div>
        ))}
      </div>

      {/* Two side CTAs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5 mt-5">
        <Link href="/cadastrar-oficina?tipo=oficina&plan=unico">
          <div className="vc-panel vc-lift p-6 flex items-center gap-4 cursor-pointer h-full">
            <span className="vc-icon-tile shrink-0"><Wrench className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h4 className="vc-display text-base break-words">Tem uma oficina ou serviço?</h4>
              <p className="text-sm text-muted-foreground mt-1 break-words">Oficina / Serviço — R$ 39,00 (pagamento único)</p>
            </div>
          </div>
        </Link>
        <a href="https://volticar.com.br/login-register/" target="_blank" rel="noopener noreferrer">
          <div className="vc-panel vc-lift p-6 flex items-center gap-4 cursor-pointer h-full">
            <span className="vc-icon-tile shrink-0"><Car className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h4 className="vc-display text-base break-words">Venda seu EV</h4>
              <p className="text-sm text-muted-foreground mt-1">Planos a partir de R$ 39,90</p>
            </div>
          </div>
        </a>

      </div>
    </VcSection>
  );
}

/* ─────────────── RECARGA BANNER ─────────────── */
function RecargaBanner({ total }: { total: number }) {
  const label = total > 0
    ? `${total.toLocaleString("pt-BR")} eletropostos em todo o Brasil`
    : "Encontre o eletroposto mais próximo de você";
  return (
    <VcSection>
      <Link href="/mapa-recarga">
        <div className="vc-panel-ink vc-lift p-6 lg:p-7 flex items-center gap-5 cursor-pointer">
          <div className="h-14 w-14 rounded-2xl bg-primary/20 text-primary flex items-center justify-center shrink-0">
            <Zap className="h-7 w-7" fill="currentColor" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="vc-eyebrow text-white/45">Rede nacional</p>
            <h3 className="vc-display text-xl mt-1">Mapa de Recarga</h3>
            <p className="text-sm text-white/60 mt-1 break-words">{label}</p>
          </div>
          <ChevronRight className="h-6 w-6 shrink-0 text-white/50" />
        </div>
      </Link>
    </VcSection>
  );
}

/* ─────────────── CALCULADORA DE ECONOMIA ─────────────── */
function EconomyCalculator() {
  const [km, setKm] = useState(1500);
  const [consElet, setConsElet] = useState(6);   // km/kWh
  const [precoKwh, setPrecoKwh] = useState(0.95);
  const [consComb, setConsComb] = useState(10);  // km/L
  const [precoComb, setPrecoComb] = useState(6.2);

  const { ev, gas, save, year } = useMemo(() => {
    const ev = (km / consElet) * precoKwh;
    const gas = (km / consComb) * precoComb;
    const save = Math.max(0, gas - ev);
    return { ev, gas, save, year: save * 12 };
  }, [km, consElet, precoKwh, consComb, precoComb]);

  const fmt = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <section className="container mx-auto px-4 mt-10">
      <div className="rounded-2xl bg-card border border-border p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-11 w-11 rounded-2xl bg-emerald-500/15 text-primary flex items-center justify-center">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold">Calculadora de economia</h3>
            <p className="text-xs text-muted-foreground">Veja quanto você economiza trocando para um EV</p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
          <Field label="KM por mês" value={km} onChange={setKm} suffix="km" />
          <Field label="EV (km/kWh)" value={consElet} onChange={setConsElet} step={0.1} />
          <Field label="R$/kWh" value={precoKwh} onChange={setPrecoKwh} step={0.05} />
          <Field label="Combustão (km/L)" value={consComb} onChange={setConsComb} step={0.1} />
          <Field label="R$/Litro" value={precoComb} onChange={setPrecoComb} step={0.05} />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Stat label="Custo EV/mês" value={fmt(ev)} color="text-primary" />
          <Stat label="Custo combustão" value={fmt(gas)} color="text-rose-500" />
          <Stat label="Economia anual" value={fmt(year)} color="text-emerald-500" highlight />
        </div>
        <p className="text-xs text-muted-foreground mt-3">Você economiza <strong className="text-primary">{fmt(save)}</strong> por mês.</p>
      </div>
    </section>
  );
}

function Field({ label, value, onChange, step = 1, suffix }: { label: string; value: number; onChange: (n: number) => void; step?: number; suffix?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="mt-1 relative">
        <input
          type="number"
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          className="w-full h-10 rounded-lg border border-border bg-muted/40 px-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>}
      </div>
    </label>
  );
}

function Stat({ label, value, color, highlight }: { label: string; value: string; color?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl p-3 border ${highlight ? "bg-emerald-500/10 border-emerald-500/30" : "bg-muted/40 border-border"}`}>
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-bold">{label}</div>
      <div className={`text-lg font-extrabold ${color || ""}`}>{value}</div>
    </div>
  );
}

/* ─────────────── FEED DE NOTÍCIAS ─────────────── */
const NEWS = [
  { tag: "Lançamento", title: "BYD Seal 2025 chega ao Brasil com mais autonomia", date: "há 2 dias", color: "bg-emerald-500/15 text-primary" },
  { tag: "Indústria", title: "GWM inaugura fábrica em Iracemápolis e prepara EVs nacionais", date: "há 4 dias", color: "bg-sky-500/15 text-sky-500" },
  { tag: "Recarga", title: "Brasil ultrapassa marca de 15 mil eletropostos públicos", date: "há 1 semana", color: "bg-amber-500/15 text-amber-500" },
  { tag: "Tecnologia", title: "Baterias de estado sólido prometem 1000 km de autonomia", date: "há 2 semanas", color: "bg-violet-500/15 text-violet-500" },
];

function NewsFeed() {
  return (
    <CollapsibleSection
      eyebrow="Editorial"
      title="Notícias & Lançamentos"
      meta={`${NEWS.length} matérias`}
      action={{ label: "Ver todas", href: "/noticias" }}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:gap-5">
        {NEWS.map((n) => (
          <div key={n.title} className="vc-panel vc-lift p-5 flex items-start gap-4">
            <div className="vc-chip-accent shrink-0">{n.tag}</div>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold leading-snug break-words">{n.title}</h3>
              <p className="text-xs text-muted-foreground mt-1.5">{n.date}</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
          </div>
        ))}
      </div>
    </CollapsibleSection>
  );
}

/* ─────────────── COMUNIDADE ─────────────── */
function Community() {
  const items = [
    { Icon: MessageCircle, title: "Fórum VoltiCar", desc: "Cadastre seu veículo para participar", href: "/garagem", color: "bg-emerald-500/15 text-primary" },
    { Icon: Users, title: "Grupos por modelo", desc: "Conecte com donos do mesmo EV", href: "/garagem", color: "bg-sky-500/15 text-sky-500" },
    { Icon: Star, title: "Reviews da galera", desc: "Opiniões reais de quem dirige", href: "/garagem", color: "bg-amber-500/15 text-amber-500" },
  ];
  return (
    <CollapsibleSection eyebrow="Social" title="Comunidade" meta="+2.400 membros ativos">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 lg:gap-5">
        {items.map(({ Icon, title, desc, href, color }) => (
          <Link key={title} href={href} className="block h-full">
            <div className="vc-panel vc-lift p-5 lg:p-6 cursor-pointer h-full">
              <div className={`h-11 w-11 rounded-xl flex items-center justify-center mb-3 ${color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="vc-display text-base break-words">{title}</h3>
              <p className="text-sm text-muted-foreground mt-1 break-words">{desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </CollapsibleSection>
  );
}

/* ─────────────── FEATURED WORKSHOP ─────────────── */
function FeaturedSimple({ city, state }: { city?: string | null; state?: string | null }) {
  const { data: featured = [] } = useListFeaturedWorkshops({ limit: 24 });
  const { list, scope } = (() => {
    const all = featured as any[];
    if (city) {
      const c = city.toLowerCase();
      const local = all.filter((w) => (w.city || "").toLowerCase().includes(c));
      if (local.length) return { list: local.slice(0, 3), scope: "city" as const };
    }
    if (state) {
      const s = state.toLowerCase();
      const local = all.filter((w) => (w.state || "").toLowerCase() === s);
      if (local.length) return { list: local.slice(0, 3), scope: "state" as const };
    }
    return { list: all.slice(0, 3), scope: "all" as const };
  })();
  if (list.length === 0) return null;
  return (
    <VcSection>
      <SectionHead
        eyebrow="Serviços"
        title={
          scope === "city" && city ? <>Oficinas perto de você <span className="text-muted-foreground font-normal text-base">· {city}</span></>
            : scope === "state" && state ? <>Oficinas em destaque <span className="text-muted-foreground font-normal text-base">· {state}</span></>
            : <>Oficinas em destaque</>
        }
        action={{ label: "Ver todas", href: "/oficinas" }}
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 lg:gap-5">
        {list.map((w) => (
          <Link key={w.id} href={`/oficina/${w.slug}`} className="block h-full">
            <div className="vc-panel vc-lift p-5 lg:p-6 flex items-center justify-between gap-3 cursor-pointer h-full">
              <div className="min-w-0">
                <h3 className="vc-display text-base truncate">{w.name}</h3>
                <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1 truncate">
                  <MapPin className="h-3.5 w-3.5" /> {w.city}, {w.state}
                </p>
              </div>
              <div className="vc-icon-tile shrink-0 rounded-full">
                <ChevronRight className="h-5 w-5" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </VcSection>
  );
}

/* ─────────────── PAGE ─────────────── */
type UserLoc = { city: string | null; state: string | null; coords: { lat: number; lng: number } | null };
const UF_MAP: Record<string, string> = {
  "acre":"AC","alagoas":"AL","amapá":"AP","amazonas":"AM","bahia":"BA","ceará":"CE",
  "distrito federal":"DF","espírito santo":"ES","goiás":"GO","maranhão":"MA","mato grosso":"MT",
  "mato grosso do sul":"MS","minas gerais":"MG","pará":"PA","paraíba":"PB","paraná":"PR",
  "pernambuco":"PE","piauí":"PI","rio de janeiro":"RJ","rio grande do norte":"RN",
  "rio grande do sul":"RS","rondônia":"RO","roraima":"RR","santa catarina":"SC",
  "são paulo":"SP","sergipe":"SE","tocantins":"TO",
};
function useUserLocation(): UserLoc {
  const [loc, setLoc] = useState<UserLoc>(() => {
    if (typeof window === "undefined") return { city: null, state: null, coords: null };
    const latS = localStorage.getItem("volticar:lat");
    const lngS = localStorage.getItem("volticar:lng");
    const lat = latS ? Number(latS) : NaN;
    const lng = lngS ? Number(lngS) : NaN;
    return {
      city: localStorage.getItem("volticar:city"),
      state: localStorage.getItem("volticar:state"),
      coords: Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null,
    };
  });
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    const source = localStorage.getItem("volticar:locSource"); // "ip" | "gps" | null
    const apply = (c: string | null, sRaw: string | null, src: "ip" | "gps", coords?: { lat: number; lng: number } | null) => {
      if (cancelled) return;
      // GPS sempre sobrescreve. IP só preenche se ainda não há cidade.
      if (src === "ip" && localStorage.getItem("volticar:city")) return;
      const uf = sRaw ? (UF_MAP[sRaw.toLowerCase()] || sRaw) : null;
      if (c) localStorage.setItem("volticar:city", c);
      if (uf) localStorage.setItem("volticar:state", uf);
      if (coords) {
        localStorage.setItem("volticar:lat", String(coords.lat));
        localStorage.setItem("volticar:lng", String(coords.lng));
      }
      localStorage.setItem("volticar:locSource", src);
      setLoc((prev) => ({
        city: c ?? prev.city,
        state: uf ?? prev.state,
        coords: coords ?? prev.coords,
      }));
    };

    // 1) IP-based — só roda se nunca tivemos GPS antes
    if (source !== "gps") {
      (async () => {
        try {
          const r = await fetch("https://ipapi.co/json/");
          if (!r.ok) return;
          const d = await r.json();
          const lat = Number(d?.latitude);
          const lng = Number(d?.longitude);
          const coords = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
          apply(d?.city || null, d?.region || null, "ip", coords);
        } catch {}
      })();
    }

    // 2) GPS — sempre tenta, e sobrescreve o IP quando vem coordenada
    import("@/lib/native/location").then(async ({ getCurrentLocation }) => {
      const coords = await getCurrentLocation();
      if (!coords) return;
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}&accept-language=pt-BR`,
        );
        const d = await r.json();
        const a = d?.address || {};
        const c = a.city || a.town || a.village || a.municipality || a.suburb || null;
        apply(c, a.state || null, "gps", { lat: coords.latitude, lng: coords.longitude });
      } catch {
        apply(null, null, "gps", { lat: coords.latitude, lng: coords.longitude });
      }
    }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return loc;
}
function useUserCity() {
  return useUserLocation().city;
}


export default function Home() {
  const { data: stats } = useGetMarketplaceStats();
  const [chargingStats, setChargingStats] = useState<{ totalStations: number; verifiedStations: number } | null>(null);
  const [thanksRef, setThanksRef] = useState<string | null>(null);
  const loc = useUserLocation();
  const city = loc.city;

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const ref = sp.get("obrigado");
    if (ref && sp.get("apoiar") === "1") setThanksRef(ref);
  }, []);

  function closeThanks() {
    setThanksRef(null);
    const url = new URL(window.location.href);
    ["apoiar", "obrigado", "payment_id", "collection_id", "collection_status", "payment_type", "preference_id", "status"].forEach((k) => url.searchParams.delete(k));
    window.history.replaceState({}, "", url.toString());
  }

  useEffect(() => {
    fetch(`${BASE}/api/charging-stations/stats`)
      .then(r => r.ok ? r.json() : null)
      .then((data) => {
        if (data && typeof data === "object" && "totalStations" in data) {
          setChargingStats(data as { totalStations: number; verifiedStations: number });
        }
      })
      .catch(() => {});
  }, []);

  return (
    <Layout dashboard hubHeader={false}>
      <HubTopbar city={city} />
      <HubMobileHeader city={city} />
      <HubMobileMap totalStations={chargingStats?.totalStations} />
      {thanksRef && (
        <section className="container mx-auto px-4 pt-6 max-w-3xl">
          <DonationThanksCard refId={thanksRef} onClose={closeThanks} />
        </section>
      )}
      <Suspense fallback={<div aria-hidden className="min-h-[240px] lg:min-h-[520px]" />}>
        <div className="hidden lg:block">
          <CommandCenter
            city={city}
            state={loc.state}
            totalStations={chargingStats?.totalStations}
            totalWorkshops={stats?.totalWorkshops}
            totalReviews={stats?.totalReviews}
            citiesCount={(stats as any)?.citiesCount}
          />
        </div>
        <HomeObdPromo />
      </Suspense>
      {/* PlateLookup oculto temporariamente — consulta de placa será reativada em breve */}
      {false && <PlateLookup />}
      <FeaturedVehicles city={city} state={loc.state} coords={loc.coords} />
      <FeaturedSimple city={city} state={loc.state} />
      <StatsRow stats={stats} chargingStats={chargingStats} />
      <div className="container mx-auto px-4 mt-8 max-w-3xl">
        <ApoiarBanner />
      </div>
      <NewsFeed />

      <Community />
      <EvTips />
      <Pricing />
      <RecargaBanner total={chargingStats?.totalStations ?? 0} />
      <div className="h-16 lg:h-10" />
    </Layout>
  );
}
