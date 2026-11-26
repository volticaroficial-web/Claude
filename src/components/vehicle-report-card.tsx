import { useState } from "react";
import { Shield, Check, FileText, AlertTriangle, Loader2, X, ExternalLink, Car, MapPin, Palette, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { normalizePlateForLookup } from "@/lib/plate-utils";
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const COLOR_MAP: Record<string, {
  card: string; icon: string; price: string; check: string; cta: string; ctaSelected: string; badge: string; dialogIcon: string; ring: string;
}> = {
  amber: {
    card:        "bg-amber-500/5 border-amber-500/20 hover:bg-amber-500/10 hover:border-amber-500/40",
    icon:        "bg-amber-500/15 text-amber-400",
    price:       "text-amber-400",
    check:       "text-amber-400",
    cta:         "bg-amber-500/20 text-amber-300 hover:bg-amber-500/30",
    ctaSelected: "bg-amber-500/30 text-amber-200 ring-2 ring-amber-400/60",
    badge:       "bg-amber-500/20 text-amber-400 border-amber-500/30",
    dialogIcon:  "text-amber-400",
    ring:        "ring-2 ring-amber-400/60 border-amber-400/60",
  },
  slate: {
    card:        "bg-slate-500/5 border-slate-500/20 hover:bg-slate-500/10 hover:border-slate-400/40",
    icon:        "bg-slate-500/15 text-slate-300",
    price:       "text-slate-300",
    check:       "text-slate-400",
    cta:         "bg-slate-500/20 text-slate-300 hover:bg-slate-500/30",
    ctaSelected: "bg-slate-500/30 text-slate-200 ring-2 ring-slate-300/60",
    badge:       "bg-slate-500/20 text-slate-300 border-slate-400/30",
    dialogIcon:  "text-slate-300",
    ring:        "ring-2 ring-slate-300/60 border-slate-300/40",
  },
  blue: {
    card:        "bg-blue-500/5 border-blue-500/20 hover:bg-blue-500/10 hover:border-blue-500/40",
    icon:        "bg-blue-500/15 text-blue-400",
    price:       "text-blue-400",
    check:       "text-blue-400",
    cta:         "bg-blue-500/20 text-blue-300 hover:bg-blue-500/30",
    ctaSelected: "bg-blue-500/30 text-blue-200 ring-2 ring-blue-400/60",
    badge:       "bg-blue-500/20 text-blue-400 border-blue-500/30",
    dialogIcon:  "text-blue-400",
    ring:        "ring-2 ring-blue-400/60 border-blue-400/60",
  },
  emerald: {
    card:        "bg-emerald-500/5 border-emerald-500/20 hover:bg-emerald-500/10 hover:border-emerald-500/40",
    icon:        "bg-emerald-500/15 text-emerald-400",
    price:       "text-emerald-400",
    check:       "text-emerald-400",
    cta:         "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30",
    ctaSelected: "bg-emerald-500/30 text-emerald-200 ring-2 ring-emerald-400/60",
    badge:       "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    dialogIcon:  "text-emerald-400",
    ring:        "ring-2 ring-emerald-400/60 border-emerald-400/60",
  },
};

const PLANS = [
  {
    id: "bronze",
    label: "Bronze",
    price: "R$ 29,90",
    priceCents: 2990,
    badge: null,
    color: "amber",
    icon: <Shield className="w-4 h-4" />,
    features: [
      "Dados básicos do veículo",
      "Situação e restrições",
      "Roubo e furto (básico)",
      "RENAVAM e chassi",
    ],
  },
  {
    id: "prata",
    label: "Prata",
    price: "R$ 49,90",
    priceCents: 4990,
    badge: null,
    color: "slate",
    icon: <Shield className="w-4 h-4" />,
    features: [
      "Tudo do Bronze",
      "Débitos estaduais",
      "Multas RENAINF",
      "Proprietário atual",
    ],
  },
  {
    id: "ouro",
    label: "Ouro",
    price: "R$ 59,90",
    priceCents: 5990,
    badge: null,
    color: "blue",
    icon: <FileText className="w-4 h-4" />,
    features: [
      "Tudo do Prata",
      "Histórico detalhado",
      "Sinistro / perda total",
      "Registro de leilão",
    ],
  },
  {
    id: "diamante",
    label: "Diamante",
    price: "R$ 74,90",
    priceCents: 7490,
    badge: "Completo",
    color: "emerald",
    icon: <FileText className="w-4 h-4" />,
    features: [
      "Tudo do Ouro",
      "Gravame / alienação",
      "RENAJUD",
      "PDF oficial completo",
    ],
  },
];

type VehicleInfo = {
  plate: string;
  brand: string | null;
  model: string | null;
  year: string | null;
  yearManufacture: string | null;
  yearModel: string | null;
  color: string | null;
  fuel: string | null;
  vehicleType: string | null;
  city: string | null;
  state: string | null;
};

type DialogStep = "confirm" | "pay";

interface VehicleReportCardProps {
  plate: string;
  prefilledEmail?: string;
  context?: "central" | "garage" | "auth";
  className?: string;
  label?: string;
}

export function VehicleReportCard({
  plate,
  prefilledEmail = "",
  context = "central",
  className,
  label,
}: VehicleReportCardProps) {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [dialogStep, setDialogStep] = useState<DialogStep | null>(null);
  const [lockedPlate, setLockedPlate] = useState<string>("");
  const [vehicleInfo, setVehicleInfo] = useState<VehicleInfo | null>(null);
  const [vehicleLoading, setVehicleLoading] = useState(false);
  const [email, setEmail] = useState(prefilledEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const ctaMessages: Record<string, { title: string; subtitle: string }> = {
    central: {
      title: "Consulte o histórico completo deste veículo",
      subtitle: "RENAVAM, multas, roubo, leilão e muito mais — em PDF no seu e-mail.",
    },
    garage: {
      title: "Sabe a história real deste veículo?",
      subtitle: "Antes de vender ou levar para revisão — verifique restrições ocultas.",
    },
    auth: {
      title: "Placa encontrada! Consulte o histórico antes de cadastrar",
      subtitle: "Descubra multas, roubo, leilão e restrições em segundos.",
    },
  };

  const { title, subtitle } = ctaMessages[context] ?? ctaMessages.central;
  const plan = PLANS.find((p) => p.id === selectedPlan);

  async function handlePlanClick(planId: string) {
    const frozen = normalizePlateForLookup(plate);
    setLockedPlate(frozen);
    setSelectedPlan(planId);
    setError("");
    setDialogStep("confirm");
    setVehicleInfo(null);
    setVehicleLoading(true);
    try {
      const res = await fetch(`${BASE}/api/garage/plate/${frozen}`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json() as VehicleInfo;
        setVehicleInfo(data);
      }
    } catch {
      // non-fatal — user can still proceed
    } finally {
      setVehicleLoading(false);
    }
  }

  function handleConfirm() {
    setDialogStep("pay");
  }

  function handleClose() {
    setSelectedPlan(null);
    setDialogStep(null);
    setLockedPlate("");
    setVehicleInfo(null);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlan || !email || !email.includes("@")) {
      setError("Informe um e-mail válido.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      const res = await fetch(`${BASE}/api/reports/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: "include",
        body: JSON.stringify({
          plate: lockedPlate,
          plan: selectedPlan,
          email,
        }),
      });
      const data = await res.json() as { checkoutUrl?: string; error?: string; reportId?: number };
      if (!res.ok || !data.checkoutUrl) {
        setError(data.error ?? "Erro ao iniciar pagamento. Tente novamente.");
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className={cn("rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/5 via-amber-500/3 to-transparent overflow-hidden", className)}>
        {/* Header */}
        <div className="px-4 pt-4 pb-3">
          <div className="flex items-start gap-3 mb-1">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-[18px] h-[18px] text-amber-400" />
            </div>
            <div>
              <p className="text-foreground font-semibold text-[14px] leading-snug">{title}</p>
              <p className="text-muted-foreground text-[12px] mt-0.5 leading-relaxed">{subtitle}</p>
            </div>
          </div>
          {plate && (
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              {label && (
                <span className="inline-flex items-center bg-blue-500/10 border border-blue-500/20 text-blue-300 rounded-lg px-2.5 py-1 text-xs font-semibold">
                  {label}
                </span>
              )}
              <div className="inline-flex items-center gap-1.5 bg-muted/60 border border-border/50 rounded-lg px-2.5 py-1">
                <span className="text-muted-foreground text-[10px] uppercase tracking-wide font-medium">Placa</span>
                <span className="text-foreground font-mono font-bold text-xs">{plate.replace(/[^A-Z0-9]/gi, "").toUpperCase()}</span>
              </div>
            </div>
          )}
        </div>

        {/* Plans */}
        <div className="px-4 pb-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {PLANS.map((p) => {
            const C = COLOR_MAP[p.color] ?? COLOR_MAP["blue"]!;
            const isSelected = selectedPlan === p.id;
            return (
              <button
                key={p.id}
                onClick={() => handlePlanClick(p.id)}
                className={cn(
                  "relative flex flex-col items-start text-left rounded-xl border p-3 transition-all duration-150",
                  isSelected ? C.ring : C.card
                )}
              >
                {p.badge && (
                  <span className="absolute top-2 right-2">
                    <Badge className={cn("text-[9px] px-1.5 py-0 font-semibold border", C.badge)}>
                      {p.badge}
                    </Badge>
                  </span>
                )}
                <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center mb-2", C.icon)}>
                  {p.icon}
                </div>
                <p className="text-foreground font-semibold text-xs leading-tight mb-0.5">{p.label}</p>
                <p className={cn("font-bold text-sm leading-none mb-2", C.price)}>{p.price}</p>
                <ul className="space-y-1 w-full">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <Check className={cn("w-3 h-3 shrink-0 mt-0.5", C.check)} />
                      <span className="text-muted-foreground text-[10px] leading-snug">{f}</span>
                    </li>
                  ))}
                </ul>
                <div className={cn("mt-2.5 w-full text-center text-[11px] font-semibold py-1.5 rounded-lg transition-colors", isSelected ? C.ctaSelected : C.cta)}>
                  {isSelected ? "Selecionado ✓" : "Consultar →"}
                </div>
              </button>
            );
          })}
        </div>

        {/* Trust badges */}
        <div className="px-4 pb-3 flex items-center gap-3 flex-wrap">
          <span className="flex items-center gap-1 text-muted-foreground text-[10px]">
            <Shield className="w-3 h-3 text-emerald-500" /> Pagamento seguro
          </span>
          <span className="text-muted-foreground/30 text-[10px]">•</span>
          <span className="flex items-center gap-1 text-muted-foreground text-[10px]">
            <Check className="w-3 h-3 text-blue-500" /> PDF no e-mail
          </span>
          <span className="text-muted-foreground/30 text-[10px]">•</span>
          <span className="flex items-center gap-1 text-muted-foreground text-[10px]">
            <ExternalLink className="w-3 h-3 text-amber-500" /> Fontes oficiais
          </span>
        </div>
      </div>

      {/* Dialog — step 1: vehicle confirmation */}
      <Dialog open={dialogStep === "confirm"} onOpenChange={(open) => { if (!open) handleClose(); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Car className="w-5 h-5 text-blue-400" />
              Confirmar veículo
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Plate display */}
            <div className="flex items-center justify-center">
              <div className="bg-muted/60 border border-border/50 rounded-xl px-5 py-2.5 font-mono font-bold text-2xl tracking-widest text-foreground">
                {lockedPlate}
              </div>
            </div>

            {/* Vehicle info or loading */}
            {vehicleLoading ? (
              <div className="flex flex-col items-center gap-3 py-4">
                <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
                <p className="text-muted-foreground text-sm">Consultando dados do veículo...</p>
              </div>
            ) : vehicleInfo?.brand ? (
              <div className="bg-muted/50 border border-border/40 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                    <Car className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-foreground font-bold text-base leading-tight">
                      {vehicleInfo.brand} {vehicleInfo.model}
                    </p>
                    {(vehicleInfo.yearManufacture || vehicleInfo.yearModel) && (
                      <p className="text-muted-foreground text-xs mt-0.5">
                        {vehicleInfo.yearManufacture}
                        {vehicleInfo.yearModel && vehicleInfo.yearModel !== vehicleInfo.yearManufacture
                          ? `/${vehicleInfo.yearModel}`
                          : ""}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {vehicleInfo.color && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Palette className="w-3.5 h-3.5 shrink-0" />
                      <span>{vehicleInfo.color}</span>
                    </div>
                  )}
                  {vehicleInfo.fuel && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      <span>{vehicleInfo.fuel}</span>
                    </div>
                  )}
                  {vehicleInfo.city && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground col-span-2">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{vehicleInfo.city}{vehicleInfo.state ? ` — ${vehicleInfo.state}` : ""}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-center">
                <X className="w-8 h-8 text-red-400/60 mx-auto mb-2" />
                <p className="text-foreground text-sm font-semibold">Veículo não encontrado</p>
                <p className="text-muted-foreground text-xs mt-1">Não foi possível localizar este veículo. Verifique a placa e tente novamente.</p>
              </div>
            )}

            {/* Plan summary */}
            {plan && (
              <div className="flex items-center justify-between bg-muted/40 rounded-xl px-4 py-2.5">
                <div>
                  <p className="text-foreground text-sm font-semibold">Consulta {plan.label}</p>
                  <p className="text-muted-foreground text-xs mt-0.5">{plan.features[0]} + mais {plan.features.length - 1} itens</p>
                </div>
                <span className={cn("font-bold text-base", plan ? (COLOR_MAP[plan.color]?.price ?? "text-blue-400") : "")}>
                  {plan.price}
                </span>
              </div>
            )}

            {vehicleInfo?.brand && (
              <p className="text-muted-foreground text-xs text-center">
                Este é o veículo correto? Confirme para continuar.
              </p>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleClose}
              >
                Cancelar
              </Button>
              <Button
                className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
                onClick={handleConfirm}
                disabled={vehicleLoading || (!vehicleLoading && !vehicleInfo?.brand)}
              >
                Confirmar →
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog — step 2: email + payment */}
      <Dialog open={dialogStep === "pay"} onOpenChange={(open) => { if (!open) handleClose(); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className={cn("w-5 h-5", plan ? (COLOR_MAP[plan.color]?.dialogIcon ?? "text-blue-400") : "")} />
              Consulta {plan?.label}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Summary */}
            <div className="bg-muted/50 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-sm">Placa</span>
                <span className="text-foreground font-mono font-bold text-sm">
                  {lockedPlate}
                </span>
              </div>
              {vehicleInfo?.brand && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-sm">Veículo</span>
                  <span className="text-foreground text-sm font-medium text-right max-w-[180px] truncate">
                    {vehicleInfo.brand} {vehicleInfo.model}
                    {vehicleInfo.yearModel ? ` ${vehicleInfo.yearModel}` : ""}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-sm">Plano</span>
                <span className="text-foreground text-sm font-medium">{plan?.label}</span>
              </div>
              <div className="flex items-center justify-between border-t border-border/40 pt-2">
                <span className="text-foreground font-semibold">Total</span>
                <span className={cn("font-bold text-lg", plan ? (COLOR_MAP[plan.color]?.price ?? "text-blue-400") : "")}>
                  {plan?.price}
                </span>
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="text-foreground text-sm font-medium block mb-1.5">
                E-mail para receber o relatório
              </label>
              <Input
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required

                className="bg-muted/40"
              />
              <p className="text-muted-foreground text-[11px] mt-1">
                O PDF será enviado para este endereço assim que ficar pronto.
              </p>
            </div>

            {error && (
              <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                <X className="w-4 h-4 text-red-400 shrink-0" />
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setDialogStep("confirm")}
                disabled={loading}
              >
                ← Voltar
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {loading ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Aguardando...</>
                ) : (
                  <>Pagar →</>
                )}
              </Button>
            </div>

            <p className="text-muted-foreground text-[10px] text-center leading-relaxed">
              Ao pagar, você será redirecionado ao Mercado Pago com segurança.<br />
              O relatório chega no seu e-mail em até 5 minutos.
            </p>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
