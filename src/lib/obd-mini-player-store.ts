// Estado global do mini-player flutuante estilo Picture-in-Picture.
// Suporta até 2 mostradores simultâneos e 3 tamanhos (S/M/G).
import { create } from "zustand";

export type MiniPlayerMetric = {
  key: string;
  label: string;
  value: string;
  color?: string;
};

export type MiniPlayerSize = "sm" | "md" | "lg";

type MiniPlayerState = {
  visible: boolean;
  vehicleId: number | null;
  metrics: MiniPlayerMetric[]; // até 2
  size: MiniPlayerSize;
  position: { x: number; y: number };
  // ações
  show: (vehicleId: number, metrics: MiniPlayerMetric[]) => void;
  setMetrics: (metrics: MiniPlayerMetric[]) => void;
  setSize: (s: MiniPlayerSize) => void;
  setPosition: (p: { x: number; y: number }) => void;
  hide: () => void;
};

const initialPos = () => {
  if (typeof window === "undefined") return { x: 16, y: 120 };
  return { x: Math.max(16, window.innerWidth - 240), y: 120 };
};

export const useMiniPlayerStore = create<MiniPlayerState>((set) => ({
  visible: false,
  vehicleId: null,
  metrics: [],
  size: "md",
  position: { x: 16, y: 120 },
  show: (vehicleId, metrics) =>
    set({
      visible: true,
      vehicleId,
      metrics: metrics.slice(0, 2),
      position: initialPos(),
    }),
  setMetrics: (metrics) => set({ metrics: metrics.slice(0, 2) }),
  setSize: (size) => set({ size }),
  setPosition: (position) => set({ position }),
  hide: () => set({ visible: false }),
}));
