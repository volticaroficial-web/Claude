// Hook do layout do cockpit OBD.
// - Tenta carregar da nuvem (obd_layouts). Falha → cai para localStorage.
// - Atualiza otimisticamente; salva com debounce de 800ms.
// - `setLayout` é síncrono no estado e dispara persistência em background.
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getObdLayout, saveObdLayout, type ObdLayoutData } from "@/lib/obd/layout.functions";
import { ALL_BLOCK_IDS, defaultLayoutFor, type BlockId, type BlockContext } from "@/lib/obd/cockpit-blocks";

const LOCAL_KEY = (vehicleId: number) => `volticar-obd-cockpit-${vehicleId}`;

function sanitize(layout: ObdLayoutData | null | undefined, fallback: ObdLayoutData): ObdLayoutData {
  const valid = (id: string): id is BlockId => (ALL_BLOCK_IDS as string[]).includes(id);
  if (!layout) return fallback;
  const hero = valid(layout.hero) ? layout.hero : fallback.hero;
  const seen = new Set<string>([hero]);
  const cells = (layout.cells ?? []).filter((c) => valid(c) && !seen.has(c) && seen.add(c)) as BlockId[];
  const hidden = (layout.hidden ?? []).filter((c) => valid(c) && !seen.has(c)) as BlockId[];
  if (cells.length === 0) return fallback;
  return { hero, cells, hidden };
}

function readLocal(vehicleId: number): ObdLayoutData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY(vehicleId));
    if (!raw) return null;
    return JSON.parse(raw) as ObdLayoutData;
  } catch { return null; }
}

function writeLocal(vehicleId: number, layout: ObdLayoutData) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(LOCAL_KEY(vehicleId), JSON.stringify(layout)); } catch { /* ignore */ }
}

export function useObdLayout(args: {
  vehicleId: number;
  ctx: Pick<BlockContext, "hasEngine" | "hasBattery">;
}) {
  const { vehicleId, ctx } = args;
  const getFn = useServerFn(getObdLayout);
  const saveFn = useServerFn(saveObdLayout);

  const fallback = defaultLayoutFor(ctx);
  const [layout, setLayoutState] = useState<ObdLayoutData>(() =>
    sanitize(readLocal(vehicleId), fallback),
  );
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<number | null>(null);

  // Carrega da nuvem ao montar / mudar veículo.
  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    getFn({ data: { vehicleId } })
      .then((cloud) => {
        if (cancelled) return;
        if (cloud) {
          const sanitized = sanitize(cloud, fallback);
          setLayoutState(sanitized);
          writeLocal(vehicleId, sanitized);
        }
      })
      .catch(() => { /* offline ou erro: mantém local */ })
      .finally(() => { if (!cancelled) setLoaded(true); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleId]);

  const persist = useCallback((next: ObdLayoutData) => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveFn({ data: { vehicleId, layout: next } }).catch((err) => {
        console.warn("[cockpit] save falhou — mantendo local", err);
      });
    }, 800);
  }, [saveFn, vehicleId]);

  const setLayout = useCallback((updater: ObdLayoutData | ((prev: ObdLayoutData) => ObdLayoutData)) => {
    setLayoutState((prev) => {
      const next = sanitize(typeof updater === "function" ? updater(prev) : updater, fallback);
      writeLocal(vehicleId, next);
      persist(next);
      return next;
    });
  }, [fallback, persist, vehicleId]);

  return { layout, setLayout, loaded };
}
