import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { FieldError } from "@/components/field-error";

export default function Login() {
  const { login } = useAuth();
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const justVerified = params.get("verified") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  function clearError(field: string) {
    setErrors((e) => { const n = { ...e }; delete n[field]; return n; });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError("");
    const newErrors: Record<string, string> = {};
    if (!email.trim()) newErrors["email"] = "Informe seu e-mail";
    if (!password.trim()) newErrors["password"] = "Informe sua senha";
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setLoading(true);
    try {
      await login(email, password);
      const meRes = await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/auth/me`, { credentials: "include" });
      const me = await meRes.json() as { role?: string };
      navigate(me.role === "admin" ? "/admin" : "/meu-painel");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Erro ao fazer login");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <a href="/">
            <img src="/logo-voltcar.png" alt="VoltiCar" className="h-20 object-contain" />
          </a>
        </div>

        {justVerified && (
          <Alert className="mb-4 border-green-200 bg-green-50 text-green-800">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription>E-mail verificado com sucesso! Agora faça login.</AlertDescription>
          </Alert>
        )}

        <Card className="border shadow-lg">
          <CardHeader className="text-center pb-4">
            <CardTitle className="text-2xl font-bold">Área da Oficina</CardTitle>
            <CardDescription>Acesse o painel de controle da sua oficina</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {serverError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{serverError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">E-mail <span className="text-red-400">*</span></Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); clearError("email"); }}
                  className={errors["email"] ? "border-red-500" : ""}
                  autoComplete="email"
                />
                <FieldError error={errors["email"]} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Senha <span className="text-red-400">*</span></Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); clearError("password"); }}
                  className={errors["password"] ? "border-red-500" : ""}
                  autoComplete="current-password"
                />
                <FieldError error={errors["password"]} />
              </div>

              <Button
                type="submit"
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                disabled={loading}
              >
                {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Entrando...</> : "Entrar"}
              </Button>
            </form>

            <div className="mt-6 pt-4 border-t text-center text-sm text-muted-foreground">
              <p>
                Não tem uma conta?{" "}
                <a href="/cadastrar-oficina" className="text-primary hover:underline font-medium">
                  Cadastre sua oficina
                </a>
              </p>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          © {new Date().getFullYear()} VoltiCar. Todos os direitos reservados.
        </p>
      </div>
    </div>
  );
}
