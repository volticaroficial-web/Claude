// Hook que entrega a leitura ao vivo de UM PID + estado explícito
// ("ok" / "no-data" / "timeout" / "stale" / "unsupported"). Re-renderiza a
// cada 1 s para refletir "stale" sem depender do engine.
//
// Use sempre que precisar exibir um valor de PID na UI — nunca leia
// liveSnapshot direto, pois a UI perderia a noção de idade da leitura.
import { useEffect, useState } from "react";
import {
  getObdLiveSnapshot,
  resolveReadingState,
  subscribeObdLive,
  subscribeObdSupported,
  getObdSupportedPids,
  type ObdLiveValue,
  type ObdReadingState,
} from "@/lib/obd/live-session";

export interface ObdReading {
  /** Última leitura conhecida do PID (pode ser undefined se nunca chegou). */
  reading?: ObdLiveValue;
  /** Estado resolvido considerando idade + suporte. Fonte da verdade para a UI. */
  state: ObdReadingState;
  /** Milissegundos desde a última leitura bem-sucedida ou null se nunca houve. */
  ageMs: number | null;
}

export function useObdReading(pid?: string | null): ObdReading {
  const [, setTick] = useState(0);
  const upper = pid?.toUpperCase() ?? "";

  useEffect(() => {
    if (!upper) return;
    const offLive = subscribeObdLive(({ pid: p }) => {
      if (p.toUpperCase() === upper) setTick((n) => n + 1);
    });
    const offSup = subscribeObdSupported(() => setTick((n) => n + 1));
    // Re-render a cada 1 s para que "stale" apareça sem depender de novo poll.
    const interval = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => { offLive(); offSup(); window.clearInterval(interval); };
  }, [upper]);

  if (!upper) return { state: "no-data", ageMs: null };

  const supported = getObdSupportedPids();
  const isKnownSupport = supported.size > 0;
  if (isKnownSupport && !supported.has(upper)) {
    return { state: "unsupported", ageMs: null };
  }

  const reading = getObdLiveSnapshot().pids[upper];
  const now = Date.now();
  const state = resolveReadingState(reading, now);
  const ageMs = reading?.lastSuccessTs ? now - reading.lastSuccessTs : null;
  return { reading, state, ageMs };
}

/** Formata idade em "há 4 s" / "há 1 min". */
export function formatAge(ms: number | null): string {
  if (ms == null) return "—";
  if (ms < 1500) return "agora";
  if (ms < 60_000) return `há ${Math.round(ms / 1000)} s`;
  if (ms < 3_600_000) return `há ${Math.round(ms / 60_000)} min`;
  return `há ${Math.round(ms / 3_600_000)} h`;
}
