/**
 * Chip flutuante interno que aparece dentro do app quando a sessao OBD
 * esta ativa. Nao e a Dynamic Island real - e o fallback visual sobrio
 * enquanto o usuario navega pelo app com o dongle conectado.
 *
 * Posicionado logo abaixo do safe-area-inset-top para nao colidir com o
 * notch/ilha do iPhone.
 */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  subscribeObdStatus,
  subscribeObdLive,
  getObdStatus,
  getObdLiveSnapshot,
  type ObdConnState,
  type ObdLiveSnapshot,
} from "@/lib/obd/live-session";

export function ObdLiveChip() {
  const [state, setState] = useState<ObdConnState>(getObdStatus());
  const [snap, setSnap] = useState<ObdLiveSnapshot>(getObdLiveSnapshot());

  useEffect(() => {
    const u1 = subscribeObdStatus((s) => setState(s));
    const u2 = subscribeObdLive(({ snapshot }) => setSnap(snapshot));
    return () => { u1(); u2(); };
  }, []);

  if (state !== "connected") return null;

  const rpm = snap.pids["010C"]?.value;
  const speed = snap.pids["010D"]?.value;
  const v12 = snap.pids["0142"]?.value;
  const soc = snap.pids["015B"]?.value;

  const primary =
    rpm != null ? `${Math.round(rpm)} RPM` :
    speed != null ? `${Math.round(speed)} km/h` :
    soc != null ? `${Math.round(soc)}%` :
    v12 != null ? `${v12.toFixed(1)} V` :
    "Conectado";

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center"
      style={{ top: "calc(env(safe-area-inset-top, 0px) + 4px)" }}
    >
      <Link
        to="/obd-piloto"
        className="pointer-events-auto flex items-center gap-2 rounded-full border border-emerald-500/40 bg-black/70 px-3 py-1 text-[11px] font-medium text-emerald-300 backdrop-blur-md shadow-lg"
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <span className="tabular-nums">{primary}</span>
        <span className="text-emerald-500/70">OBD</span>
      </Link>
    </div>
  );
}