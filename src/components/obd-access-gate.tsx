import { useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useObdAccess, logObdUsage } from "@/hooks/use-obd-access";
import { ObdComingSoon } from "@/components/obd-coming-soon";

/**
 * Portão de acesso ao módulo OBD2 durante o beta fechado.
 * Libera para administradores, para a lista de e-mails autorizados e
 * quando o acesso público estiver ativado no painel Adm.
 * Também registra entrada/saída para a telemetria de uso.
 */
export function ObdAccessGate({ children }: { children: React.ReactNode }) {
  const { access, loading, allowed } = useObdAccess();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [showModal, setShowModal] = useState(false);
  const startedAt = useRef<number>(Date.now());

  useEffect(() => {
    if (!loading && !allowed) setShowModal(true);
  }, [loading, allowed]);

  useEffect(() => {
    if (!allowed) return;
    startedAt.current = Date.now();
    logObdUsage({ eventType: "session_start", route: pathname });
    return () => {
      logObdUsage({
        eventType: "session_end",
        route: pathname,
        durationMs: Date.now() - startedAt.current,
      });
    };
  }, [allowed, pathname]);

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--obd-bg, #0a0e1a)", color: "var(--obd-fg, #fff)" }}
      >
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Verificando acesso…
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="min-h-screen" style={{ background: "var(--obd-bg, #0a0e1a)" }}>
        <ObdComingSoon
          open={showModal}
          onClose={() => {
            setShowModal(false);
            navigate({ to: "/garagem" });
          }}
          onContinue={() => {
            setShowModal(false);
            navigate({ to: "/garagem" });
          }}
        />
        {!showModal && (
          <div className="min-h-screen flex items-center justify-center px-6 text-center">
            <div className="max-w-sm text-white/80">
              <p className="font-bold text-white mb-1">Acesso ao OBD2 em beta fechado</p>
              <p className="text-sm">
                {access?.reason === "blocked"
                  ? "Seu acesso ao módulo foi suspenso. Fale com a equipe VoltiCar."
                  : access?.reason === "expired"
                    ? "Seu convite para o beta expirou. Solicite uma nova liberação."
                    : "Sua conta ainda não está na lista de liberação do beta."}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
