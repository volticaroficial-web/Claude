// Transmite leituras OBD ao vivo em um canal Supabase Realtime broadcast.
// SEM gravação no banco por sample — só um channel efêmero para viewers
// (oficina/prestador) receberem os PIDs em tempo real via link com token.
//
// Regra de seriedade: só publica leituras reais do stream ao vivo
// (subscribeObdLive) — nunca inventa nem interpola.
import { supabase } from "@/integrations/supabase/client";
import {
  subscribeObdLive,
  getObdLiveSnapshot,
  resolveReadingState,
  subscribeObdStatus,
  type ObdLiveValue,
} from "@/lib/obd/live-session";
import type { RealtimeChannel } from "@supabase/supabase-js";

export type LiveSharePidPayload = {
  pid: string;
  value: number | null;
  unit: string;
  label: string;
  ts: number;
  state: string;
};

export type LiveShareBroadcastPayload = {
  ts: number;
  vehicleLabel?: string;
  pids: LiveSharePidPayload[];
};

const BROADCAST_THROTTLE_MS = 750;

let currentToken: string | null = null;
let channel: RealtimeChannel | null = null;
let unsubLive: (() => void) | null = null;
let unsubStatus: (() => void) | null = null;
let lastSentAt = 0;
let flushTimer: number | null = null;
let vehicleLabelCached: string | undefined;
let viewerCount = 0;
const viewerCountListeners = new Set<(n: number) => void>();

function emitViewerCount(n: number) {
  viewerCount = n;
  for (const cb of viewerCountListeners) { try { cb(n); } catch { /* ignore */ } }
}

export function subscribeLiveShareViewerCount(cb: (n: number) => void): () => void {
  viewerCountListeners.add(cb);
  try { cb(viewerCount); } catch { /* ignore */ }
  return () => { viewerCountListeners.delete(cb); };
}

export function getLiveShareViewerCount(): number { return viewerCount; }

function channelName(token: string) { return `obd-live-${token}`; }

function snapshotToPayload(): LiveShareBroadcastPayload {
  const snap = getObdLiveSnapshot();
  const now = Date.now();
  const pids: LiveSharePidPayload[] = [];
  for (const [pid, reading] of Object.entries(snap.pids)) {
    const r = reading as ObdLiveValue;
    pids.push({
      pid,
      value: typeof r.value === "number" && Number.isFinite(r.value) ? r.value : null,
      unit: r.unit ?? "",
      label: r.label ?? pid,
      ts: r.ts,
      state: resolveReadingState(r, now),
    });
  }
  return { ts: now, vehicleLabel: vehicleLabelCached, pids };
}

function scheduleFlush() {
  if (!channel) return;
  const now = Date.now();
  const wait = Math.max(0, BROADCAST_THROTTLE_MS - (now - lastSentAt));
  if (flushTimer !== null) return;
  flushTimer = window.setTimeout(async () => {
    flushTimer = null;
    if (!channel) return;
    lastSentAt = Date.now();
    try {
      await channel.send({
        type: "broadcast",
        event: "pids",
        payload: snapshotToPayload(),
      });
    } catch { /* best-effort */ }
  }, wait);
}

export function isLiveShareBroadcasting(token?: string) {
  if (!token) return currentToken !== null;
  return currentToken === token;
}

export function getActiveLiveShareToken(): string | null {
  return currentToken;
}

export async function startLiveShareBroadcast(token: string, opts?: { vehicleLabel?: string }) {
  if (currentToken === token && channel) return;
  await stopLiveShareBroadcast();
  currentToken = token;
  vehicleLabelCached = opts?.vehicleLabel;
  channel = supabase.channel(channelName(token), {
    config: { broadcast: { self: false, ack: false }, presence: { key: "host" } },
  });
  channel.on("presence", { event: "sync" }, () => {
    if (!channel) return;
    const state = channel.presenceState() as Record<string, Array<{ role?: string }>>;
    let n = 0;
    for (const arr of Object.values(state)) {
      for (const p of arr) if (p?.role === "viewer") n += 1;
    }
    emitViewerCount(n);
  });
  await new Promise<void>((resolve) => {
    channel!.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        try { await channel!.track({ role: "host", ts: Date.now() }); } catch { /* ignore */ }
        resolve();
      }
    });
    window.setTimeout(resolve, 3000);
  });
  scheduleFlush();
  unsubLive = subscribeObdLive(() => scheduleFlush());
  // Auto-revogação de transmissão quando o dongle desconecta.
  // Não revoga o token (o link continua válido até expirar) — apenas
  // encerra o canal para não deixar viewers pendurados sem dados.
  unsubStatus = subscribeObdStatus((state) => {
    if (state === "disconnected" && currentToken === token) {
      void stopLiveShareBroadcast();
    }
  });
}

export async function stopLiveShareBroadcast() {
  if (flushTimer !== null) { window.clearTimeout(flushTimer); flushTimer = null; }
  if (unsubLive) { try { unsubLive(); } catch { /* ignore */ } unsubLive = null; }
  if (unsubStatus) { try { unsubStatus(); } catch { /* ignore */ } unsubStatus = null; }
  if (channel) {
    try { await channel.untrack(); } catch { /* ignore */ }
    try { await supabase.removeChannel(channel); } catch { /* ignore */ }
    channel = null;
  }
  currentToken = null;
  vehicleLabelCached = undefined;
  lastSentAt = 0;
  emitViewerCount(0);
}

// Viewer helper — assina broadcasts do token.
export function subscribeLiveShareViewer(
  token: string,
  handler: (payload: LiveShareBroadcastPayload) => void,
): () => void {
  const ch = supabase.channel(channelName(token), {
    config: { broadcast: { self: false, ack: false }, presence: { key: `viewer-${Math.random().toString(36).slice(2, 10)}` } },
  });
  ch.on("broadcast", { event: "pids" }, ({ payload }) => {
    if (payload && Array.isArray((payload as LiveShareBroadcastPayload).pids)) {
      handler(payload as LiveShareBroadcastPayload);
    }
  });
  ch.subscribe(async (status) => {
    if (status === "SUBSCRIBED") {
      try { await ch.track({ role: "viewer", ts: Date.now() }); } catch { /* ignore */ }
    }
  });
  return () => {
    try { void ch.untrack(); } catch { /* ignore */ }
    void supabase.removeChannel(ch);
  };
}