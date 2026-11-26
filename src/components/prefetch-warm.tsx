/**
 * Pré-carrega, em segundo plano e com baixa prioridade, os dados de
 * Classificados e Loja logo após a abertura do app. Assim, ao abrir essas
 * páginas o conteúdo já aparece sem espera.
 *
 * Nunca bloqueia a renderização e falha em silêncio.
 */
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const CLASSIFICADOS_SS_KEY = "voltcar_classificados_cache_v3_vehica";
const CLASSIFICADOS_DEFAULT_PARAMS = "page=1&per_page=200";
const LOJA_LS_KEY = "loja:v1:products:all";

function idle(cb: () => void, timeout = 2500) {
  if (typeof window === "undefined") return;
  const ric = (window as unknown as { requestIdleCallback?: (c: () => void, o?: { timeout: number }) => number })
    .requestIdleCallback;
  if (ric) ric(cb, { timeout });
  else window.setTimeout(cb, 1200);
}

async function warmClassificados() {
  try {
    const raw = sessionStorage.getItem(CLASSIFICADOS_SS_KEY);
    const store = raw
      ? (JSON.parse(raw) as Record<string, { results: unknown[]; total: number; ts: number }>)
      : {};
    const cached = store[CLASSIFICADOS_DEFAULT_PARAMS];
    if (cached && Date.now() - cached.ts < 5 * 60 * 1000) return;
    const r = await fetch(`${BASE}/api/classificados?${CLASSIFICADOS_DEFAULT_PARAMS}`);
    if (!r.ok) return;
    const data = (await r.json()) as { results?: unknown[]; total?: number };
    store[CLASSIFICADOS_DEFAULT_PARAMS] = {
      results: data.results ?? [],
      total: data.total ?? 0,
      ts: Date.now(),
    };
    sessionStorage.setItem(CLASSIFICADOS_SS_KEY, JSON.stringify(store));
  } catch { /* silencioso */ }
}

export function PrefetchWarm() {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;

    idle(() => {
      if (cancelled) return;
      void warmClassificados();

      void queryClient
        .prefetchQuery({
          queryKey: ["loja", "products", ""],
          staleTime: 5 * 60 * 1000,
          queryFn: async () => {
            const r = await fetch(`${BASE}/api/loja/products`);
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            const payload = (await r.json()) as { total?: number; results?: unknown[] };
            const data = { total: payload.total ?? 0, results: payload.results ?? [] };
            try {
              localStorage.setItem(LOJA_LS_KEY, JSON.stringify({ t: Date.now(), d: data }));
            } catch { /* ignore */ }
            return data;
          },
        })
        .catch(() => {});
    });

    return () => { cancelled = true; };
  }, [queryClient]);

  return null;
}