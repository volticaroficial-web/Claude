import { useState, useMemo, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { VehicleReportCard } from "@/components/vehicle-report-card";
import { VehicleColorSelect } from "@/components/vehicle-color-select";
import { LegalConsentLinks } from "@/components/legal-consent-links";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Loader2, AlertCircle, Car, Mail, Lock, User,
  ArrowLeft, ArrowRight, CheckCircle, Zap, MapPin,
  Calendar, Palette, Gauge, Search, ChevronRight, ChevronDown
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  useBrands, useModelsByBrand, useVersionsByModel,
  type VehicleBrand, type VehicleModel, type VehicleVersion,
} from "@/hooks/use-garage";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const PURCHASE_YEARS = Array.from({ length: new Date().getFullYear() - 2009 }, (_, i) => new Date().getFullYear() - i);

type MainTab = "entrar" | "cadastrar";
type RegStep = "plate" | "vehicle-form" | "account";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function formatPlateInput(v: string) {
  const clean = v.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 7);
  if (clean.length > 3) return clean.slice(0, 3) + "-" + clean.slice(3);
  return clean;
}

type PlateData = {
  plate: string;
  brand: string | null;
  model: string | null;
  yearManufacture: string | null;
  yearModel: string | null;
  year: string | null;
  color: string | null;
  fuel: string | null;
  vehicleType: string | null;
  city: string | null;
  state: string | null;
};

export default function GaragemAuth() {
  const { login, register, user } = useAuth();
  const [, navigate] = useLocation();
  const search = useSearch();

  useEffect(() => {
    if (user) navigate("/garagem");
  }, [user]);
  const initialTab: MainTab = new URLSearchParams(search).get("tab") === "register" ? "cadastrar" : "entrar";

  const [tab, setTab] = useState<MainTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ── Login
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // ── Forgot password
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotDevLink, setForgotDevLink] = useState("");

  // ── Register
  const [regStep, setRegStep] = useState<RegStep>("plate");
  const [plateInput, setPlateInput] = useState("");
  const [plateLoading, setPlateLoading] = useState(false);

  // Vehicle form fields (pre-filled from API, editable)
  const [vBrand, setVBrand] = useState("");
  const [vModel, setVModel] = useState("");
  const [vYear, setVYear] = useState("");
  const [vPurchaseYear, setVPurchaseYear] = useState("");
  const [vColor, setVColor] = useState("");
  const [vFuel, setVFuel] = useState("");
  const [vKm, setVKm] = useState("");
  const [vNickname, setVNickname] = useState("");
  const [vVersionId, setVVersionId] = useState<number | undefined>(undefined);
  const [hasPlateData, setHasPlateData] = useState(false);

  // Catalog-driven manual selection (when no plate data)
  type CatStep = "brand" | "model" | "version";
  const [catStep, setCatStep] = useState<CatStep>("brand");
  const [catBrandQ, setCatBrandQ] = useState("");
  const [catModelQ, setCatModelQ] = useState("");
  const [catSelBrand, setCatSelBrand] = useState<VehicleBrand | null>(null);
  const [catSelModel, setCatSelModel] = useState<VehicleModel | null>(null);

  const { data: catBrands, isLoading: catBrandsLoading } = useBrands();
  const { data: catModels, isLoading: catModelsLoading } = useModelsByBrand(catSelBrand?.id ?? null);
  const { data: catVersions, isLoading: catVersionsLoading } = useVersionsByModel(catSelModel?.id ?? null);

  const filteredCatBrands = useMemo(
    () => catBrands?.filter((b) => b.name.toLowerCase().includes(catBrandQ.toLowerCase())) ?? [],
    [catBrands, catBrandQ]
  );
  const filteredCatModels = useMemo(
    () => catModels?.filter((m) => m.name.toLowerCase().includes(catModelQ.toLowerCase())) ?? [],
    [catModels, catModelQ]
  );

  function resetCatalogSelection() {
    setCatStep("brand");
    setCatBrandQ("");
    setCatModelQ("");
    setCatSelBrand(null);
    setCatSelModel(null);
    setVBrand(""); setVModel(""); setVYear(""); setVFuel(""); setVPurchaseYear("");
    setVVersionId(undefined);
  }

  // Account form
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPassword2, setRegPassword2] = useState("");

  function switchTab(t: MainTab) {
    setTab(t);
    setError("");
    setForgotMode(false);
    setForgotSent(false);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(loginEmail, loginPassword);
      navigate("/garagem");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao fazer login");
    } finally { setLoading(false); }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const r = await fetch(`${BASE}/api/auth/forgot-password`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await r.json().catch(() => ({})) as { devResetLink?: string };
      setForgotSent(true);
      if (data.devResetLink) setForgotDevLink(data.devResetLink);
    } catch { setError("Não foi possível enviar o e-mail."); }
    finally { setLoading(false); }
  }

  async function handlePlateLookup() {
    const clean = plateInput.replace(/[^A-Z0-9]/gi, "").toUpperCase();
    if (clean.length < 7) return;
    setPlateLoading(true);
    setError("");
    try {
      const r = await fetch(`${BASE}/api/garage/plate/${clean}`);
      if (r.ok) {
        const d = await r.json() as PlateData;
        setHasPlateData(true);
        setVBrand(d.brand ?? "");
        setVModel(d.model ?? "");
        setVYear(d.yearManufacture ?? d.year ?? "");
        setVPurchaseYear(d.yearManufacture ?? d.year ?? "");
        setVColor(d.color ?? "");
        setVFuel(d.fuel ?? "");
      } else {
        setHasPlateData(false);
        setVBrand(""); setVModel(""); setVYear(""); setVColor(""); setVFuel("");
      }
    } catch {
      setHasPlateData(false);
    } finally {
      setPlateLoading(false);
      setRegStep("vehicle-form");
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (regPassword !== regPassword2) { setError("As senhas não coincidem"); return; }
    if (!regPassword) { setError("Informe uma senha"); return; }
    setLoading(true);
    try {
      await register(regName, regEmail, regPassword);

      // Create vehicle directly via API (user is now logged in)
      const cleanPlate = plateInput.replace(/[^A-Z0-9]/gi, "").toUpperCase();
      if (cleanPlate.length >= 7 || vBrand || vModel) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        await fetch(`${BASE}/api/garage/vehicles/from-plate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          credentials: "include",
          body: JSON.stringify({
            licensePlate: cleanPlate || null,
            brandText: vBrand || null,
            modelText: vModel || null,
            yearText: vYear || null,
            color: vColor || null,
            fuel: vFuel || null,
            currentKm: vKm ? Number(vKm) : 0,
            nickname: vNickname || null,
            versionId: vVersionId ?? null,
            purchaseYear: vPurchaseYear ? Number(vPurchaseYear) : null,
          }),
        });
      }

      navigate("/garagem");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar conta");
    } finally { setLoading(false); }
  }

  const stepIndex: Record<RegStep, number> = { "plate": 0, "vehicle-form": 1, "account": 2 };
  const steps = [
    { id: "plate" as RegStep, label: "Placa" },
    { id: "vehicle-form" as RegStep, label: "Veículo" },
    { id: "account" as RegStep, label: "Sua conta" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4 py-12">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4 border border-primary/20">
            <Car className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-foreground text-2xl font-bold">Minha Garagem</h1>
          <p className="text-muted-foreground text-sm mt-1">VoltiCar · Gestão de veículos elétricos</p>
        </div>

        {/* Tabs */}
        <div className="flex bg-muted rounded-xl p-1 mb-6">
          {(["cadastrar", "entrar"] as MainTab[]).map((t) => (
            <button key={t} onClick={() => switchTab(t)}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${tab === t ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              {t === "cadastrar" ? "Criar conta" : "Entrar"}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">

          {/* ── LOGIN ── */}
          {tab === "entrar" && (
            <motion.div key="entrar" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
              {forgotSent ? (
                <div className="space-y-4">
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 text-center">
                    <p className="text-emerald-400 font-semibold text-sm mb-1">✓ Link enviado!</p>
                    <p className="text-muted-foreground text-xs">Se o e-mail estiver cadastrado, você receberá um link de redefinição.</p>
                  </div>
                  {forgotDevLink && (
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                      <p className="text-amber-400 text-xs font-semibold mb-1">🔧 Dev — link:</p>
                      <a href={forgotDevLink} className="text-blue-400 text-xs break-all hover:underline">{forgotDevLink}</a>
                    </div>
                  )}
                  <Button variant="ghost" className="w-full" onClick={() => { setForgotSent(false); setForgotMode(false); }}>
                    <ArrowLeft className="w-4 h-4 mr-2" /> Voltar ao login
                  </Button>
                </div>
              ) : forgotMode ? (
                <form onSubmit={handleForgot} className="space-y-4">
                  <button type="button" onClick={() => { setForgotMode(false); setError(""); }} className="flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground mb-2">
                    <ArrowLeft className="w-3.5 h-3.5" /> Voltar
                  </button>
                  <div>
                    <p className="text-foreground font-semibold mb-1">Esqueci minha senha</p>
                    <p className="text-muted-foreground text-sm mb-3">Informe seu e-mail para receber um link de redefinição.</p>
                  </div>
                  {error && <Alert className="border-red-500/30 bg-red-500/10"><AlertCircle className="h-4 w-4 text-red-400" /><AlertDescription className="text-red-400">{error}</AlertDescription></Alert>}
                  <div>
                    <Label className="text-muted-foreground text-sm">Seu e-mail</Label>
                    <div className="relative mt-1">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input type="email" placeholder="seu@email.com" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} className="pl-9 text-foreground" required />
                    </div>
                  </div>
                  <Button type="submit" disabled={loading} className="w-full h-12 font-semibold">
                    {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Enviando...</> : "Enviar link"}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  {error && <Alert className="border-red-500/30 bg-red-500/10"><AlertCircle className="h-4 w-4 text-red-400" /><AlertDescription className="text-red-400">{error}</AlertDescription></Alert>}
                  <div>
                    <Label className="text-muted-foreground text-sm">E-mail</Label>
                    <div className="relative mt-1">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input type="email" placeholder="seu@email.com" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="pl-9 text-foreground" required autoComplete="email" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <Label className="text-muted-foreground text-sm">Senha</Label>
                      <button type="button" onClick={() => { setForgotMode(true); setForgotEmail(loginEmail); setError(""); }} className="text-blue-400 text-xs hover:underline">
                        Esqueci minha senha
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input type="password" placeholder="••••••••" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="pl-9 text-foreground" required autoComplete="current-password" />
                    </div>
                  </div>
                  <Button type="submit" disabled={loading} className="w-full h-12 font-semibold text-base mt-2">
                    {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Entrando...</> : "Entrar na Garagem"}
                  </Button>
                </form>
              )}
            </motion.div>
          )}

          {/* ── REGISTER ── */}
          {tab === "cadastrar" && (
            <motion.div key="cadastrar" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>

              {/* Step indicator */}
              <div className="flex items-center mb-6">
                {steps.map((s, i) => (
                  <div key={s.id} className="flex items-center flex-1">
                    <div className="flex flex-col items-center gap-1 flex-1">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        regStep === s.id ? "bg-primary text-primary-foreground scale-110"
                          : stepIndex[regStep] > i ? "bg-blue-500/30 text-blue-400"
                          : "bg-muted text-muted-foreground"}`}>
                        {stepIndex[regStep] > i ? <CheckCircle className="w-4 h-4" /> : i + 1}
                      </div>
                      <span className={`text-[10px] font-medium whitespace-nowrap ${regStep === s.id ? "text-foreground" : "text-muted-foreground"}`}>{s.label}</span>
                    </div>
                    {i < steps.length - 1 && <div className={`h-px flex-1 mb-4 mx-1 transition-all ${stepIndex[regStep] > i ? "bg-blue-500/50" : "bg-border"}`} />}
                  </div>
                ))}
              </div>

              <AnimatePresence mode="wait">

                {/* STEP 1: Plate */}
                {regStep === "plate" && (
                  <motion.div key="plate" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5">
                    <div>
                      <p className="text-foreground font-semibold text-lg mb-1">Qual é a placa do seu veículo?</p>
                      <p className="text-muted-foreground text-sm">Buscamos as informações automaticamente na base nacional.</p>
                    </div>
                    <div className="relative">
                      <div className="absolute left-0 top-0 bottom-0 w-12 bg-blue-600 rounded-l-xl flex items-center justify-center">
                        <span className="text-white font-black text-xs">BR</span>
                      </div>
                      <Input
                        placeholder="ABC1D23"
                        value={plateInput}
                        onChange={(e) => setPlateInput(formatPlateInput(e.target.value))}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handlePlateLookup(); } }}
                        className="pl-14 pr-4 text-foreground tracking-widest font-black text-center text-xl h-14 rounded-xl border-2 uppercase"
                        maxLength={8} autoComplete="off" spellCheck={false}
                      />
                    </div>
                    <Button onClick={handlePlateLookup}
                      disabled={plateLoading || plateInput.replace(/[^A-Z0-9]/gi, "").length < 7}
                      className="w-full h-12 font-semibold">
                      {plateLoading
                        ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Consultando placa...</>
                        : <>Buscar veículo <ArrowRight className="w-4 h-4 ml-2" /></>}
                    </Button>
                    <button type="button" onClick={() => { setHasPlateData(false); setVBrand(""); setVModel(""); setVYear(""); setVColor(""); setVFuel(""); setRegStep("vehicle-form"); }}
                      className="w-full text-muted-foreground text-sm py-1 hover:text-foreground transition-colors">
                      Cadastrar sem placa por enquanto
                    </button>
                  </motion.div>
                )}

                {/* STEP 2: Vehicle form — pre-filled + KM */}
                {regStep === "vehicle-form" && (
                  <motion.div key="vehicle-form" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
                    <button type="button" onClick={() => { setRegStep("plate"); setError(""); }}
                      className="flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground">
                      <ArrowLeft className="w-3.5 h-3.5" /> Alterar placa
                    </button>

                    {hasPlateData ? (
                      <div>
                        <p className="text-foreground font-semibold text-lg mb-0.5">Veículo encontrado ✓</p>
                        <p className="text-muted-foreground text-sm">Verifique os dados e adicione a quilometragem atual.</p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-foreground font-semibold text-lg mb-0.5">Dados do veículo</p>
                        <p className="text-muted-foreground text-sm">Preencha as informações do seu veículo.</p>
                      </div>
                    )}

                    {/* Plate badge if present */}
                    {plateInput.replace(/[^A-Z0-9]/gi, "").length >= 7 && (
                      <div className="flex items-center gap-2 bg-blue-600 rounded-lg px-3 py-2 w-fit">
                        <span className="text-white/70 text-xs font-bold">BR</span>
                        <span className="text-white font-black tracking-widest text-sm">
                          {plateInput.replace(/[^A-Z0-9]/gi, "").toUpperCase()}
                        </span>
                      </div>
                    )}

                    {/* Marca + Modelo — read-only, vindos da placa */}
                    {(vBrand || vModel) ? (
                      <div className="bg-muted/60 border border-border/50 rounded-xl px-4 py-3 space-y-1">
                        <div className="flex items-center gap-2">
                          <Car className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                          <span className="text-foreground font-bold text-base leading-tight">
                            {[vBrand, vModel].filter(Boolean).join(" ").toUpperCase()}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 ml-5">
                          {vYear && <span className="text-muted-foreground text-xs flex items-center gap-1"><Calendar className="w-3 h-3" />{vYear}</span>}
                          {vColor && <span className="text-muted-foreground text-xs flex items-center gap-1"><Palette className="w-3 h-3" />{vColor}</span>}
                          {vFuel && <span className="text-muted-foreground text-xs flex items-center gap-1"><Zap className="w-3 h-3 text-yellow-400" />{vFuel}</span>}
                        </div>
                        <p className="text-muted-foreground/60 text-[10px] ml-5 mt-0.5">Dados da consulta de placa — não editáveis</p>
                      </div>
                    ) : (
                      /* Sem placa — seleção pelo catálogo */
                      <div className="space-y-3">
                        {/* Breadcrumb do catálogo */}
                        {(catSelBrand || catSelModel) && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button onClick={resetCatalogSelection}
                              className="text-blue-400 text-xs hover:text-blue-300 font-medium">Marcas</button>
                            {catSelBrand && (
                              <>
                                <ChevronRight className="w-3 h-3 text-muted-foreground/50" />
                                <button
                                  onClick={() => { setCatSelModel(null); setCatModelQ(""); setCatStep("model"); }}
                                  className={`text-xs font-medium ${catSelModel ? "text-blue-400 hover:text-blue-300" : "text-foreground"}`}
                                >{catSelBrand.name}</button>
                              </>
                            )}
                            {catSelModel && (
                              <>
                                <ChevronRight className="w-3 h-3 text-muted-foreground/50" />
                                <span className="text-foreground text-xs font-medium">{catSelModel.name}</span>
                              </>
                            )}
                          </div>
                        )}

                        {/* BRAND step */}
                        {catStep === "brand" && (
                          <div>
                            <div className="relative mb-3">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/60" />
                              <Input
                                placeholder="Buscar marca... ex: BYD, Toyota"
                                value={catBrandQ}
                                onChange={(e) => setCatBrandQ(e.target.value)}
                                className="pl-9 h-9 text-sm"
                              />
                            </div>
                            {catBrandsLoading ? (
                              <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 text-blue-400 animate-spin" /></div>
                            ) : filteredCatBrands.length === 0 ? (
                              <p className="text-muted-foreground text-sm text-center py-4">Nenhuma marca encontrada</p>
                            ) : (
                              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                                {filteredCatBrands.map((brand) => (
                                  <button key={brand.id}
                                    onClick={() => { setCatSelBrand(brand); setCatModelQ(""); setCatStep("model"); }}
                                    className="p-3 bg-muted/60 hover:bg-muted border border-border/50 hover:border-blue-500/40 rounded-xl text-left transition-all group">
                                    <p className="text-foreground text-sm font-medium group-hover:text-blue-400">{brand.name}</p>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* MODEL step */}
                        {catStep === "model" && catSelBrand && (
                          <div>
                            <div className="relative mb-3">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/60" />
                              <Input
                                placeholder={`Modelo ${catSelBrand.name}...`}
                                value={catModelQ}
                                onChange={(e) => setCatModelQ(e.target.value)}
                                className="pl-9 h-9 text-sm"
                              />
                            </div>
                            {catModelsLoading ? (
                              <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 text-blue-400 animate-spin" /></div>
                            ) : filteredCatModels.length === 0 ? (
                              <p className="text-muted-foreground text-sm text-center py-4">Nenhum modelo encontrado</p>
                            ) : (
                              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                {filteredCatModels.map((model) => (
                                  <button key={model.id}
                                    onClick={() => { setCatSelModel(model); setCatStep("version"); }}
                                    className="w-full flex items-center gap-3 p-3 bg-muted/60 hover:bg-muted border border-border/50 hover:border-blue-500/40 rounded-xl transition-all group">
                                    {model.imageUrl && <img src={model.imageUrl} alt={model.name} className="w-12 h-8 object-cover rounded-lg shrink-0" />}
                                    <div className="text-left flex-1 min-w-0">
                                      <p className="text-foreground text-sm font-medium group-hover:text-blue-400 truncate">{model.name}</p>
                                      <p className="text-muted-foreground text-[10px]">{model.type === "eletrico" ? "⚡ Elétrico" : model.type === "hibrido" ? "🔋 Híbrido" : "🔌 Plug-in"}</p>
                                    </div>
                                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0" />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* VERSION step */}
                        {catStep === "version" && catSelModel && (
                          <div>
                            <p className="text-muted-foreground text-xs mb-3">Selecione o ano/versão do <strong className="text-foreground">{catSelModel.name}</strong></p>
                            {catVersionsLoading ? (
                              <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 text-blue-400 animate-spin" /></div>
                            ) : (catVersions ?? []).length === 0 ? (
                              <p className="text-muted-foreground text-sm text-center py-4">Nenhuma versão cadastrada</p>
                            ) : (
                              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                {(catVersions ?? []).map((v: VehicleVersion) => (
                                  <button key={v.id}
                                    onClick={() => {
                                      setVBrand(catSelBrand?.name ?? "");
                                      setVModel(catSelModel.name);
                                      setVYear(String(v.year));
                                      setVFuel(catSelModel.type === "eletrico" ? "Elétrico" : catSelModel.type === "hibrido" ? "Híbrido" : "Plug-in");
                                      setVVersionId(v.id);
                                      setCatStep("brand");
                                    }}
                                    className="w-full text-left p-3 bg-muted/60 hover:bg-blue-500/10 border border-border/50 hover:border-blue-500/40 rounded-xl transition-all group">
                                    <p className="text-foreground text-sm font-medium group-hover:text-blue-400">{v.year} · {v.name}</p>
                                    <div className="flex gap-3 mt-0.5">
                                      {v.batteryKwh && <span className="text-muted-foreground text-[10px]">🔋 {v.batteryKwh} kWh</span>}
                                      {v.rangeKm && <span className="text-muted-foreground text-[10px]">📍 {v.rangeKm} km</span>}
                                      {v.motorHp && <span className="text-muted-foreground text-[10px]">⚡ {v.motorHp} cv</span>}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Confirmed selection */}
                        {vBrand && vModel && vYear && (
                          <div className="flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded-xl px-3 py-2.5">
                            <CheckCircle className="w-4 h-4 text-blue-400 shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-foreground text-sm font-semibold">{vBrand} {vModel} {vYear}</p>
                              {vFuel && <p className="text-muted-foreground text-xs">{vFuel}</p>}
                            </div>
                            <button onClick={resetCatalogSelection} className="text-muted-foreground hover:text-foreground text-xs">Alterar</button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Color — always visible */}
                    <div>
                      <Label className="text-muted-foreground text-xs flex items-center gap-1 mb-2">
                        <Palette className="w-3 h-3" /> Cor <span className="text-muted-foreground/50">(opcional)</span>
                      </Label>
                      <VehicleColorSelect value={vColor} onChange={setVColor} />
                    </div>
                    {/* Purchase Year — always visible */}
                    <div>
                      <Label className="text-muted-foreground text-xs flex items-center gap-1 mb-2">
                        <Calendar className="w-3 h-3" /> Ano de compra <span className="text-muted-foreground/50">(opcional)</span>
                      </Label>
                      <Select value={vPurchaseYear} onValueChange={setVPurchaseYear}>
                        <SelectTrigger className="h-9 text-sm text-foreground">
                          <SelectValue placeholder="Selecione o ano" />
                        </SelectTrigger>
                        <SelectContent>
                          {PURCHASE_YEARS.map((y) => (
                            <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Histórico Veicular CTA — só quando placa encontrada */}
                    {hasPlateData && plateInput.replace(/[^A-Z0-9]/gi, "").length >= 7 && (
                      <VehicleReportCard
                        plate={plateInput.replace(/[^A-Z0-9]/gi, "").toUpperCase()}
                        context="auth"
                        prefilledEmail=""
                      />
                    )}

                    {/* KM — key field, highlighted */}
                    <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-3">
                      <Label className="text-blue-400 text-xs font-semibold flex items-center gap-1 mb-1.5">
                        <Gauge className="w-3.5 h-3.5" /> Quilometragem atual
                      </Label>
                      <div className="relative">
                        <Input value={vKm} onChange={(e) => setVKm(e.target.value.replace(/\D/g, ""))}
                          placeholder="Ex: 12500" type="text" inputMode="numeric"
                          className="text-foreground font-semibold pr-10 h-10" />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">km</span>
                      </div>
                    </div>

                    <div>
                      <Label className="text-muted-foreground text-xs flex items-center gap-1 mb-1">
                        <Car className="w-3 h-3" /> Apelido <span className="text-muted-foreground/60">(opcional)</span>
                      </Label>
                      <Input value={vNickname} onChange={(e) => setVNickname(e.target.value)}
                        placeholder='Ex: "Meu BYD"' className="text-foreground h-9 text-sm" />
                    </div>

                    <Button
                      onClick={() => {
                        setError("");
                        setRegStep("account");
                      }}
                      className="w-full h-12 font-semibold"
                    >
                      Continuar <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </motion.div>
                )}

                {/* STEP 3: Account */}
                {regStep === "account" && (
                  <motion.form key="account" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                    onSubmit={handleRegister} className="space-y-4">
                    <button type="button" onClick={() => { setRegStep("vehicle-form"); setError(""); }}
                      className="flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground mb-1">
                      <ArrowLeft className="w-3.5 h-3.5" /> Voltar
                    </button>

                    {/* Vehicle summary */}
                    {(vBrand || vModel) && (
                      <div className="flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded-xl px-3 py-2.5">
                        <Car className="w-4 h-4 text-blue-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-blue-400 text-xs font-semibold truncate">{vBrand} {vModel}</p>
                          <p className="text-muted-foreground text-xs">
                            {[plateInput.replace(/[^A-Z0-9]/gi,"").toUpperCase() || null, vYear, vKm ? `${Number(vKm).toLocaleString("pt-BR")} km` : null].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                      </div>
                    )}

                    {error && <Alert className="border-red-500/30 bg-red-500/10"><AlertCircle className="h-4 w-4 text-red-400" /><AlertDescription className="text-red-400">{error}</AlertDescription></Alert>}

                    <div>
                      <Label className="text-muted-foreground text-sm">Seu nome</Label>
                      <div className="relative mt-1">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input placeholder="João Silva" value={regName} onChange={(e) => setRegName(e.target.value)} className="pl-9 text-foreground" required autoComplete="name" />
                      </div>
                    </div>
                    <div>
                      <Label className="text-muted-foreground text-sm">E-mail</Label>
                      <div className="relative mt-1">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input type="email" placeholder="seu@email.com" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} className="pl-9 text-foreground" required autoComplete="email" />
                      </div>
                    </div>
                    <div>
                      <Label className="text-muted-foreground text-sm">Senha</Label>
                      <div className="relative mt-1">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input type="password" placeholder="Sua senha" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} className="pl-9 text-foreground" required autoComplete="new-password" />
                      </div>
                    </div>
                    <div>
                      <Label className="text-muted-foreground text-sm">Confirmar senha</Label>
                      <div className="relative mt-1">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input type="password" placeholder="Repita a senha" value={regPassword2} onChange={(e) => setRegPassword2(e.target.value)} className="pl-9 text-foreground" required autoComplete="new-password" />
                      </div>
                    </div>
                    <Button type="submit" disabled={loading} className="w-full h-12 font-semibold text-base">
                      {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Criando conta...</> : "Criar conta gratuita"}
                    </Button>
                    <p className="text-center text-xs text-muted-foreground">
                      <LegalConsentLinks />
                    </p>
                  </motion.form>
                )}

              </AnimatePresence>
            </motion.div>
          )}

        </AnimatePresence>

        <p className="text-center text-xs text-muted-foreground mt-8">
          <button onClick={() => navigate("/")} className="hover:text-foreground underline-offset-4 hover:underline">
            Voltar ao Marketplace
          </button>
        </p>
      </motion.div>
    </div>
  );
}
