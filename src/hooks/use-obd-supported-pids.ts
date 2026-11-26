// Hook que expõe a lista de PIDs reportados como suportados pela ECU
// (descobertos via comandos SAE J1979 0100/0120/0140 após a conexão).
// Permite à UI renderizar apenas o que o veículo de fato suporta.
import { useEffect, useState } from "react";
import {
  getObdSupportedPids,
  subscribeObdSupported,
  subscribeObdStatus,
  type ObdConnState,
} from "@/lib/obd/live-session";

export interface ObdSupport {
  /** Set de PIDs suportados (uppercase, ex: "010C"). Vazio = ainda não descoberto. */
  supported: Set<string>;
  /** true quando o discovery já rodou e devolveu pelo menos 1 PID. */
  discovered: boolean;
  /** Status atual da conexão OBD. */
  status: ObdConnState;
  /** true quando conectado e discovery concluído. */
  ready: boolean;
  /**
   * Classifica um PID em relação à ECU atual.
   * - "unknown": desconectado ou discovery ainda não rodou
   * - "supported": ECU respondeu que suporta
   * - "unsupported": ECU respondeu, mas este PID não está no bitmask
   */
  classify: (pid?: string | null) => "unknown" | "supported" | "unsupported";
}

export function useObdSupportedPids(): ObdSupport {
  const [supported, setSupported] = useState<Set<string>>(() => getObdSupportedPids());
  const [status, setStatus] = useState<ObdConnState>("disconnected");

  useEffect(() => {
    const offSup = subscribeObdSupported((set) => setSupported(new Set(set)));
    const offSt = subscribeObdStatus((s) => setStatus(s));
    return () => { offSup(); offSt(); };
  }, []);

  const discovered = supported.size > 0;
  const ready = status === "connected" && discovered;

  const classify = (pid?: string | null) => {
    if (!pid) return "unknown";
    if (!ready) return "unknown";
    return supported.has(pid.toUpperCase()) ? "supported" : "unsupported";
  };

  return { supported, discovered, status, ready, classify };
}
