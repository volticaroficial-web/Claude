import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, AlertCircle, CheckCircle, Eye, EyeOff, ChevronLeft } from "lucide-react";
import { FieldError } from "@/components/field-error";
import { motion, AnimatePresence } from "framer-motion";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
type Tab = "entrar" | "cadastrar" | "esqueci";

export default function Entrar() {
  const { login, register, user } = useAuth();
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const returnTo = params.get("returnTo") ?? null;
  const justVerified = params.get("verified") === "1";
  const initialTab: Tab = params.get("tab") === "cadastrar" ? "cadastrar" : "entrar";

  const [tab, setTab] = useState<Tab>(initialTab);

  useEffect(() => {
    if (!user) return;
    // Login único: returnTo SEMPRE vence — independente do papel do usuário.
    if (returnTo) { navigate(returnTo); return; }
    if (user.role === "admin") { navigate("/admin"); return; }
    navigate("/meu-painel");
  }, [user]);

  // --- Login ---
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginErrors, setLoginErrors] = useState<Record<string, string>>({});
  const [loginServerError, setLoginServerError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [showLoginPw, setShowLoginPw] = useState(false);

  function clearLoginErr(field: string) {
    setLoginErrors((p) => { const n = { ...p }; delete n[field]; return n; });
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginServerError("");
    const errs: Record<string, string> = {};
    if (!loginEmail.trim()) errs["email"] = "Informe seu e-mail";
    if (!loginPassword.trim()) errs["password"] = "Informe sua senha";
    if (Object.keys(errs).length) { setLoginErrors(errs); return; }
    setLoginLoading(true);
    try {
      await login(loginEmail, loginPassword);
    } catch (err) {
      setLoginServerError(err instanceof Error ? err.message : "Erro ao fazer login");
    } finally {
      setLoginLoading(false);
    }
  }

  // --- Register ---
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [regErrors, setRegErrors] = useState<Record<string, string>>({});
  const [regServerError, setRegServerError] = useState("");
  const [regLoading, setRegLoading] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regSuccess, setRegSuccess] = useState(false);
  const [devVerifyLink, setDevVerifyLink] = useState<string | null>(null);

  function clearRegErr(field: string) {
    setRegErrors((p) => { const n = { ...p }; delete n[field]; return n; });
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setRegServerError("");
    const errs: Record<string, string> = {};
    if (!regName.trim()) errs["name"] = "Informe seu nome";
    if (!regEmail.trim()) errs["email"] = "Informe seu e-mail";
    if (!regPassword) errs["password"] = "Informe uma senha";
    if (!regConfirm) errs["confirm"] = "Confirme sua senha";
    else if (regConfirm !== regPassword) errs["confirm"] = "As senhas não coincidem";
    if (Object.keys(errs).length) { setRegErrors(errs); return; }
    setRegLoading(true);
    try {
      const result = await register(regName, regEmail, regPassword, "user");
      if (result.devVerifyLink) setDevVerifyLink(result.devVerifyLink);
      setRegSuccess(true);
    } catch (err) {
      setRegServerError(err instanceof Error ? err.message : "Erro ao criar conta");
    } finally {
      setRegLoading(false);
    }
  }

  // --- Forgot password ---
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [devResetLink, setDevResetLink] = useState<string | null>(null);

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setForgotError("");
    if (!forgotEmail.trim()) { setForgotError("Informe seu e-mail"); return; }
    setForgotLoading(true);
    try {
      const r = await fetch(`${BASE}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await r.json().catch(() => ({}));
      setForgotSuccess(true);
      if ((data as { devResetLink?: string }).devResetLink) setDevResetLink((data as { devResetLink?: string }).devResetLink!);
    } catch {
      setForgotError("Erro ao enviar. Tente novamente.");
    } finally {
      setForgotLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <a href="/classificados">
            <img src="/logo-voltcar.png" alt="VoltiCar" className="h-20 object-contain" />
          </a>
        </div>

        {justVerified && (
          <Alert className="mb-4 border-green-200 bg-green-50 text-green-800">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription>E-mail verificado com sucesso! Agora faça login.</AlertDescription>
          </Alert>
        )}

        <div className="bg-card border rounded-2xl shadow-lg overflow-hidden">
          {tab !== "esqueci" && (
            <div className="flex border-b">
              {(["entrar", "cadastrar"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`flex-1 py-3.5 text-sm font-semibold transition-colors ${
                    tab === t
                      ? "text-primary border-b-2 border-primary bg-primary/5"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t === "entrar" ? "Entrar" : "Criar conta"}
                </button>
              ))}
            </div>
          )}

          <div className="p-6">
            <AnimatePresence mode="wait">
              {tab === "entrar" && (
                <motion.div
                  key="entrar"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.15 }}
                >
                  <form onSubmit={handleLogin} className="space-y-4">
                    {loginServerError && (
                      <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>{loginServerError}</AlertDescription>
                      </Alert>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="login-email">E-mail</Label>
                      <Input
                        id="login-email"
                        type="email"
                        placeholder="seu@email.com"
                        value={loginEmail}
                        onChange={(e) => { setLoginEmail(e.target.value); clearLoginErr("email"); }}
                        className={loginErrors["email"] ? "border-destructive" : ""}
                        autoComplete="email"
                      />
                      <FieldError error={loginErrors["email"]} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="login-password">Senha</Label>
                      <div className="relative">
                        <Input
                          id="login-password"
                          type={showLoginPw ? "text" : "password"}
                          placeholder="••••••••"
                          value={loginPassword}
                          onChange={(e) => { setLoginPassword(e.target.value); clearLoginErr("password"); }}
                          className={`pr-10 ${loginErrors["password"] ? "border-destructive" : ""}`}
                          autoComplete="current-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPw((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          tabIndex={-1}
                        >
                          {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <FieldError error={loginErrors["password"]} />
                    </div>
                    <Button type="submit" className="w-full" disabled={loginLoading}>
                      {loginLoading
                        ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Entrando...</>
                        : "Entrar"}
                    </Button>
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => setTab("esqueci")}
                        className="text-sm text-muted-foreground hover:text-primary transition-colors"
                      >
                        Esqueceu a senha?
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}

              {tab === "cadastrar" && (
                <motion.div
                  key="cadastrar"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.15 }}
                >
                  {regSuccess ? (
                    <div className="text-center space-y-3 py-4">
                      <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                        <CheckCircle className="h-6 w-6 text-green-600" />
                      </div>
                      <h3 className="font-semibold text-lg">Conta criada!</h3>
                      <p className="text-sm text-muted-foreground">
                        Enviamos um e-mail de verificação. Verifique sua caixa de entrada para ativar sua conta.
                      </p>
                      {devVerifyLink && (
                        <Alert className="text-left border-amber-200 bg-amber-50">
                          <AlertDescription className="text-xs text-amber-800 break-all">
                            <span className="font-semibold">Dev — link de verificação:</span>{" "}
                            <a href={devVerifyLink} className="underline">{devVerifyLink}</a>
                          </AlertDescription>
                        </Alert>
                      )}
                      <Button variant="outline" className="w-full mt-2" onClick={() => setTab("entrar")}>
                        Fazer login
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleRegister} className="space-y-4">
                      {regServerError && (
                        <Alert variant="destructive">
                          <AlertCircle className="h-4 w-4" />
                          <AlertDescription>{regServerError}</AlertDescription>
                        </Alert>
                      )}
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-name">Nome completo</Label>
                        <Input
                          id="reg-name"
                          type="text"
                          placeholder="Seu nome"
                          value={regName}
                          onChange={(e) => { setRegName(e.target.value); clearRegErr("name"); }}
                          className={regErrors["name"] ? "border-destructive" : ""}
                          autoComplete="name"
                        />
                        <FieldError error={regErrors["name"]} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-email">E-mail</Label>
                        <Input
                          id="reg-email"
                          type="email"
                          placeholder="seu@email.com"
                          value={regEmail}
                          onChange={(e) => { setRegEmail(e.target.value); clearRegErr("email"); }}
                          className={regErrors["email"] ? "border-destructive" : ""}
                          autoComplete="email"
                        />
                        <FieldError error={regErrors["email"]} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-password">Senha</Label>
                        <div className="relative">
                          <Input
                            id="reg-password"
                            type={showRegPw ? "text" : "password"}
                            placeholder="Sua senha"
                            value={regPassword}
                            onChange={(e) => { setRegPassword(e.target.value); clearRegErr("password"); clearRegErr("confirm"); }}
                            className={`pr-10 ${regErrors["password"] ? "border-destructive" : ""}`}
                            autoComplete="new-password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPw((p) => !p)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                            tabIndex={-1}
                          >
                            {showRegPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <FieldError error={regErrors["password"]} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-confirm">Confirmar senha</Label>
                        <div className="relative">
                          <Input
                            id="reg-confirm"
                            type={showRegConfirm ? "text" : "password"}
                            placeholder="Digite a senha novamente"
                            value={regConfirm}
                            onChange={(e) => { setRegConfirm(e.target.value); clearRegErr("confirm"); }}
                            className={`pr-10 ${regErrors["confirm"] ? "border-destructive" : ""}`}
                            autoComplete="new-password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegConfirm((p) => !p)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                            tabIndex={-1}
                          >
                            {showRegConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <FieldError error={regErrors["confirm"]} />
                      </div>
                      <Button type="submit" className="w-full" disabled={regLoading}>
                        {regLoading
                          ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Criando conta...</>
                          : "Criar conta grátis"}
                      </Button>
                      <p className="text-center text-xs text-muted-foreground">
                        Ao criar uma conta você concorda com nossos{" "}
                        <a href="/" className="underline hover:text-primary">Termos de Uso</a>
                      </p>
                    </form>
                  )}
                </motion.div>
              )}

              {tab === "esqueci" && (
                <motion.div
                  key="esqueci"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.15 }}
                >
                  <button
                    onClick={() => setTab("entrar")}
                    className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Voltar ao login
                  </button>
                  <h3 className="font-semibold text-base mb-1">Recuperar senha</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Digite seu e-mail e enviaremos um link para redefinir sua senha.
                  </p>
                  {forgotSuccess ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-lg p-3 text-sm">
                        <CheckCircle className="h-4 w-4 flex-shrink-0" />
                        <span>Link enviado! Verifique seu e-mail.</span>
                      </div>
                      {devResetLink && (
                        <Alert className="border-amber-200 bg-amber-50">
                          <AlertDescription className="text-xs text-amber-800 break-all">
                            <span className="font-semibold">Dev — link de reset:</span>{" "}
                            <a href={devResetLink} className="underline">{devResetLink}</a>
                          </AlertDescription>
                        </Alert>
                      )}
                      <Button variant="outline" className="w-full" onClick={() => setTab("entrar")}>
                        Voltar ao login
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleForgot} className="space-y-4">
                      {forgotError && (
                        <Alert variant="destructive">
                          <AlertCircle className="h-4 w-4" />
                          <AlertDescription>{forgotError}</AlertDescription>
                        </Alert>
                      )}
                      <div className="space-y-1.5">
                        <Label htmlFor="forgot-email">E-mail</Label>
                        <Input
                          id="forgot-email"
                          type="email"
                          placeholder="seu@email.com"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          autoComplete="email"
                        />
                      </div>
                      <Button type="submit" className="w-full" disabled={forgotLoading}>
                        {forgotLoading
                          ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Enviando...</>
                          : "Enviar link de recuperação"}
                      </Button>
                    </form>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="mt-4 text-center text-sm text-muted-foreground">
          <span>É dono de uma oficina? </span>
          <a href="/entrar?returnTo=/painel" className="text-primary hover:underline font-medium">
            Área da Oficina
          </a>
        </div>


        <p className="text-center text-xs text-muted-foreground mt-4">
          © {new Date().getFullYear()} VoltiCar. Todos os direitos reservados.
        </p>
      </div>
    </div>
  );
}
