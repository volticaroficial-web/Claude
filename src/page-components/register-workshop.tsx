import { useState, useCallback, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Store, MapPin, Wrench, User, CheckCircle, AlertCircle,
  Loader2, Mail, Copy, Image, CreditCard, Zap, Plug, Sun, Snowflake, Sparkles, Home, MoreHorizontal
} from "lucide-react";
import { HorarioSelector, defaultHorario, horarioToString, type HorarioValue } from "@/components/horario-selector";
import { ImageUpload } from "@/components/image-upload";
import { SERVICE_SUB_OPTIONS, type ServiceSubType } from "@/lib/provider-types";
import { useCreateWorkshop, getListWorkshopsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createWorkshopCheckout } from "@/lib/workshop-checkout.functions";
import { saveDraft, getDraft, deleteDraft } from "@/lib/drafts.functions";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import {
  Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import { Label } from "@/components/ui/label";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ─── Schemas ────────────────────────────────────────────────────────────────

const accountSchema = z.object({
  ownerName: z.string().min(2, "Nome obrigatório"),
  ownerEmail: z.string().email("E-mail inválido"),
  ownerPassword: z.string().min(8, "Mínimo 8 caracteres"),
  ownerPasswordConfirm: z.string(),
}).refine(d => d.ownerPassword === d.ownerPasswordConfirm, {
  message: "As senhas não coincidem",
  path: ["ownerPasswordConfirm"],
});

const workshopSchema = z.object({
  name: z.string().min(3, "Nome muito curto"),
  description: z.string().optional(),
  city: z.string().min(2, "Cidade é obrigatória"),
  state: z.string().min(2, "Estado é obrigatório"),
  neighborhood: z.string().optional(),
  address: z.string().min(5, "Endereço é obrigatório"),
  zipCode: z.string().optional(),
  phone: z.string().optional(),
  whatsapp: z.string().min(10, "WhatsApp é obrigatório"),
  instagram: z.string().optional(),
  website: z.string().optional(),
  openingHours: z.string().optional(),
  serviceTypes: z.array(z.string()).optional().default([]),
  brands: z.array(z.string()).optional(),
  lat: z.number(),
  lng: z.number(),
});

// ─── Constants ───────────────────────────────────────────────────────────────

const SERVICES = [
  { id: "mecanica-ev",  label: "Mecânica EV" },
  { id: "eletrica",     label: "Elétrica" },
  { id: "bateria-hv",   label: "Bateria HV" },
  { id: "carregadores", label: "Carregadores" },
  { id: "instalacoes",  label: "Instalações" },
  { id: "diagnostico",  label: "Diagnóstico" },
  { id: "hibridos",     label: "Híbridos" },
  { id: "ar-condicionado",      label: "Ar Condicionado" },
  { id: "limpeza-placa-solar",  label: "Limpeza de Placa Solar" },
  { id: "eletrica-residencial", label: "Elétrica Residencial" },
  { id: "desbloqueio-multimidia", label: "Desbloqueio de Multimídia" },
  { id: "outros",              label: "Outros" },
];

const BRANDS = ["Tesla", "BYD", "Volkswagen", "Hyundai", "Toyota", "BMW", "Chevrolet", "Fiat", "Mercedes", "Volvo", "Peugeot", "Renault"];

const STEPS = [
  { num: 2, label: "Oficina", icon: Store },
  { num: 3, label: "Local", icon: MapPin },
  { num: 4, label: "Especialidades", icon: Wrench },
  { num: 5, label: "Pagamento", icon: CreditCard },
];

interface ViaCepResult {
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
}

type ProviderTypeChoice = "oficina" | "servico";

// ─── Component ────────────────────────────────────────────────────────────────

export default function RegisterWorkshop() {
  const [, setLocation] = useLocation();
  const locationSearch = useSearch();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [done, setDone] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [submitStage, setSubmitStage] = useState<null | "geo" | "create" | "checkout">(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [checkoutData, setCheckoutData] = useState<{
    checkoutUrl: string;
    preferenceId?: string;
    publicKey?: string;
    workshopId: number; workshopSlug: string; errorMessage?: string;
  } | null>(null);

  const [devVerifyLink, setDevVerifyLink] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Provider type choice — read from ?tipo= URL param or null (shows selector)
  const tipoParam = new URLSearchParams(locationSearch).get("tipo") as ProviderTypeChoice | null;
  const [providerTypeChoice, setProviderTypeChoice] = useState<ProviderTypeChoice | null>(
    tipoParam === "oficina" || tipoParam === "servico" ? tipoParam : null
  );
  // Service sub-type (for service providers)
  const [serviceSubType, setServiceSubType] = useState<ServiceSubType | null>(null);

  // Horário state (serialized to JSON string before submit)
  const [horario, setHorario] = useState<HorarioValue>(defaultHorario());

  // Imagens
  const [logoPath, setLogoPath] = useState("");
  const [bannerPath, setBannerPath] = useState("");

  // Login único: se não está logado, manda para /entrar mantendo o retorno.
  const { user: authUser, loading: authLoading } = useAuth();
  const isLoggedIn = !!authUser;
  const [step, setStep] = useState(2);

  useEffect(() => {
    if (authLoading) return;
    if (!authUser) {
      const returnTo = `/cadastrar-oficina${locationSearch ? `?${locationSearch.replace(/^\?/, "")}` : ""}`;
      setLocation(`/entrar?returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [authLoading, authUser]);

  // Workshop form
  const form = useForm<z.infer<typeof workshopSchema>>({
    resolver: zodResolver(workshopSchema) as any,
    defaultValues: {
      name: "", description: "", city: "", state: "", neighborhood: "",
      address: "", zipCode: "", phone: "", whatsapp: "", instagram: "",
      website: "", openingHours: "", serviceTypes: [], brands: [],
      lat: -23.5505, lng: -46.6333,
    },
  });



  // ── CEP lookup ─────────────────────────────────────────────────────────────
  const [cepLoading, setCepLoading] = useState(false);

  const lookupCep = useCallback(async (rawCep: string) => {
    const cep = rawCep.replace(/\D/g, "");
    if (cep.length !== 8) return;
    setCepLoading(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await r.json() as ViaCepResult;
      if (data.erro) { toast({ variant: "destructive", title: "CEP não encontrado" }); return; }
      if (data.logradouro) form.setValue("address", data.logradouro);
      if (data.bairro) form.setValue("neighborhood", data.bairro);
      if (data.localidade) form.setValue("city", data.localidade);
      if (data.uf) form.setValue("state", data.uf);
      toast({ title: "✓ Endereço preenchido pelo CEP!" });
    } catch {
      toast({ variant: "destructive", title: "Erro ao buscar CEP" });
    } finally { setCepLoading(false); }
  }, [form, toast]);

  // (Cadastro de conta removido — agora é feito apenas em /entrar, login único.)

  const createWorkshop = useCreateWorkshop();
  const checkoutFn = useServerFn(createWorkshopCheckout);
  const saveDraftFn = useServerFn(saveDraft);
  const getDraftFn = useServerFn(getDraft);
  const deleteDraftFn = useServerFn(deleteDraft);

  // ── Draft persistence ─────────────────────────────────────────────────
  const draftIdParam = new URLSearchParams(locationSearch).get("draftId");
  const [draftId, setDraftId] = useState<string | null>(draftIdParam);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const draftIdRef = useRef<string | null>(draftIdParam);
  const inFlightRef = useRef<Promise<any> | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load existing draft on mount
  useEffect(() => {
    if (!draftIdParam || !isLoggedIn) { setDraftLoaded(true); return; }
    getDraftFn({ data: { id: draftIdParam } }).then((d) => {
      if (d?.payload) {
        const p = d.payload as any;
        if (p.providerTypeChoice) setProviderTypeChoice(p.providerTypeChoice);
        if (p.serviceSubType) setServiceSubType(p.serviceSubType);
        if (p.horario) setHorario(p.horario);
        if (p.logoPath) setLogoPath(p.logoPath);
        if (p.bannerPath) setBannerPath(p.bannerPath);
        if (p.values) form.reset({ ...form.getValues(), ...p.values });
        if (typeof p.step === "number") setStep(p.step);
      }
    }).catch(() => {}).finally(() => setDraftLoaded(true));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function persistDraft(nextStep: number, extra?: Record<string, any>) {
    if (!isLoggedIn) return;
    // Serialize saves so concurrent calls don't race-insert duplicates
    const run = async () => {
      try {
        const values = form.getValues();
        const choice = (extra?.providerTypeChoice ?? providerTypeChoice) as ProviderTypeChoice | null;
        const payload = {
          values, horario, logoPath, bannerPath,
          providerTypeChoice: choice, serviceSubType, step: nextStep, ...extra,
        };
        const kind = choice === "servico" ? "service" : "workshop";
        const res = await saveDraftFn({ data: {
          id: draftIdRef.current ?? undefined,
          kind,
          step: `step-${nextStep}`,
          payload,
          displayName: values.name || (choice === "servico" ? "Serviço sem nome" : "Oficina sem nome"),
        }});
        if (!draftIdRef.current) {
          draftIdRef.current = res.id;
          setDraftId(res.id);
        }
      } catch (e) {
        console.error("[draft] persist failed:", e);
      }
    };
    const prev = inFlightRef.current ?? Promise.resolve();
    const p = prev.then(run, run);
    inFlightRef.current = p;
    return p;
  }

  // Auto-save: cria rascunho inicial assim que usuário escolhe o tipo e está logado
  useEffect(() => {
    if (!isLoggedIn || !providerTypeChoice || draftIdRef.current || !draftLoaded) return;
    persistDraft(step);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, providerTypeChoice, draftLoaded]);

  // Auto-save: salva mudanças do formulário com debounce (único timer compartilhado)
  useEffect(() => {
    if (!isLoggedIn || !providerTypeChoice || !draftLoaded) return;
    const sub = form.watch(() => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => persistDraft(step), 1200);
    });
    return () => {
      sub.unsubscribe();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, providerTypeChoice, draftLoaded, step, serviceSubType, logoPath, bannerPath, horario]);

  // Per-step field validation before advancing
  async function goToStep3() {
    const ok = await form.trigger(["name", "whatsapp"]);
    if (ok) { setStep(3); persistDraft(3); }
  }

  async function goToStep4() {
    const ok = await form.trigger(["city", "state", "address"]);
    if (ok) { setStep(4); persistDraft(4); }
  }

  const onSubmit = (values: z.infer<typeof workshopSchema>) => {
    // Compute providerType and serviceTypes from UI state
    let resolvedProviderType: string = "oficina";
    let resolvedServiceTypes = values.serviceTypes ?? [];
    if (providerTypeChoice === "servico" && serviceSubType) {
      const opt = SERVICE_SUB_OPTIONS.find(o => o.id === serviceSubType);
      if (opt) {
        resolvedProviderType = opt.providerType;
        resolvedServiceTypes = opt.serviceTypes;
      }
    }

    const data: any = {
      ...values,
      serviceTypes: resolvedServiceTypes,
      providerType: resolvedProviderType,
      openingHours: JSON.stringify(horario),
      logoUrl: logoPath || undefined,
      bannerUrl: bannerPath || undefined,
    };

    // Geocode address → real coordinates via Nominatim (best-effort).
    // If it fails we keep whatever lat/lng the form has (default São Paulo).
    (async () => {
      setSubmitStage("geo");
      try {
        const q = encodeURIComponent(
          [values.address, values.neighborhood, values.city, values.state, "Brasil"]
            .filter(Boolean).join(", ")
        );
        const ac = new AbortController();
        const timer = setTimeout(() => ac.abort(), 4000);
        try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1&countrycodes=br`,
            { headers: { "Accept-Language": "pt-BR" }, signal: ac.signal }
        );
        const arr = await r.json() as Array<{ lat: string; lon: string }>;
        if (arr && arr[0]) {
          data.lat = parseFloat(arr[0].lat);
          data.lng = parseFloat(arr[0].lon);
        }
        } finally {
          clearTimeout(timer);
        }
      } catch (e) {
        console.warn("[register-workshop] geocode falhou/timeout, seguindo com coordenadas padrão", e);
      }
      submitWorkshop(data);
    })();
  };

  const submitWorkshop = (data: any) => {
    setSubmitStage("create");
    import("@/lib/permission-nudge").then(m => m.nudgePushPermission("register-workshop")).catch(() => {});
    createWorkshop.mutate({ data }, {
      onSuccess: async (workshop) => {
        queryClient.invalidateQueries({ queryKey: getListWorkshopsQueryKey() });
        if (draftId) { try { await deleteDraftFn({ data: { id: draftId } }); } catch {} }
        const ws = workshop as {
          id?: number; slug?: string;
          is_admin_created?: boolean; subscription_status?: string;
          isAdminCreated?: boolean; subscriptionStatus?: string;
        } | undefined;
        try {
          const { trackQrConversion } = await import("@/lib/qr-tracker");
          await trackQrConversion({
            kind: "ad_published",
            ref_id: ws?.id ? String(ws.id) : undefined,
            metadata: { slug: ws?.slug ?? null, providerTypeChoice },
          });
        } catch { /* ignore */ }
        if (!ws?.id) { setDone(true); return; }
        // Publicação administrativa: já entra ativa, sem etapa de pagamento.
        if (ws.is_admin_created || ws.isAdminCreated || ws.subscription_status === "active" || ws.subscriptionStatus === "active") {
          setSubmitStage(null);
          setDone(true);
          toast({ title: "Publicado", description: "Publicação administrativa — sem cobrança." });
          return;
        }
        const workshopSlug = ws.slug ?? "";
        setStep(5);
        setSubmitStage("checkout");
        setCheckoutLoading(true);
        try {
          const returnUrl = `${window.location.origin}/painel`;
          const data = await checkoutFn({ data: { workshopId: ws.id, returnUrl } });
          if (data.checkoutUrl || data.preferenceId) {
            setCheckoutData({
              checkoutUrl: data.checkoutUrl ?? "",
              preferenceId: data.preferenceId,
              publicKey: data.publicKey,
              workshopId: ws.id,
              workshopSlug,
            });
          } else {
            setCheckoutData({ checkoutUrl: "", workshopId: ws.id, workshopSlug,
              errorMessage: "Mercado Pago não retornou dados de pagamento." });
          }
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Não foi possível conectar ao servidor de pagamento.";
          setCheckoutData({ checkoutUrl: "", workshopId: ws.id, workshopSlug: "",
            errorMessage: msg });
        } finally {
          setCheckoutLoading(false);
          setSubmitStage(null);
        }
      },
      onError: (err: unknown) => {
        setSubmitStage(null);
        console.error("[register-workshop] falha ao criar anúncio", err);
        toast({
          variant: "destructive",
          title: "Erro ao cadastrar",
          description: err instanceof Error ? err.message : "Tente novamente.",
        });
      },
    });
  };

  // ─── Done screen ──────────────────────────────────────────────────────────

  if (done) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-20 max-w-lg text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/15 mb-6">
            <CheckCircle className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-3">Cadastro enviado!</h1>
          <p className="text-muted-foreground mb-2">
            Sua oficina foi enviada para análise. Acesse o painel para acompanhar e finalizar o pagamento.
          </p>
          <p className="text-muted-foreground text-sm mb-8">Confirme também o seu e-mail para ativar o acesso ao painel.</p>
          {devVerifyLink && (
            <Alert className="mb-6 text-left border-amber-200 bg-amber-50">
              <Mail className="h-4 w-4 text-amber-600" />
              <AlertDescription className="text-amber-800 text-xs">
                <p className="font-semibold mb-1">Link de verificação (modo dev — SMTP não configurado):</p>
                <a href={devVerifyLink} className="underline break-all">{devVerifyLink}</a>
              </AlertDescription>
            </Alert>
          )}
          <Button onClick={() => setLocation("/painel")}>Acessar o Painel</Button>
        </div>
      </Layout>
    );
  }

  // ─── Main render ──────────────────────────────────────────────────────────

  const stepsLabels = STEPS.map(s =>
    providerTypeChoice === "servico" && s.label === "Oficina" ? { ...s, label: "Dados" }
    : providerTypeChoice === "servico" && s.label === "Serviços" ? { ...s, label: "Tipo" }
    : s
  );

  const submitLabel =
    submitStage === "geo" ? "Localizando endereço..."
    : submitStage === "create" ? "Criando anúncio..."
    : submitStage === "checkout" ? "Abrindo pagamento..."
    : "Enviando...";

  return (
    <Layout>
      <div className="container mx-auto px-4 py-10 max-w-2xl">

        {/* Header */}
        <div className="text-center mb-8">
          <img src="/logo-voltcar.png" alt="VoltiCar" className="h-14 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold">
            {providerTypeChoice === "servico" ? "Cadastre seu Serviço" : "Cadastre sua Oficina"}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Junte-se à maior rede de especialistas em EVs do Brasil</p>
          {authUser?.role === "admin" && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
              Publicação administrativa — este cadastro será publicado direto, sem cobrança.
            </div>
          )}
        </div>

        {/* ── Type selector (shown when no choice yet) ───────────────────── */}
        {!providerTypeChoice && (
          <div className="bg-card border rounded-2xl p-6 md:p-8 shadow-sm mb-6">
            <h2 className="text-lg font-bold text-center mb-1">O que você quer anunciar?</h2>
            <p className="text-sm text-muted-foreground text-center mb-6">Escolha o tipo de cadastro para continuar</p>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setProviderTypeChoice("oficina")}
                className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-border hover:border-primary hover:bg-primary/5 transition-all group"
              >
                <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <Wrench className="h-7 w-7 text-primary" />
                </div>
                <div className="text-center">
                  <p className="font-bold">Oficina</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Mecânica EV e híbridos</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setProviderTypeChoice("servico")}
                className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-border hover:border-yellow-400 hover:bg-yellow-400/5 transition-all group"
              >
                <div className="w-14 h-14 rounded-full bg-yellow-400/10 flex items-center justify-center group-hover:bg-yellow-400/20 transition-colors">
                  <Zap className="h-7 w-7 text-yellow-500" />
                </div>
                <div className="text-center">
                  <p className="font-bold">Serviço</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Carregadores ou Solar</p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Step indicator (only shown after type choice) */}
        {providerTypeChoice && (
          <div className="flex items-center justify-center gap-1 mb-8 flex-wrap">
            {stepsLabels.map((s, i) => (
              <div key={s.num} className="flex items-center">
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  step === s.num ? "bg-primary text-primary-foreground"
                    : step > s.num ? "bg-primary/20 text-primary"
                    : "bg-muted text-muted-foreground"
                }`}>
                  <s.icon className="h-3 w-3" />
                  {s.label}
                </div>
                {i < stepsLabels.length - 1 && <div className={`w-4 h-px mx-1 ${step > s.num ? "bg-primary" : "bg-border"}`} />}
              </div>
            ))}
          </div>
        )}

        {providerTypeChoice && <div className="bg-card border rounded-2xl p-6 md:p-8 shadow-sm">

          {/* (Etapa "Conta" removida — login único em /entrar.) */}


          {/* ── STEPS 2–4: Workshop form ───────────────────────────────── */}
          {step >= 2 && (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit, (errors) => {
                console.warn("[register-workshop] validation errors:", errors);
                // Identify which step the first invalid field belongs to and jump there
                const stepByField: Record<string, number> = {
                  name: 2, whatsapp: 2, phone: 2, instagram: 2, website: 2, description: 2,
                  city: 3, state: 3, address: 3, neighborhood: 3, zipCode: 3, lat: 3, lng: 3,
                  serviceTypes: 4, brands: 4,
                };
                const firstField = Object.keys(errors)[0];
                const firstMessage = (errors[firstField as keyof typeof errors] as any)?.message
                  ?? "Verifique os campos obrigatórios.";
                const targetStep = stepByField[firstField] ?? step;
                if (targetStep !== step) setStep(targetStep);
                toast({ variant: "destructive", title: "Preencha os campos obrigatórios", description: String(firstMessage) });
              })} className="space-y-5">

                {/* STEP 2: Dados da Oficina / Prestador */}
                <div className={step === 2 ? "block space-y-5" : "hidden"}>
                  <div className="flex items-center gap-2 text-lg font-bold border-b pb-3">
                    <Store className="text-primary h-5 w-5" />
                    {providerTypeChoice === "servico" ? "Dados do Prestador" : "Dados da Oficina"}
                  </div>

                  {/* Dev verification link banner */}
                  {devVerifyLink && (
                    <Alert className="border-amber-200 bg-amber-50">
                      <Mail className="h-4 w-4 text-amber-600" />
                      <AlertDescription className="text-amber-800 text-xs">
                        <p className="font-semibold mb-1">
                          Confirme seu e-mail para ativar a conta (link gerado em modo dev):
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <a href={devVerifyLink} target="_blank" rel="noreferrer"
                            className="underline break-all flex-1">{devVerifyLink}</a>
                          <button type="button"
                            onClick={() => { navigator.clipboard.writeText(devVerifyLink); setCopiedLink(true); setTimeout(() => setCopiedLink(false), 2000); }}
                            className="shrink-0 p-1 hover:bg-amber-100 rounded">
                            {copiedLink ? <CheckCircle className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                          </button>
                        </div>
                      </AlertDescription>
                    </Alert>
                  )}

                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{providerTypeChoice === "servico" ? "Nome do Serviço *" : "Nome da Oficina *"}</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={providerTypeChoice === "servico" ? "Ex: EV Carregadores SP" : "EletroCar Especializada"}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="description" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Descrição</FormLabel>
                      <FormControl><Textarea placeholder="Descreva seus serviços e diferenciais..." className="h-28" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="whatsapp" render={({ field }) => (
                      <FormItem>
                        <FormLabel>WhatsApp *</FormLabel>
                        <FormControl><Input placeholder="(11) 99999-9999" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="phone" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Telefone Fixo</FormLabel>
                        <FormControl><Input placeholder="(11) 3333-3333" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="instagram" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Instagram</FormLabel>
                        <FormControl><Input placeholder="@oficina" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="website" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Website</FormLabel>
                        <FormControl><Input placeholder="https://..." {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  {/* Horários */}
                  <div>
                    <p className="text-sm font-medium mb-2">Horários de Funcionamento</p>
                    <HorarioSelector value={horario} onChange={setHorario} />
                  </div>

                  {/* Logo & Banner */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <ImageUpload
                      label="📷 Foto de Perfil (Logo)"
                      accept="image/png,image/jpeg,image/webp"
                      hint="Imagem quadrada que aparece como foto de perfil da oficina nos resultados de busca."
                      onUploaded={(path) => setLogoPath(path)}
                    />
                    <ImageUpload
                      label="🖼️ Foto de Capa (Banner)"
                      accept="image/png,image/jpeg,image/webp"
                      hint="Imagem horizontal exibida no topo da página da sua oficina."
                      onUploaded={(path) => setBannerPath(path)}
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button type="button" onClick={goToStep3}>Próximo</Button>
                  </div>
                </div>

                {/* STEP 3: Localização */}
                <div className={step === 3 ? "block space-y-5" : "hidden"}>
                  <div className="flex items-center gap-2 text-lg font-bold border-b pb-3">
                    <MapPin className="text-primary h-5 w-5" /> Localização
                  </div>

                  <div className="flex items-center space-x-2 mb-4 p-3 bg-muted/30 rounded-lg border border-border/50">
                    <Checkbox
                      id="online-service"
                      checked={form.watch("zipCode") === "00000-000"}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          form.setValue("zipCode", "00000-000");
                          form.setValue("address", "Atendimento Online");
                          form.setValue("neighborhood", "Digital");
                          form.setValue("city", "Nacional");
                          form.setValue("state", "BR");
                          form.setValue("lat", 0);
                          form.setValue("lng", 0);
                        } else {
                          form.setValue("zipCode", "");
                          form.setValue("address", "");
                          form.setValue("neighborhood", "");
                          form.setValue("city", "");
                          form.setValue("state", "");
                        }
                      }}
                    />
                    <label
                      htmlFor="online-service"
                      className="text-sm font-medium leading-none cursor-pointer peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      Realizo atendimento apenas Online / À distância
                    </label>
                  </div>

                  <FormField control={form.control} name="zipCode" render={({ field }) => (
                    <FormItem>
                      <FormLabel>CEP</FormLabel>
                      <div className="flex gap-2">
                        <FormControl>
                          <Input
                            placeholder="01310-100"
                            {...field}
                            onChange={(e) => {
                              field.onChange(e);
                              const digits = e.target.value.replace(/\D/g, "");
                              if (digits.length === 8) lookupCep(digits);
                            }}
                          />
                        </FormControl>
                        {cepLoading && <div className="flex items-center px-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>}
                      </div>
                      <FormDescription className="text-xs">Digite o CEP para preencher endereço, bairro, cidade e estado automaticamente.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="city" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cidade *</FormLabel>
                        <FormControl><Input placeholder="São Paulo" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="state" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Estado *</FormLabel>
                        <FormControl><Input placeholder="SP" maxLength={2} className="uppercase" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <FormField control={form.control} name="neighborhood" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bairro</FormLabel>
                      <FormControl><Input placeholder="Pinheiros" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="address" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Logradouro / Endereço *</FormLabel>
                      <FormControl><Input placeholder="Av. Rebouças, 1234" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="flex justify-between pt-2">
                    <Button variant="outline" type="button" onClick={() => setStep(2)}>Voltar</Button>
                    <Button type="button" onClick={goToStep4}>Próximo</Button>
                  </div>
                </div>

                {/* STEP 4: Serviços & Marcas (oficina) / Tipo de serviço (prestador) */}
                <div className={step === 4 ? "block space-y-6" : "hidden"}>
                  {providerTypeChoice === "servico" ? (
                    <>
                      <div className="flex items-center gap-2 text-lg font-bold border-b pb-3">
                        <Zap className="text-yellow-500 h-5 w-5" /> Tipo de Serviço
                      </div>
                      <p className="text-sm text-muted-foreground">Selecione o(s) serviço(s) que você oferece:</p>

                      <div className="grid grid-cols-1 gap-3">
                        {(() => {
                          const iconMap: Record<ServiceSubType, { icon: React.ReactNode; bg: string; active: string }> = {
                            "carregador": { icon: <Plug className="h-6 w-6 text-yellow-500" />, bg: "hover:border-yellow-400 hover:bg-yellow-400/5", active: "border-yellow-400 bg-yellow-400/10" },
                            "solar": { icon: <Sun className="h-6 w-6 text-orange-500" />, bg: "hover:border-orange-400 hover:bg-orange-400/5", active: "border-orange-400 bg-orange-400/10" },
                            "ambos": { icon: <span className="text-2xl">⚡☀️</span>, bg: "hover:border-primary hover:bg-primary/5", active: "border-primary bg-primary/10" },
                            "ar-condicionado": { icon: <Snowflake className="h-6 w-6 text-sky-500" />, bg: "hover:border-sky-400 hover:bg-sky-400/5", active: "border-sky-400 bg-sky-400/10" },
                            "limpeza-solar": { icon: <Sparkles className="h-6 w-6 text-amber-500" />, bg: "hover:border-amber-400 hover:bg-amber-400/5", active: "border-amber-400 bg-amber-400/10" },
                            "eletrica-residencial": { icon: <Home className="h-6 w-6 text-purple-500" />, bg: "hover:border-purple-400 hover:bg-purple-400/5", active: "border-purple-400 bg-purple-400/10" },
                            "desbloqueio-multimidia": { icon: <span className="text-2xl">📺</span>, bg: "hover:border-pink-400 hover:bg-pink-400/5", active: "border-pink-400 bg-pink-400/10" },
                            "outro": { icon: <MoreHorizontal className="h-6 w-6 text-slate-500" />, bg: "hover:border-slate-400 hover:bg-slate-400/5", active: "border-slate-400 bg-slate-400/10" },
                          };
                          return SERVICE_SUB_OPTIONS.map(o => ({ ...o, ...iconMap[o.id] }));
                        })().map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setServiceSubType(opt.id);
                              persistDraft(step, { serviceSubType: opt.id });
                            }}
                            className={`flex items-center gap-4 p-4 rounded-xl border-2 transition-all text-left ${
                              serviceSubType === opt.id ? opt.active : `border-border bg-card ${opt.bg}`
                            }`}
                          >
                            <div className="shrink-0 w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                              {opt.icon}
                            </div>
                            <div>
                              <p className="font-semibold text-sm">{opt.title}</p>
                              <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
                            </div>
                            {serviceSubType === opt.id && (
                              <CheckCircle className="h-5 w-5 text-primary ml-auto shrink-0" />
                            )}
                          </button>
                        ))}
                      </div>

                      {serviceSubType === "outro" && (
                        <div className="mt-4 space-y-2 animate-in fade-in slide-in-from-top-2 duration-300 bg-muted/30 p-4 rounded-xl border border-dashed border-slate-300">
                          <Label htmlFor="other-service-desc" className="text-slate-700 font-semibold">Descreva seu serviço específico *</Label>
                          <Input
                            id="other-service-desc"
                            placeholder="Ex: Blindagem, Estética automotiva, etc."
                            className="bg-background border-slate-200"
                            onChange={(e) => {
                              const desc = form.getValues("description") || "";
                              const val = e.target.value.trim();
                              // Simple logic to maintain the specific service prefix in the general description
                              const prefix = "Serviço específico: ";
                              if (!desc.includes(prefix)) {
                                form.setValue("description", `${desc}\n${prefix}${val}`.trim());
                              } else {
                                const baseDesc = desc.split(prefix)[0].trim();
                                form.setValue("description", `${baseDesc}\n${prefix}${val}`.trim());
                              }
                            }}
                          />
                          <p className="text-[10px] text-muted-foreground italic">
                            Essa informação ajudará os clientes a entenderem exatamente o que você oferece.
                          </p>
                        </div>
                      )}

                      {!serviceSubType && (
                        <p className="text-xs text-destructive mt-2">Selecione o tipo de serviço para continuar</p>
                      )}

                      <div className="flex justify-between pt-2">
                        <Button variant="outline" type="button" onClick={() => setStep(3)}>Voltar</Button>
                        <Button
                          type="submit"
                          disabled={!serviceSubType || createWorkshop.isPending || submitStage !== null}
                          className="bg-primary hover:bg-primary/90 text-primary-foreground"
                        >
                          {(createWorkshop.isPending || submitStage !== null)
                            ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />{submitLabel}</>
                            : "Ir para Pagamento →"}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 text-lg font-bold border-b pb-3">
                        <Wrench className="text-primary h-5 w-5" /> Especialidades
                      </div>

                      <FormField control={form.control} name="serviceTypes" render={() => (
                        <FormItem>
                          <FormLabel>Serviços oferecidos *</FormLabel>
                          <FormDescription>Selecione todas as especialidades da sua oficina</FormDescription>
                          <div className="grid grid-cols-2 gap-3 mt-2">
                            {SERVICES.map((item) => (
                              <FormField key={item.id} control={form.control} name="serviceTypes" render={({ field }) => (
                                <FormItem className="space-y-2">
                                  <div className="flex items-center gap-3 border rounded-lg p-3 hover:bg-muted/40 cursor-pointer">
                                    <FormControl>
                                      <Checkbox
                                        checked={field.value?.includes(item.id)}
                                        onCheckedChange={(checked) =>
                                          field.onChange(checked
                                            ? [...(field.value ?? []), item.id]
                                            : (field.value ?? []).filter(v => v !== item.id))
                                        }
                                      />
                                    </FormControl>
                                    <FormLabel className="font-normal cursor-pointer">{item.label}</FormLabel>
                                  </div>
                                  {item.id === "outros" && field.value?.includes("outros") && (
                                    <Input
                                      placeholder="Quais outros serviços?"
                                      className="mt-2 text-xs"
                                      onChange={(e) => {
                                        const desc = form.getValues("description") || "";
                                        if (!desc.includes("Outros serviços:")) {
                                          form.setValue("description", `${desc}\nOutros serviços: ${e.target.value}`.trim());
                                        } else {
                                          form.setValue("description", desc.replace(/Outros serviços: .*/, `Outros serviços: ${e.target.value}`));
                                        }
                                      }}
                                    />
                                  )}
                                </FormItem>
                              )} />
                            ))}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )} />

                      <FormField control={form.control} name="brands" render={() => (
                        <FormItem>
                          <FormLabel>Marcas atendidas</FormLabel>
                          <div className="flex flex-wrap gap-2 mt-2">
                            {BRANDS.map((brand) => (
                              <FormField key={brand} control={form.control} name="brands" render={({ field }) => {
                                const checked = (field.value ?? []).includes(brand);
                                return (
                                  <button type="button"
                                    onClick={() => field.onChange(
                                      checked
                                        ? (field.value ?? []).filter(v => v !== brand)
                                        : [...(field.value ?? []), brand]
                                    )}
                                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                                      checked
                                        ? "bg-primary/20 text-primary border-primary/40"
                                        : "bg-muted text-muted-foreground border-transparent hover:border-border"
                                    }`}>
                                    {brand}
                                  </button>
                                );
                              }} />
                            ))}
                          </div>
                        </FormItem>
                      )} />

                      <div className="flex justify-between pt-2">
                        <Button variant="outline" type="button" onClick={() => setStep(3)}>Voltar</Button>
                        <Button type="submit" disabled={createWorkshop.isPending || submitStage !== null} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                          {(createWorkshop.isPending || submitStage !== null)
                            ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />{submitLabel}</>
                            : "Ir para Pagamento →"}
                        </Button>
                      </div>
                    </>
                  )}
                </div>

              </form>
            </Form>
          )}

          {/* STEP 5: Payment */}
          {step === 5 && (
            <div className="space-y-5">

              {/* ── State: loading checkout preference ── */}
              {checkoutLoading && (
                <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Preparando link de pagamento...</p>
                </div>
              )}

              {/* ── State: error generating checkout ── */}
              {!checkoutLoading && checkoutData && !checkoutData.checkoutUrl && (
                <div className="flex flex-col items-center gap-4 py-10 text-center">
                  <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
                    <AlertCircle className="h-8 w-8 text-destructive" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <p className="font-bold text-base">Erro ao gerar o link de pagamento</p>
                    {checkoutData.errorMessage && (
                      <p className="text-sm text-destructive/80 bg-destructive/5 border border-destructive/20 rounded-lg px-4 py-2">
                        {checkoutData.errorMessage}
                      </p>
                    )}
                    <p className="text-sm text-muted-foreground pt-1">
                      Sua oficina foi salva. Acesse o painel para ativar quando o pagamento estiver configurado.
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <Button variant="outline" onClick={() => {
                      setCheckoutData(null);
                      setCheckoutLoading(true);
                      const id = checkoutData.workshopId;
                      const slug = checkoutData.workshopSlug;
                      checkoutFn({ data: { workshopId: id, returnUrl: `${window.location.origin}${window.location.pathname}?payment=success` } })
                        .then(data => {
                          if (data.checkoutUrl || data.preferenceId) {
                            setCheckoutData({ checkoutUrl: data.checkoutUrl ?? "", preferenceId: data.preferenceId, publicKey: data.publicKey, workshopId: id, workshopSlug: slug });
                          } else {
                            setCheckoutData({ checkoutUrl: "", workshopId: id, workshopSlug: slug, errorMessage: "Mercado Pago não retornou dados de pagamento." });
                          }
                        })
                        .catch((e: unknown) => setCheckoutData({ checkoutUrl: "", workshopId: id, workshopSlug: slug, errorMessage: e instanceof Error ? e.message : "Sem conexão com o servidor." }))
                        .finally(() => setCheckoutLoading(false));
                    }}>
                      Tentar novamente
                    </Button>
                    <Button onClick={() => setLocation("/painel")}>Ir ao painel</Button>
                  </div>
                </div>
              )}

              {/* ── State: payment info + pay button ── */}
              {!checkoutLoading && checkoutData?.checkoutUrl && (
                <>
                  <div className="text-center pb-1">
                    <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                      <CreditCard className="h-7 w-7 text-primary" />
                    </div>
                    <h2 className="text-xl font-bold">Finalize seu anúncio</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      O checkout abrirá aqui na página. Após o pagamento confirmado, seu anúncio vai para aprovação da equipe VoltiCar e você recebe um e-mail quando estiver no ar.
                    </p>
                  </div>

                  <div className="bg-primary/5 border border-primary/20 rounded-xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <p className="font-bold text-sm">
                          {providerTypeChoice === "servico" ? "VoltiCar — Anúncio de Serviço" : "VoltiCar — Anúncio de Oficina"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">Pagamento único · Sem renovação automática</p>
                      </div>
                      <p className="text-2xl font-extrabold text-primary">R$ 39,00</p>
                    </div>
                    <div className="border-t border-primary/10 pt-3 grid grid-cols-2 gap-y-2">
                      {[
                        "Publicação da oficina",
                        "Sem mensalidade",
                        "Perfil profissional completo",
                        "Aparece nas buscas e no mapa",
                        "Receba contatos pelo painel",
                        "Divulgação para clientes EV/híbrido",
                      ].map(item => (
                        <div key={item} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CheckCircle className="h-3 w-3 text-primary flex-shrink-0" />{item}
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button
                    className="w-full h-12 text-base font-bold bg-[#009ee3] hover:bg-[#0082c0] text-white gap-2"
                    onClick={async () => {
                      if (checkoutData.checkoutUrl) {
                        window.location.assign(checkoutData.checkoutUrl);
                        return;
                      }
                      if (checkoutData.preferenceId && checkoutData.publicKey) {
                        const { openMpCheckoutModal } = await import("@/lib/mp-checkout");
                        await openMpCheckoutModal(checkoutData.publicKey, checkoutData.preferenceId);
                      }
                    }}
                  >
                    <CreditCard className="h-4 w-4" />
                    Pagar agora
                  </Button>

                  <p className="text-xs text-center text-muted-foreground">
                    Aceitamos PIX e cartão de crédito · Não é necessário ter conta no Mercado Pago
                  </p>

                  {checkoutData.checkoutUrl && (
                    <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
                      <p className="text-xs text-muted-foreground">
                        Se a página de pagamento não abrir, copie o link abaixo e cole no navegador:
                      </p>
                      <p className="text-[11px] break-all font-mono text-muted-foreground">{checkoutData.checkoutUrl}</p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(checkoutData.checkoutUrl);
                              setLinkCopied(true);
                              setTimeout(() => setLinkCopied(false), 2500);
                            } catch {
                              toast({ title: "Copie manualmente", description: "Selecione o link acima e copie." });
                            }
                          }}
                        >
                          {linkCopied ? "Link copiado!" : "Copiar link de pagamento"}
                        </Button>
                        <Button asChild type="button" variant="outline" size="sm" className="flex-1">
                          <a href={checkoutData.checkoutUrl} target="_blank" rel="noopener noreferrer">Abrir em nova aba</a>
                        </Button>
                      </div>
                    </div>
                  )}

                  <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => setLocation("/painel")}>
                    Pagar depois no painel
                  </Button>
                </>
              )}

            </div>
          )}

        </div>}
      </div>
    </Layout>
  );
}
