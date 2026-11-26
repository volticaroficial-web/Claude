import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { S1_LetterDrop } from "./splash-previews/all-splashes";
import { isNative } from "@/lib/native/platform";

const SESSION_KEY = "volticar_boot_splash_shown";
const DURATION_MS = 3200;
const OBD_ROUTE_PATTERN = /^\/garagem\/veiculo\/[^/]+\/obd(?:\/|$)/;

export function BootSplash() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Splash apenas no app nativo (Capacitor). Na web, vai direto pro conteúdo.
    if (!isNative()) return;
    if (OBD_ROUTE_PATTERN.test(window.location.pathname)) return;
    try {
      // No máximo 1x por dia: o sessionStorage é apagado a cada reabertura no app.
      const last = Number(window.localStorage.getItem(SESSION_KEY) || 0);
      if (Date.now() - last < 24 * 60 * 60 * 1000) return;
      window.localStorage.setItem(SESSION_KEY, String(Date.now()));
    } catch { /* ignore */ }
    setShow(true);
    const t = setTimeout(() => setShow(false), DURATION_MS);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;

  return (
    <motion.div
      key="boot-splash"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="fixed inset-0 z-[2147483647] overflow-hidden"
      style={{ background: "#061812" }}
      aria-hidden="true"
    >
      <S1_LetterDrop loop={false} />
    </motion.div>
  );
}
