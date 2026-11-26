// Reproduz um alerta sonoro usando Web Audio API (sem assets externos)
// Tipos: beep curto, sirene alternada, voz (TTS opcional via SpeechSynthesis)
export type AlertSound = "beep" | "siren" | "voice";

let ctx: AudioContext | null = null;
let unlockArmed = false;

function getCtx(): AudioContext {
  if (!ctx) {
    const AC = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

// Desbloqueia o AudioContext na primeira interação do usuário com a página.
// Navegadores bloqueiam áudio sem interação prévia; este listener resolve isso
// para que notificações sonoras funcionem mesmo quando o site está em background.
export function armAudioUnlock() {
  if (unlockArmed || typeof window === "undefined") return;
  unlockArmed = true;
  const unlock = () => {
    try {
      const c = getCtx();
      if (c.state === "suspended") c.resume().catch(() => {});
      // Som inaudível para "destravar" pipeline em iOS/Safari
      const osc = c.createOscillator();
      const g = c.createGain();
      g.gain.value = 0;
      osc.connect(g).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.01);
    } catch { /* ignore */ }
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    window.removeEventListener("touchstart", unlock);
  };
  window.addEventListener("pointerdown", unlock, { once: true, passive: true });
  window.addEventListener("keydown", unlock, { once: true });
  window.addEventListener("touchstart", unlock, { once: true, passive: true });
}


function beep(freq: number, durationMs: number, gain = 0.25, delayMs = 0) {
  const c = getCtx();
  const t0 = c.currentTime + delayMs / 1000;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.setValueAtTime(gain, t0 + durationMs / 1000 - 0.02);
  g.gain.linearRampToValueAtTime(0, t0 + durationMs / 1000);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + durationMs / 1000 + 0.02);
}

export function playAlertSound(kind: AlertSound = "beep", message?: string) {
  try {
    if (kind === "beep") {
      beep(880, 180);
      beep(880, 180, 0.25, 250);
    } else if (kind === "siren") {
      for (let i = 0; i < 4; i++) {
        beep(700, 250, 0.3, i * 500);
        beep(1100, 250, 0.3, i * 500 + 250);
      }
    } else if (kind === "voice") {
      if ("speechSynthesis" in window && message) {
        const u = new SpeechSynthesisUtterance(message);
        u.lang = "pt-BR";
        u.rate = 1.05;
        u.volume = 1;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      } else {
        beep(880, 300);
      }
    }
  } catch {
    /* swallow — audio is best-effort */
  }
}

export const ALERT_SOUND_OPTIONS: { value: AlertSound; label: string }[] = [
  { value: "beep", label: "Beep duplo" },
  { value: "siren", label: "Sirene" },
  { value: "voice", label: "Voz (texto-para-fala)" },
];
