import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, AlertCircle, Lock, CheckCircle, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";

/**
 * Fluxo oficial de recuperação Supabase:
 *   1. Usuário clica no link do e-mail → Supabase valida o token e redireciona
 *      para esta página com um fragmento (#access_token=...&type=recovery&...).
 *   2. O SDK do Supabase detecta esse fragmento e cria uma sessão TEMPORÁRIA
 *      apenas para trocar a senha (evento `PASSWORD_RECOVERY`).
 *   3. Aqui exigimos a nova senha e chamamos `supabase.auth.updateUser` para
 *      efetivar a troca.
 *   4. Encerramos a sessão de recuperação (`signOut`) para forçar login com
 *      a nova senha — segurança: nada de "já entrar logado".
 */
export default function GaragemRedefinirSenha() {
  const [, navigate] = useLocation();
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let mounted = true;

    (async () => {
      // 1) Fluxo principal: link do e-mail traz ?token_hash=...&type=recovery.
      //    Validamos o token aqui mesmo (verifyOtp) — cria a sessão temporária
      //    de recuperação SEM redirecionar/logar o usuário na home.
      const params = new URLSearchParams(window.location.search);
      const tokenHash = params.get("token_hash");
      const type = params.get("type");

      if (tokenHash && type === "recovery") {
        const { error: otpErr } = await supabase.auth.verifyOtp({
          type: "recovery",
          token_hash: tokenHash,
        });
        if (!mounted) return;
        if (!otpErr) {
          setRecoveryReady(true);
          setChecking(false);
          // Limpa o token da URL (uso único)
          window.history.replaceState({}, "", window.location.pathname);
          return;
        }
        // Token inválido/expirado — mas pode já existir sessão de recuperação
        console.warn("verifyOtp recovery falhou:", otpErr.message);
      }

      // 2) Fallback: fluxo antigo por hash (#access_token=...&type=recovery)
      //    ou sessão já criada pelo SDK.
      const { data } = await supabase.auth.getSession();
      const hash = window.location.hash;
      const isRecoveryHash = hash.includes("type=recovery");
      if (mounted && (isRecoveryHash || data.session)) {
        setRecoveryReady(true);
      }
      if (mounted) setChecking(false);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryReady(true);
        setChecking(false);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);


  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== password2) { setError("As senhas não coincidem"); return; }
    if (password.length < 8) { setError("Senha deve ter ao menos 8 caracteres"); return; }

    setLoading(true);
    try {
      const { data: sessData } = await supabase.auth.getUser();
      const currentEmail = sessData.user?.email || null;
      const { error: updErr } = await supabase.auth.updateUser({ password });
      if (updErr) throw new Error(updErr.message);
      // Aviso de segurança por e-mail — best-effort
      if (currentEmail) {
        try {
          const { notifyPasswordChanged } = await import("@/lib/password-changed-notify.functions");
          await notifyPasswordChanged({ data: { email: currentEmail } });
        } catch (e) { console.warn("notifyPasswordChanged falhou:", e); }
      }
      // Encerra a sessão de recuperação para forçar login com a nova senha.
      await supabase.auth.signOut().catch(() => {});
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao redefinir senha");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-blue-500/15 flex items-center justify-center mx-auto mb-4 border border-blue-500/20">
            <ShieldCheck className="w-7 h-7 text-blue-400" />
          </div>
          <h1 className="text-foreground text-2xl font-bold">Definir nova senha</h1>
          <p className="text-muted-foreground text-sm mt-1">VoltiCar · Recuperação de acesso</p>
        </div>

        {checking ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : success ? (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 flex items-center justify-center mx-auto mb-4 border border-emerald-500/20">
              <CheckCircle className="w-8 h-8 text-emerald-400" />
            </div>
            <h2 className="text-foreground font-bold text-lg mb-2">Senha atualizada!</h2>
            <p className="text-muted-foreground text-sm mb-6">
              Sua nova senha já está ativa. Por segurança, faça login novamente para continuar.
            </p>
            <Button
              onClick={() => navigate("/entrar")}
              className="w-full h-12 bg-blue-500 hover:bg-blue-600 text-white font-semibold"
            >
              Ir para o Login
            </Button>
          </motion.div>
        ) : !recoveryReady ? (
          <Alert className="border-amber-500/30 bg-amber-500/10">
            <AlertCircle className="h-4 w-4 text-amber-400" />
            <AlertDescription className="text-amber-300">
              Link inválido ou expirado. Solicite um novo e-mail de recuperação em
              <button onClick={() => navigate("/entrar")} className="ml-1 underline hover:text-amber-200">
                Entrar
              </button>.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert className="border-red-500/30 bg-red-500/10">
                <AlertCircle className="h-4 w-4 text-red-400" />
                <AlertDescription className="text-red-300">{error}</AlertDescription>
              </Alert>
            )}
            <div>
              <Label className="text-muted-foreground text-sm">Nova senha</Label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="password"
                  placeholder="Mínimo 8 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 text-foreground"
                  required
                  autoComplete="new-password"
                />
              </div>
            </div>
            <div>
              <Label className="text-muted-foreground text-sm">Confirmar nova senha</Label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="password"
                  placeholder="Repita a nova senha"
                  value={password2}
                  onChange={(e) => setPassword2(e.target.value)}
                  className="pl-9 text-foreground"
                  required
                  autoComplete="new-password"
                />
              </div>
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-blue-500 hover:bg-blue-600 text-white font-semibold text-base"
            >
              {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Salvando...</> : "Salvar nova senha"}
            </Button>
            <p className="text-xs text-muted-foreground text-center pt-2">
              Após salvar, você será deslogado e deverá entrar com a senha nova.
            </p>
          </form>
        )}

        <p className="text-center text-xs text-muted-foreground mt-8">
          <button onClick={() => navigate("/entrar")} className="hover:text-foreground underline-offset-4 hover:underline">
            Voltar ao Login
          </button>
        </p>
      </motion.div>
    </div>
  );
}
