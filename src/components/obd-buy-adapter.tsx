import { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, ShoppingCart } from "lucide-react";
import {
  getAffiliateConfig,
  logAffiliateClick,
  logAffiliateClickAuth,
  DEFAULT_AFFILIATE_URL,
  DEFAULT_AFFILIATE_LABEL,
} from "@/lib/obd/affiliate.functions";
import { useAuth } from "@/hooks/use-auth";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export const ADAPTER_WARNING =
  "Compre o equipamento correto. Adaptadores muito baratos costumam usar chip ELM327 clonado, que responde comandos incompletos e pode exibir leituras inconsistentes. O modelo indicado abaixo foi testado pela equipe VoltiCar.";

export const HAS_ADAPTER_KEY = "obd:hasAdapter";

export function useAffiliateLink(source: string) {
  const { user } = useAuth();
  const [cfg, setCfg] = useState({ url: DEFAULT_AFFILIATE_URL, label: DEFAULT_AFFILIATE_LABEL });

  useEffect(() => {
    let alive = true;
    getAffiliateConfig()
      .then((c) => { if (alive && c?.url) setCfg(c); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const open = () => {
    const payload = {
      data: {
        source,
        productKey: "default",
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      },
    };
    try {
      const fn = user ? logAffiliateClickAuth : logAffiliateClick;
      void fn(payload).catch(() => {});
    } catch { /* registro de clique nunca bloqueia a compra */ }
    // Produto físico: sempre abre no navegador externo (regra da Apple).
    window.open(cfg.url, "_blank", "noopener,noreferrer");
  };

  return { ...cfg, open };
}

/**
 * Card de compra do adaptador OBD2 via link de parceria (afiliado).
 * Produto físico — pagamento fora do app, conforme diretriz 3.1.1 da Apple.
 */
export function ObdBuyAdapter({
  source,
  variant = "card",
  className = "",
}: {
  source: string;
  variant?: "card" | "compact" | "button";
  className?: string;
}) {
  const { label, open } = useAffiliateLink(source);
  const [sheet, setSheet] = useState(false);

  if (variant === "button") {
    return (
      <>
        <button
          type="button"
          onClick={() => setSheet(true)}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-200 ${className}`}
        >
          <ShoppingCart className="w-4 h-4 shrink-0" /> Não tem o adaptador?
        </button>
        <Dialog open={sheet} onOpenChange={setSheet}>
          <DialogContent className="max-w-md p-4">
            <DialogTitle className="sr-only">Adaptador OBD2 recomendado</DialogTitle>
            <DialogDescription className="sr-only">Aviso sobre adaptadores genéricos e link do modelo homologado.</DialogDescription>
            <ObdBuyAdapter source={source} />
          </DialogContent>
        </Dialog>
      </>
    );
  }

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={open}
        className={`w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 flex items-center gap-2 text-left ${className}`}
      >
        <ShoppingCart className="w-4 h-4 text-emerald-400 shrink-0" />
        <span className="flex-1 min-w-0 text-sm font-semibold text-emerald-100 truncate">
          Comprar adaptador OBD2
        </span>
        <ExternalLink className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
      </button>
    );
  }

  return (
    <div className={`rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-2 ${className}`}>
      <div className="flex items-start gap-2">
        <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
          <ShoppingCart className="w-4.5 h-4.5 text-emerald-500" />
        </div>
        <div className="min-w-0">
          <p className="font-bold text-sm">Não tem o adaptador?</p>
          <p className="text-xs text-muted-foreground leading-snug">
            Use o modelo homologado pela VoltiCar. Adaptadores genéricos travam a leitura e podem gerar dados errados.
          </p>
        </div>
      </div>

      <div className="flex gap-2 rounded-xl bg-amber-500/10 border border-amber-500/30 p-2">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
        <p className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-200">
          {ADAPTER_WARNING}
        </p>
      </div>

      <button
        type="button"
        onClick={open}
        className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm py-2.5 flex items-center justify-center gap-2 transition"
      >
        Ver adaptador recomendado <ExternalLink className="w-4 h-4" />
      </button>

      <p className="text-[10px] text-muted-foreground text-center leading-snug">
        {label} · link de parceria — a VoltiCar recebe comissão. Evite ELM327 v2.1 genérico sem BLE.
      </p>
    </div>
  );
}

/**
 * Pergunta uma única vez se o usuário já possui o adaptador.
 * Resposta guardada em localStorage; quem responde "não" passa a ver o card
 * de compra até trocar a resposta.
 */
export function ObdAdapterPrompt({ source = "scanner" }: { source?: string }) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try { setAnswer(localStorage.getItem(HAS_ADAPTER_KEY)); } catch { /* ignore */ }
    setReady(true);
  }, []);

  const save = (v: "yes" | "no") => {
    setAnswer(v);
    try { localStorage.setItem(HAS_ADAPTER_KEY, v); } catch { /* ignore */ }
  };

  if (!ready) return null;

  if (answer === null) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-3">
        <p className="text-sm font-bold">Você já tem o adaptador OBD2?</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          A leitura ao vivo exige um adaptador ELM327 com Bluetooth BLE.
        </p>
        <div className="flex gap-2 mt-2.5">
          <button
            type="button"
            onClick={() => save("yes")}
            className="flex-1 rounded-xl border px-3 py-2 text-sm font-semibold"
          >
            Já tenho
          </button>
          <button
            type="button"
            onClick={() => save("no")}
            className="flex-1 rounded-xl bg-emerald-600 text-white px-3 py-2 text-sm font-bold"
          >
            Ainda não
          </button>
        </div>
      </div>
    );
  }

  if (answer === "yes") {
    return <ObdBuyAdapter source={source} variant="compact" />;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ObdBuyAdapter source={source} variant="button" />
      <button
        type="button"
        onClick={() => save("yes")}
        className="w-full text-[11px] text-muted-foreground underline"
      >
        Já comprei meu adaptador
      </button>
    </div>
  );
}
