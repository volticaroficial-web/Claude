import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Splash de boot do app OBD — exibida no mount inicial da experiência OBD.
 * Estilo "Instrument Cluster Boot": três mostradores varrem ponteiros de 0 → max → 0,
 * LEDs de aviso piscam âmbar e estabilizam em verde, e finaliza com "SYSTEM READY".
 */
const OBD_SPLASH_KEY = "volticar_obd_splash_shown";

export function ObdBootSplash({ durationMs = 2600 }: { durationMs?: number }) {
  const [show, setShow] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      if (window.sessionStorage.getItem(OBD_SPLASH_KEY)) return false;
      window.sessionStorage.setItem(OBD_SPLASH_KEY, "1");
    } catch { /* ignore */ }
    return true;
  });
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(false), durationMs);
    return () => clearTimeout(t);
  }, [durationMs, show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden font-sans"
          style={{ background: "#09090b" }}
        >
          <style>{`
            @keyframes obd-needle-sweep {
              0%, 8% { transform: rotate(-120deg); }
              42% { transform: rotate(120deg); }
              78%, 100% { transform: rotate(-120deg); }
            }
            @keyframes obd-led-sequence {
              0%, 35% { background-color: #3f3f46; box-shadow: none; }
              40%, 70% { background-color: #f59e0b; box-shadow: 0 0 10px #f59e0b; }
              80%, 100% { background-color: #10b981; box-shadow: 0 0 10px #10b981; }
            }
            @keyframes obd-gauge-pop {
              0% { opacity: 0; transform: scale(0.92); }
              100% { opacity: 1; transform: scale(1); }
            }
            @keyframes obd-ready-fade {
              0%, 78% { opacity: 0; transform: translateY(8px); }
              88%, 100% { opacity: 1; transform: translateY(0); }
            }
            .obd-needle { animation: obd-needle-sweep 2.4s cubic-bezier(0.45,0,0.55,1) forwards; }
            .obd-led { animation: obd-led-sequence 2.4s steps(1) forwards; background-color: #3f3f46; }
            .obd-gauge-pop { animation: obd-gauge-pop 0.5s ease-out forwards; opacity: 0; }
            .obd-ready { animation: obd-ready-fade 2.4s ease-out forwards; opacity: 0; }
          `}</style>

          <div className="relative flex flex-col items-center gap-12 w-full max-w-2xl px-6">
            {/* Linha de mostradores */}
            <div className="flex items-end justify-center gap-4 md:gap-8 w-full">
              {/* Bateria (esquerda) */}
              <div
                className="obd-gauge-pop relative w-24 h-24 md:w-32 md:h-32 rounded-full border-2 border-zinc-800 bg-zinc-900/50 flex items-center justify-center"
                style={{ animationDelay: "0.1s" }}
              >
                <div className="absolute inset-2 border-b-2 border-zinc-700 rounded-full opacity-50" />
                <div className="absolute bottom-4 text-[10px] font-bold text-zinc-500 tracking-widest uppercase">BAT</div>
                <div
                  className="obd-needle absolute w-1 h-12 md:h-16 bg-gradient-to-t from-cyan-500 to-cyan-300 origin-bottom rounded-full"
                  style={{ bottom: "50%", transform: "rotate(-120deg)", animationDelay: "0.2s" }}
                />
                <div className="w-3 h-3 bg-zinc-800 rounded-full border border-zinc-600 z-10" />
              </div>

              {/* Tacômetro (centro) */}
              <div
                className="obd-gauge-pop relative w-40 h-40 md:w-56 md:h-56 rounded-full border-4 border-zinc-800 bg-zinc-900 flex items-center justify-center shadow-[0_0_40px_rgba(0,0,0,0.5)]"
                style={{ animationDelay: "0s" }}
              >
                <div className="absolute inset-4 border-t-2 border-zinc-700 rounded-full opacity-30" />
                <div className="absolute inset-0 p-4 flex justify-between items-start">
                  <span className="text-zinc-600 font-mono text-xs">0</span>
                  <span className="text-zinc-600 font-mono text-xs">8</span>
                </div>
                <div className="absolute bottom-8 text-xs font-bold text-zinc-400 tracking-[0.2em] uppercase">RPM x1000</div>
                <div
                  className="obd-needle absolute w-1.5 h-20 md:h-28 bg-gradient-to-t from-cyan-600 to-cyan-400 origin-bottom rounded-full shadow-[0_0_15px_rgba(34,211,238,0.5)]"
                  style={{ bottom: "50%", transform: "rotate(-120deg)", animationDelay: "0s" }}
                />
                <div className="w-5 h-5 bg-zinc-800 rounded-full border-2 border-zinc-600 z-10 shadow-inner" />
              </div>

              {/* Temperatura (direita) */}
              <div
                className="obd-gauge-pop relative w-24 h-24 md:w-32 md:h-32 rounded-full border-2 border-zinc-800 bg-zinc-900/50 flex items-center justify-center"
                style={{ animationDelay: "0.2s" }}
              >
                <div className="absolute inset-2 border-b-2 border-zinc-700 rounded-full opacity-50" />
                <div className="absolute bottom-4 text-[10px] font-bold text-zinc-500 tracking-widest uppercase">TEMP</div>
                <div
                  className="obd-needle absolute w-1 h-12 md:h-16 bg-gradient-to-t from-cyan-500 to-cyan-300 origin-bottom rounded-full"
                  style={{ bottom: "50%", transform: "rotate(-120deg)", animationDelay: "0.4s" }}
                />
                <div className="w-3 h-3 bg-zinc-800 rounded-full border border-zinc-600 z-10" />
              </div>
            </div>

            {/* Indicadores de LED */}
            <div className="flex gap-6 items-center">
              {[
                { label: "Check", delay: "0.5s" },
                { label: "ABS", delay: "0.7s" },
                { label: "Oil", delay: "0.9s" },
              ].map((led) => (
                <div key={led.label} className="flex flex-col items-center gap-2">
                  <div
                    className="obd-led w-4 h-4 rounded-full border-2 border-zinc-800"
                    style={{ animationDelay: led.delay }}
                  />
                  <span className="text-[8px] text-zinc-600 font-bold uppercase tracking-tighter">{led.label}</span>
                </div>
              ))}
            </div>

            {/* Mensagem de status */}
            <div className="obd-ready absolute -bottom-16">
              <div className="flex items-center gap-3 px-6 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-emerald-400 font-mono text-sm font-bold tracking-[0.3em] uppercase">
                  Sistema Pronto
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
