// Botão "Apagar códigos de falha" (Mode 04) com o mesmo procedimento usado
// pelos scanners profissionais de bancada:
//   1. checklist de segurança (ignição ligada, motor desligado, carro parado)
//   2. pré-leitura dos códigos
//   3. envio do Mode 04 (padrão SAE J1979 — só limpa DTC/freeze frame)
//   4. pausa de estabilização + releitura real 03/07/0A
// Todas as etapas têm timeout: a tela nunca fica travada.
import { useState } from "react";
import { Trash2, AlertTriangle, Loader2, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  clearObdDtcsSafely,
  getObdStatus,
  type ClearDtcOutcome,
  type ClearDtcStep,
} from "@/lib/obd/live-session";

const STEP_LABEL: Record<ClearDtcStep, string> = {
  checking: "Verificando comunicação com a central…",
  precheck: "Lendo os códigos atuais…",
  sending: "Enviando comando de apagar (Mode 04)…",
  verifying: "Relendo a central para confirmar…",
  done: "Concluído",
};

export function DtcClearButton({ onCleared }: { onCleared?: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [step, setStep] = useState<ClearDtcStep | null>(null);
  const [result, setResult] = useState<ClearDtcOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = step !== null && step !== "done";

  const close = () => {
    if (busy) return;
    setOpen(false);
    setConfirming(false);
    setStep(null);
    setResult(null);
    setError(null);
  };

  const run = async () => {
    setError(null);
    setResult(null);
    if (getObdStatus() !== "connected") {
      setError("Nenhum scanner conectado. Conecte o adaptador OBD na aba Oficina e ligue a ignição do veículo.");
      return;
    }
    try {
      const outcome = await clearObdDtcsSafely(setStep);
      setResult(outcome);
      setStep("done");
      if (outcome.after.length === 0) {
        toast.success("Códigos apagados e confirmados na central.");
      } else {
        toast.warning("Comando enviado, mas a central ainda reporta códigos.");
      }
      onCleared?.();
    } catch (e) {
      setStep(null);
      setError(e instanceof Error ? e.message : "Não foi possível apagar os códigos.");
    }
  };

  if (!open) {
    return (
      <Button
        size="sm"
        variant="outline"
        className="border-red-500/50 text-red-400 hover:bg-red-500/10"
        onClick={() => setOpen(true)}
      >
        <Trash2 className="w-3.5 h-3.5 mr-1" /> Apagar códigos
      </Button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={close}
    >
      <div
        className="bg-zinc-950 border border-red-500/40 rounded-3xl p-5 max-w-md w-full max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6 text-red-400" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest font-black text-red-400">Procedimento seguro</p>
            <h3 className="text-lg font-black text-white">Apagar códigos de falha</h3>
          </div>
        </div>

        {/* Resultado final */}
        {result ? (
          <div className="space-y-3 text-[13px] text-zinc-300">
            <div className="flex items-center gap-2">
              {result.after.length === 0 ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span className="font-black text-emerald-400">Central limpa</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-5 h-5 text-amber-400" />
                  <span className="font-black text-amber-400">Códigos retornaram na hora</span>
                </>
              )}
            </div>
            <p>
              Antes: <strong>{result.before.length ? result.before.join(", ") : "nenhum código"}</strong>
            </p>
            <p>
              Agora: <strong>{result.after.length ? result.after.join(", ") : "nenhum código confirmado"}</strong>
            </p>
            {result.pendingAfter.length > 0 && (
              <p className="text-amber-300">Pendentes: {result.pendingAfter.join(", ")}</p>
            )}
            {result.permanentAfter.length > 0 && (
              <p className="text-zinc-400 text-[12px]">
                Permanentes ({result.permanentAfter.join(", ")}) não são apagáveis por scanner: a própria central
                remove após alguns ciclos de funcionamento sem a falha.
              </p>
            )}
            {result.after.length > 0 && (
              <p className="text-zinc-400 text-[12px]">
                O defeito físico continua presente. Repare a causa e apague novamente.
              </p>
            )}
            <div className="flex justify-end pt-2">
              <Button size="sm" onClick={close}>Fechar</Button>
            </div>
          </div>
        ) : busy ? (
          <div className="space-y-3 text-[13px] text-zinc-300">
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
              <span>{step ? STEP_LABEL[step] : ""}</span>
            </div>
            <p className="text-zinc-500 text-[12px]">
              Não desligue a ignição, não desconecte o adaptador e não feche o app até terminar.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-[13px] text-zinc-300">
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
              <p className="flex items-center gap-2 text-amber-300 font-black text-[12px] uppercase tracking-wide">
                <KeyRound className="w-4 h-4" /> Antes de apagar
              </p>
              <ul className="space-y-1.5 text-[12.5px] text-zinc-300 list-disc pl-4">
                <li><strong>Ignição ligada, motor desligado</strong> (posição &ldquo;ON&rdquo;, sem dar partida) — é assim que os scanners profissionais apagam.</li>
                <li>Veículo <strong>parado</strong>, câmbio em P/neutro e freio de estacionamento acionado.</li>
                <li>Desligue ar-condicionado, faróis e som para manter a tensão estável.</li>
                <li>Bateria em boas condições (abaixo de ~11,5 V a central pode recusar).</li>
                <li>Não desconecte o adaptador nem desligue a chave durante o processo.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-white/[0.02] p-3 space-y-1.5">
              <p className="flex items-center gap-2 text-zinc-300 font-black text-[12px] uppercase tracking-wide">
                <ShieldCheck className="w-4 h-4" /> O que será feito
              </p>
              <p className="text-[12.5px] text-zinc-400">
                Enviamos apenas o comando padrão <strong className="text-zinc-200">Mode 04</strong> (SAE J1979), que
                limpa os códigos armazenados, o freeze frame e reinicia os monitores de prontidão. Ele não grava nada
                nos módulos e não altera calibração do veículo.
              </p>
              <p className="text-[12.5px] text-zinc-500">
                Os monitores de emissões voltam a &ldquo;não prontos&rdquo; — se for fazer inspeção, rode o veículo
                alguns ciclos antes.
              </p>
            </div>
            {confirming && (
              <p className="text-red-300 font-bold">
                Confirma? A luz da injeção apaga, mas os códigos voltam se o defeito continuar.
              </p>
            )}
            {error && (
              <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-2.5 text-[12.5px] text-red-300">
                {error}
              </p>
            )}
            <div className="mt-2 flex gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={close}>Cancelar</Button>
              {confirming ? (
                <Button size="sm" className="bg-red-500 hover:bg-red-400 text-white font-black" onClick={run}>
                  Sim, apagar agora
                </Button>
              ) : (
                <Button
                  size="sm"
                  className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black"
                  onClick={() => setConfirming(true)}
                >
                  Li e estou pronto
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
