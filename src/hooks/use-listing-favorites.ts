import { useCallback, useEffect, useState } from "react";

const KEY = "volticar_listing_favorites";

function read(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}

function write(ids: number[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
    window.dispatchEvent(new CustomEvent("listing-favorites-changed"));
  } catch {
    // ignore
  }
}

export function useListingFavorites() {
  const [ids, setIds] = useState<number[]>(() => read());

  useEffect(() => {
    const sync = () => setIds(read());
    window.addEventListener("listing-favorites-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("listing-favorites-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isFavorite = useCallback((id: number) => ids.includes(id), [ids]);

  const toggle = useCallback((id: number) => {
    const current = read();
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    write(next);
    setIds(next);
  }, []);

  return { ids, isFavorite, toggle };
}
