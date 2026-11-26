import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import iconAsset from "@/assets/volticar-icon.png.asset.json";

const ICON = iconAsset.url;
const BRAND_GREEN = "#1f7a4d";
const BRAND_DARK = "#0f3d2e";
const BRAND_YELLOW = "#facc15";
const BRAND_BLUE = "#2563eb";

/* Hook para forçar replay em loop */
function useLoop(ms: number, loop: boolean) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!loop) return;
    const t = setInterval(() => setK((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [loop, ms]);
  return k;
}

/* ============================================================
   1. LETTER DROP — letras caem (versão refinada)
   ============================================================ */
const DROP_LETTERS = ["V", "o", "l", "t", "bolt", "C", "a", "r"];
export function S1_LetterDrop({ loop = true }) {
  const k = useLoop(4200, loop);
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex flex-col items-center justify-center"
      style={{ background: "radial-gradient(ellipse at 50% 30%, #0a2e22 0%, #061812 55%, #020706 100%)" }}>
      <motion.img src={ICON} alt="" className="w-44 mb-4 drop-shadow-[0_8px_24px_rgba(34,197,94,0.45)]"
        initial={{ y: -160, opacity: 0, scale: 0.7 }} animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.34, 1.56, 0.64, 1] }} />
      <motion.div className="h-px w-56 bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent"
        initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.7, duration: 0.4 }} />
      <div className="flex items-end justify-center mt-3">
        {DROP_LETTERS.map((l, i) => {
          if (l === "bolt") return (
            <motion.svg key={i} viewBox="0 0 32 80" className="w-[14px] h-[52px] -mx-0.5"
              initial={{ y: -200, opacity: 0, rotate: -25 }} animate={{ y: 0, opacity: 1, rotate: 0 }}
              transition={{ delay: 0.85 + i * 0.09, type: "spring", damping: 9, stiffness: 240 }}
              style={{ filter: "drop-shadow(0 0 8px rgba(251,191,36,0.7))" }}>
              <polygon points="20,2 4,44 14,44 10,78 28,32 18,32" fill={BRAND_YELLOW} stroke="#f59e0b" />
            </motion.svg>
          );
          return (
            <motion.span key={i} initial={{ y: -240, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.85 + i * 0.09, type: "spring", damping: 10, stiffness: 260 }}
              className="text-[48px] leading-none font-black"
              style={{ fontFamily: "Montserrat, Inter, sans-serif", color: BRAND_DARK, letterSpacing: "-0.02em" }}>
              {l}
            </motion.span>
          );
        })}
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.9, duration: 0.6 }}
        className="mt-3 text-emerald-200/70 text-[10px] tracking-[0.4em] uppercase text-center px-4 max-w-[220px] leading-relaxed">
        Veículos Elétricos e Híbridos
      </motion.div>
    </div>
  );
}

/* ============================================================
   2. CHARGE METER — bateria enchendo até 100%
   ============================================================ */
export function S2_ChargeMeter({ loop = true }) {
  const k = useLoop(4000, loop);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    setPct(0);
    const start = Date.now();
    const iv = setInterval(() => {
      const p = Math.min(100, ((Date.now() - start) / 2200) * 100);
      setPct(p);
      if (p >= 100) clearInterval(iv);
    }, 30);
    return () => clearInterval(iv);
  }, [k]);
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex flex-col items-center justify-center bg-gradient-to-b from-[#04140f] to-black">
      <img src={ICON} alt="" className="w-32 mb-6 opacity-90" />
      {/* Bateria */}
      <div className="relative">
        <div className="w-44 h-20 border-4 border-emerald-400/80 rounded-lg p-1 relative overflow-hidden">
          <motion.div className="h-full rounded"
            style={{ width: `${pct}%`, background: `linear-gradient(90deg, #10b981, ${pct > 80 ? "#22d3ee" : "#10b981"})`,
              boxShadow: "0 0 20px rgba(16,185,129,0.6)" }} />
          <motion.div className="absolute inset-0 flex items-center justify-center text-white font-black text-2xl font-mono">
            {Math.floor(pct)}%
          </motion.div>
        </div>
        <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-2 h-8 bg-emerald-400/80 rounded-r" />
      </div>
      <div className="mt-6 text-emerald-300 text-xs tracking-[0.4em] font-bold">
        {pct >= 100 ? "CARGA COMPLETA" : "CARREGANDO..."}
      </div>
    </div>
  );
}

/* ============================================================
   3. CIRCUIT TRACE — circuito desenhando até o logo
   ============================================================ */
export function S3_Circuit({ loop = true }) {
  const k = useLoop(4500, loop);
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex items-center justify-center bg-[#020a08]">
      <svg viewBox="0 0 300 500" className="absolute inset-0 w-full h-full">
        {[
          "M 20 80 H 100 V 200 H 180",
          "M 280 60 V 180 H 200 V 240",
          "M 30 420 V 300 H 130",
          "M 280 440 H 180 V 320",
        ].map((d, i) => (
          <motion.path key={i} d={d} fill="none" stroke="#10b981" strokeWidth="2"
            initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 0.7 }}
            transition={{ duration: 1.4, delay: i * 0.15, ease: "easeInOut" }}
            style={{ filter: "drop-shadow(0 0 4px #10b981)" }} />
        ))}
        {[[100, 200], [180, 200], [200, 240], [130, 300], [180, 320]].map(([x, y], i) => (
          <motion.circle key={i} cx={x} cy={y} r="4" fill="#facc15"
            initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.3 + i * 0.1 }} />
        ))}
      </svg>
      <motion.img src={ICON} alt="" className="relative z-10 w-44"
        initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.6, duration: 0.7, ease: [0.34, 1.56, 0.64, 1] }}
        style={{ filter: "drop-shadow(0 0 30px rgba(16,185,129,0.5))" }} />
    </div>
  );
}

/* ============================================================
   4. ROAD HORIZON — estrada perspectiva (SEM LOGO)
   ============================================================ */
export function S4_Road({ loop = true }) {
  const k = useLoop(4000, loop);
  return (
    <div key={k} className="relative w-full h-full overflow-hidden"
      style={{ background: "linear-gradient(180deg, #0c1e3a 0%, #1e3a8a 40%, #f59e0b 75%, #fbbf24 100%)" }}>
      {/* Sol */}
      <motion.div className="absolute left-1/2 -translate-x-1/2 w-32 h-32 rounded-full"
        style={{ top: "30%", background: "radial-gradient(circle, #fff 0%, #facc15 50%, transparent 70%)" }}
        initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.2 }} />
      {/* Estrada */}
      <div className="absolute bottom-0 left-0 right-0 h-1/2" style={{ perspective: "300px", perspectiveOrigin: "center top" }}>
        <div className="absolute inset-0" style={{ transform: "rotateX(70deg)", transformOrigin: "center top", background: "#0a0a0a" }} />
        <motion.div className="absolute left-1/2 top-0 bottom-0 w-2 -translate-x-1/2"
          style={{
            backgroundImage: "linear-gradient(180deg, #facc15 0 20px, transparent 20px 40px)",
            backgroundSize: "100% 40px", transform: "rotateX(70deg)", transformOrigin: "center top",
          }}
          animate={{ backgroundPositionY: ["0px", "40px"] }}
          transition={{ duration: 0.4, repeat: Infinity, ease: "linear" }} />
      </div>
      {/* Texto */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.8 }}
        className="absolute top-12 left-0 right-0 text-center">
        <div className="text-white text-4xl font-black tracking-tight" style={{ fontFamily: "Montserrat, sans-serif", textShadow: "0 2px 12px rgba(0,0,0,0.5)" }}>
          A jornada<br />começa aqui
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================
   5. PLUG CONNECT — plug entra na tomada e energia se espalha
   ============================================================ */
export function S5_PlugConnect({ loop = true }) {
  const k = useLoop(3800, loop);
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#031210] to-[#000]">
      <div className="relative flex items-center">
        {/* Plug */}
        <motion.svg viewBox="0 0 80 60" className="w-20 h-16"
          initial={{ x: -100, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.9, ease: [0.65, 0, 0.35, 1] }}>
          <rect x="0" y="20" width="40" height="20" rx="4" fill="#10b981" />
          <rect x="40" y="22" width="20" height="6" fill="#facc15" />
          <rect x="40" y="32" width="20" height="6" fill="#facc15" />
        </motion.svg>
        {/* Tomada */}
        <motion.div className="relative w-24 h-24 rounded-2xl border-4 border-emerald-500/60 bg-emerald-950 flex items-center justify-center ml-1">
          <div className="absolute w-3 h-8 bg-zinc-900 rounded top-4 left-1/2 -translate-x-3" />
          <div className="absolute w-3 h-8 bg-zinc-900 rounded top-4 left-1/2 translate-x-1" />
          <motion.div className="absolute inset-0 rounded-2xl border-4 border-emerald-400"
            initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }}
            transition={{ delay: 1, duration: 1.5, repeat: Infinity }}
            style={{ boxShadow: "0 0 30px #10b981" }} />
        </motion.div>
      </div>
      <motion.img src={ICON} alt="" className="absolute bottom-16 w-28 opacity-90"
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4, duration: 0.6 }} />
    </div>
  );
}

/* ============================================================
   6. RADAR MAP — radar varrendo + pontos de recarga (SEM LOGO)
   ============================================================ */
export function S6_Radar({ loop = true }) {
  const k = useLoop(4000, loop);
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex flex-col items-center justify-center bg-[#020610]">
      <div className="relative w-64 h-64 rounded-full border border-emerald-500/30">
        <div className="absolute inset-8 rounded-full border border-emerald-500/30" />
        <div className="absolute inset-16 rounded-full border border-emerald-500/30" />
        <div className="absolute top-1/2 left-0 right-0 h-px bg-emerald-500/30" />
        <div className="absolute top-0 bottom-0 left-1/2 w-px bg-emerald-500/30" />
        {/* Sweep */}
        <motion.div className="absolute inset-0 rounded-full"
          style={{ background: "conic-gradient(from 0deg, transparent 0deg, rgba(16,185,129,0.5) 60deg, transparent 90deg)" }}
          animate={{ rotate: 360 }} transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }} />
        {/* Pings */}
        {[[40, 60], [180, 40], [80, 180], [200, 200], [140, 120]].map(([x, y], i) => (
          <motion.div key={i} className="absolute w-3 h-3 rounded-full bg-emerald-400"
            style={{ left: x, top: y, boxShadow: "0 0 12px #10b981" }}
            animate={{ scale: [1, 1.6, 1], opacity: [1, 0.4, 1] }}
            transition={{ duration: 1.5, delay: i * 0.3, repeat: Infinity }} />
        ))}
        {/* Centro */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-emerald-300" />
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
        className="mt-8 text-emerald-300 text-sm tracking-[0.4em] font-bold">
        ELETROPOSTOS PRÓXIMOS
      </motion.div>
    </div>
  );
}

/* ============================================================
   7. OBD GAUGE — cluster automotivo bootando
   ============================================================ */
export function S7_ObdGauge({ loop = true }) {
  const k = useLoop(4000, loop);
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex flex-col items-center justify-center bg-black">
      <svg viewBox="0 0 300 300" className="w-64 h-64">
        <defs>
          <linearGradient id="g7" x1="0%" x2="100%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#facc15" />
          </linearGradient>
        </defs>
        <circle cx="150" cy="150" r="120" fill="none" stroke="#1a1a1a" strokeWidth="14" />
        <motion.circle cx="150" cy="150" r="120" fill="none" stroke="url(#g7)" strokeWidth="14"
          strokeLinecap="round" strokeDasharray="754" pathLength="754"
          initial={{ strokeDashoffset: 754 }} animate={{ strokeDashoffset: 150 }}
          transition={{ duration: 1.8, ease: [0.65, 0, 0.35, 1] }}
          transform="rotate(135 150 150)" />
        <motion.line x1="150" y1="150" x2="150" y2="55" stroke="#facc15" strokeWidth="4" strokeLinecap="round"
          style={{ transformOrigin: "150px 150px", filter: "drop-shadow(0 0 8px #facc15)" }}
          initial={{ rotate: -135 }} animate={{ rotate: 90 }} transition={{ duration: 1.8 }} />
        <circle cx="150" cy="150" r="8" fill="#facc15" />
      </svg>
      <motion.img src={ICON} alt="" className="absolute w-24 -mt-4"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6, duration: 0.4 }} />
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }}
        className="absolute bottom-16 font-mono text-emerald-400 text-xs tracking-widest">
        DIAGNÓSTICO OBD-II • CONECTADO
      </motion.div>
    </div>
  );
}

/* ============================================================
   8. PARTICLE LOGO — partículas se juntam formando o ícone
   ============================================================ */
export function S8_Particles({ loop = true }) {
  const k = useLoop(4200, loop);
  const particles = Array.from({ length: 40 });
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#0a0a1a] via-[#0f1e15] to-black">
      {particles.map((_, i) => {
        const angle = (i / particles.length) * Math.PI * 2;
        const r = 200 + Math.random() * 100;
        const startX = Math.cos(angle) * r;
        const startY = Math.sin(angle) * r;
        return (
          <motion.div key={i} className="absolute w-1.5 h-1.5 rounded-full"
            style={{ background: i % 3 === 0 ? BRAND_YELLOW : "#34d399", boxShadow: "0 0 6px currentColor" }}
            initial={{ x: startX, y: startY, opacity: 0, scale: 0 }}
            animate={{ x: 0, y: 0, opacity: [0, 1, 0], scale: [0, 1, 0.5] }}
            transition={{ duration: 1.6, delay: i * 0.02, ease: "easeOut" }} />
        );
      })}
      <motion.img src={ICON} alt="" className="w-44 relative z-10"
        initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.4, duration: 0.6, ease: [0.34, 1.56, 0.64, 1] }}
        style={{ filter: "drop-shadow(0 0 24px rgba(16,185,129,0.6))" }} />
    </div>
  );
}

/* ============================================================
   9. SPEED TEST — 0-100 km/h (SEM LOGO, dados elétricos)
   ============================================================ */
export function S9_SpeedTest({ loop = true }) {
  const k = useLoop(4000, loop);
  const [v, setV] = useState(0);
  useEffect(() => {
    setV(0);
    const start = Date.now();
    const iv = setInterval(() => {
      const t = (Date.now() - start) / 1800;
      const nv = Math.min(100, 100 * (1 - Math.pow(1 - Math.min(1, t), 3)));
      setV(nv);
      if (t >= 1) clearInterval(iv);
    }, 25);
    return () => clearInterval(iv);
  }, [k]);
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex flex-col items-center justify-center"
      style={{ background: "linear-gradient(180deg, #000 0%, #0a1428 100%)" }}>
      {/* Linhas de velocidade */}
      {Array.from({ length: 8 }).map((_, i) => (
        <motion.div key={i} className="absolute h-px bg-cyan-400/60"
          style={{ top: `${20 + i * 8}%`, left: 0, right: 0 }}
          initial={{ scaleX: 0, x: -200 }}
          animate={{ scaleX: [0, 1, 0], x: [-200, 0, 200] }}
          transition={{ duration: 1.2, delay: i * 0.08, repeat: Infinity }} />
      ))}
      <div className="relative z-10 text-center">
        <div className="text-cyan-300 text-xs tracking-[0.4em] mb-2 font-bold">ACELERAÇÃO 0-100</div>
        <div className="font-black text-white tabular-nums" style={{ fontSize: 96, fontFamily: "Montserrat, sans-serif", textShadow: "0 0 30px rgba(34,211,238,0.6)" }}>
          {Math.floor(v)}
        </div>
        <div className="text-cyan-200 text-sm tracking-widest -mt-2">KM/H</div>
        <div className="mt-6 text-cyan-400/80 text-xs tracking-[0.3em]">SILENCIOSO • INSTANTÂNEO</div>
      </div>
    </div>
  );
}

/* ============================================================
   10. COMMUNITY PULSE — avatares pulsando + texto comunidade
   ============================================================ */
export function S10_Community({ loop = true }) {
  const k = useLoop(4200, loop);
  const dots = [
    { x: 50, y: 60, color: "#10b981", d: 0.1 },
    { x: 220, y: 80, color: "#facc15", d: 0.3 },
    { x: 80, y: 380, color: "#2563eb", d: 0.5 },
    { x: 240, y: 360, color: "#10b981", d: 0.7 },
    { x: 40, y: 220, color: "#facc15", d: 0.4 },
    { x: 250, y: 220, color: "#2563eb", d: 0.6 },
  ];
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#04140f] to-[#0a0a1a]">
      {/* Linhas conectando ao centro */}
      <svg className="absolute inset-0 w-full h-full">
        {dots.map((d, i) => (
          <motion.line key={i} x1={d.x} y1={d.y} x2="150" y2="220"
            stroke={d.color} strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.4"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
            transition={{ delay: 0.4 + d.d, duration: 0.8 }} />
        ))}
      </svg>
      {dots.map((d, i) => (
        <motion.div key={i} className="absolute w-10 h-10 rounded-full flex items-center justify-center font-bold text-white text-xs"
          style={{ left: d.x - 20, top: d.y - 20, background: d.color, boxShadow: `0 0 20px ${d.color}` }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: [0, 1.1, 1], opacity: 1 }}
          transition={{ delay: d.d, duration: 0.5 }}>
          ⚡
        </motion.div>
      ))}
      <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.4, duration: 0.6 }}
        className="relative z-10 text-center bg-black/60 backdrop-blur-sm rounded-2xl px-6 py-4 border border-emerald-500/30">
        <div className="text-white text-2xl font-black" style={{ fontFamily: "Montserrat, sans-serif" }}>
          Comunidade<br />
          <span style={{ color: BRAND_GREEN }}>Volti</span><span style={{ color: BRAND_YELLOW }}>⚡</span><span style={{ color: BRAND_DARK }}>Car</span>
        </div>
        <div className="text-emerald-300 text-[10px] mt-1 tracking-[0.3em]">CONECTADOS</div>
      </motion.div>
    </div>
  );
}

/* ============================================================
   11. LIGHTNING STRIKE — raio cortando a tela
   ============================================================ */
export function S11_Lightning({ loop = true }) {
  const k = useLoop(3800, loop);
  return (
    <div key={k} className="relative w-full h-full overflow-hidden flex items-center justify-center"
      style={{ background: "radial-gradient(circle at 50% 50%, #1e293b 0%, #000 100%)" }}>
      {/* Flash */}
      <motion.div className="absolute inset-0 bg-white"
        initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0.9, 0, 0.4, 0] }}
        transition={{ duration: 1.2, times: [0, 0.3, 0.35, 0.45, 0.5, 0.6] }} />
      {/* Raio */}
      <motion.svg viewBox="0 0 120 300" className="absolute h-3/4"
        initial={{ opacity: 0, scaleY: 0 }} animate={{ opacity: 1, scaleY: 1 }}
        transition={{ delay: 0.3, duration: 0.2 }}
        style={{ filter: "drop-shadow(0 0 20px #facc15) drop-shadow(0 0 40px #fde047)" }}>
        <polygon points="70,0 20,140 55,140 35,300 100,120 60,120 90,0"
          fill="#fde047" stroke="#facc15" strokeWidth="2" strokeLinejoin="round" />
      </motion.svg>
      <motion.img src={ICON} alt="" className="absolute w-44 z-10"
        initial={{ opacity: 0, scale: 1.5 }} animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.8, duration: 0.5 }}
        style={{ filter: "drop-shadow(0 0 30px rgba(250,204,21,0.6))" }} />
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 }}
        className="absolute bottom-16 text-yellow-300 text-xs tracking-[0.5em] font-bold">
        ENERGIA QUE MOVE
      </motion.div>
    </div>
  );
}

export const ALL_SPLASHES = [
  { id: 1, name: "Letter Drop", tag: "com logo", Comp: S1_LetterDrop, desc: "Ícone aterrissa, letras de VoltiCar caem do céu com bounce" },
  { id: 2, name: "Charge Meter", tag: "com logo", Comp: S2_ChargeMeter, desc: "Bateria enchendo 0→100% — recarga elétrica" },
  { id: 3, name: "Circuit Trace", tag: "com logo", Comp: S3_Circuit, desc: "Circuito desenhando conexões até revelar o logo" },
  { id: 4, name: "Road Horizon", tag: "sem logo", Comp: S4_Road, desc: "Estrada em perspectiva ao amanhecer — 'A jornada começa aqui'" },
  { id: 5, name: "Plug Connect", tag: "com logo", Comp: S5_PlugConnect, desc: "Plug encaixando na tomada com pulso de energia" },
  { id: 6, name: "Radar Map", tag: "sem logo", Comp: S6_Radar, desc: "Radar varrendo eletropostos próximos" },
  { id: 7, name: "OBD Gauge", tag: "com logo", Comp: S7_ObdGauge, desc: "Ponteiro do diagnóstico OBD-II varrendo a escala" },
  { id: 8, name: "Particle Logo", tag: "com logo", Comp: S8_Particles, desc: "Partículas se condensam formando o ícone" },
  { id: 9, name: "Speed Test", tag: "sem logo", Comp: S9_SpeedTest, desc: "Contador 0-100 km/h subindo — aceleração instantânea" },
  { id: 10, name: "Community Pulse", tag: "sem logo", Comp: S10_Community, desc: "Rede de motoristas conectados pulsando" },
  { id: 11, name: "Lightning Strike", tag: "com logo", Comp: S11_Lightning, desc: "Raio cortando a tela com flash e revelação do logo" },
];
