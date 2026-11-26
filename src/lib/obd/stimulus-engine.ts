// =============================================================================
// Laboratório OBD — Fase 2: Engine de estímulos guiados.
// -----------------------------------------------------------------------------
// Regra (mem://constraints/obd-seriousness): nenhum dado fabricado. Amostra é
// gravada SÓ se a leitura existe; PID que não respondeu não vira "0".
// =============================================================================
import type { Elm327Connection } from "@/lib/obd/elm327";

export type StimulusType = "idle" | "accel_0_60" | "ac_on" | "headlights_on";

export type StimulusDef = {
  type: StimulusType;
  title: string;
  /** Instrução curta exibida ao usuário antes de começar. */
  instruction: string;
  /** Frase falada (TTS) durante a execução. */
  narration: string;
  durationMs: number;
  /** PIDs de referência (SAE Mode 01) usados para correlação. */
  refPids: string[];
};

/**
 * Definições v1 — 4 estímulos seguros (regen_brake fica para v2).
 * Cada estímulo gera UMA série temporal por PID candidato e por PID referência.
 */
export const STIMULI: Record<StimulusType, StimulusDef> = {
  idle: {
    type: "idle",
    title: "Veículo parado, ligado",
    instruction: "Carro ligado, em ponto morto, sem pisar em nada. Janelas fechadas, AC desligado.",
    narration: "Mantenha o carro parado e ligado. Não toque em nada por 30 segundos.",
    durationMs: 30_000,
    // PIDs estáveis em idle: tensão e temperatura. Usados como baseline.
    refPids: ["0142", "0105"],
  },
  accel_0_60: {
    type: "accel_0_60",
    title: "Acelerar de 0 a 60 km/h",
    instruction: "Em local seguro e legal, acelere do repouso até cerca de 60 km/h em uma arrancada constante.",
    narration: "Quando estiver pronto, acelere de zero a sessenta. Mantenha aceleração firme.",
    durationMs: 20_000,
    // RPM + velocidade + acelerador = assinatura clara de potência/torque.
    refPids: ["010C", "010D", "0111"],
  },
  ac_on: {
    type: "ac_on",
    title: "Ligar o ar-condicionado",
    instruction: "Carro parado e ligado. Aos 5s da contagem, ligue o AC no máximo. Aos 25s, desligue.",
    narration: "Em cinco segundos, ligue o ar-condicionado no máximo. Vou avisar para desligar.",
    durationMs: 35_000,
    // Tensão cai com compressor + RPM em idle alto.
    refPids: ["0142", "010C"],
  },
  headlights_on: {
    type: "headlights_on",
    title: "Ligar os faróis (alto)",
    instruction: "Carro parado e ligado. Aos 5s, ligue o farol alto. Aos 25s, desligue.",
    narration: "Em cinco segundos, ligue o farol alto. Vou avisar para desligar.",
    durationMs: 30_000,
    refPids: ["0142"],
  },
};

export type RefSample = Record<string, number>;
export type CandidateSample = Record<string, number>; // chave "ECU:DID"

export type StimulusSample = {
  tMs: number;
  refValues: RefSample;
  candidateValues: CandidateSample;
};

export type StimulusCandidate = { ecuHeader: string; didHex: string };

export type RunResult = {
  type: StimulusType;
  startedAt: number;
  durationMs: number;
  refPidsUsed: string[];
  candidatesUsed: StimulusCandidate[];
  samples: StimulusSample[];
};

export type RunStimulusOptions = {
  conn: Elm327Connection;
  stimulus: StimulusDef;
  candidates: StimulusCandidate[];
  /** Frequência de amostragem em Hz. v1 = 5Hz. */
  sampleHz?: number;
  signal?: AbortSignal;
  onTick?: (s: StimulusSample, elapsedMs: number) => void;
};

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

/**
 * Executa o estímulo amostrando refs + candidatos em paralelo a 5Hz.
 * Não acumula valor falso: se a leitura falhar, o PID some daquela amostra.
 */
export async function runStimulus(opts: RunStimulusOptions): Promise<RunResult> {
  const sampleHz = opts.sampleHz ?? 5;
  const tickMs = Math.max(50, Math.floor(1000 / sampleHz));
  const start = nowMs();
  const end = start + opts.stimulus.durationMs;
  const samples: StimulusSample[] = [];

  while (nowMs() < end) {
    if (opts.signal?.aborted) break;
    const tickStart = nowMs();
    const elapsed = Math.floor(tickStart - start);

    // Refs (Mode 01) em paralelo.
    const refValues: RefSample = {};
    await Promise.all(
      opts.stimulus.refPids.map(async (pid) => {
        try {
          const r = await opts.conn.readPid(`01${pid.slice(2)}`);
          if (r.value != null && Number.isFinite(r.value)) refValues[pid] = r.value;
        } catch { /* ignora — PID some desta amostra */ }
      })
    );

    // Candidatos (Mode 22) em paralelo, com timeout curto.
    const candidateValues: CandidateSample = {};
    await Promise.all(
      opts.candidates.map(async (c) => {
        try {
          const r = await opts.conn.readMode22(`22${c.didHex}`, { header: c.ecuHeader, timeoutMs: 180 });
          if (!r.notAvailable && r.bytes.length > 0) {
            // Valor numérico: uint big-endian dos 4 primeiros bytes (mesma regra do scanner).
            let v = 0;
            for (const b of r.bytes.slice(0, 4)) v = ((v << 8) | (b & 0xff)) >>> 0;
            candidateValues[`${c.ecuHeader}:${c.didHex}`] = v;
          }
        } catch { /* ignora */ }
      })
    );

    // Só grava se houve pelo menos 1 ref e 1 candidato — amostra "vazia" não serve.
    if (Object.keys(refValues).length > 0 && Object.keys(candidateValues).length > 0) {
      const s: StimulusSample = { tMs: elapsed, refValues, candidateValues };
      samples.push(s);
      opts.onTick?.(s, elapsed);
    }

    const tickElapsed = nowMs() - tickStart;
    const wait = Math.max(0, tickMs - tickElapsed);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }

  return {
    type: opts.stimulus.type,
    startedAt: Date.now(),
    durationMs: opts.stimulus.durationMs,
    refPidsUsed: opts.stimulus.refPids,
    candidatesUsed: opts.candidates,
    samples,
  };
}
