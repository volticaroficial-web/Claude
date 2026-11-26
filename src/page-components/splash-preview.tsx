import { ALL_SPLASHES } from "@/components/splash-previews/all-splashes";

export default function SplashPreview() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-10 text-center">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">Animações de Abertura</h1>
          <p className="text-zinc-400 text-sm max-w-xl mx-auto">
            11 modelos inspirados no que a VoltiCar oferece: recarga, diagnóstico OBD, mapa de
            eletropostos, comunidade, aceleração, energia. Loop automático. Me responda com o número.
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
          {ALL_SPLASHES.map(({ id, name, tag, desc, Comp }) => (
            <div key={id} className="flex flex-col items-center">
              <div className="text-center mb-3 min-h-[72px]">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <span className="text-cyan-400 text-[10px] font-mono">MODELO {id}</span>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded ${tag === "com logo" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}`}>
                    {tag}
                  </span>
                </div>
                <h2 className="text-base font-bold">{name}</h2>
                <p className="text-zinc-500 text-[11px] mt-0.5 max-w-[220px] leading-tight">{desc}</p>
              </div>
              <div className="relative rounded-[2rem] border-[9px] border-zinc-800 shadow-2xl shadow-emerald-500/5 bg-black overflow-hidden"
                style={{ width: 230, height: 470 }}>
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-5 bg-zinc-900 rounded-b-2xl z-50" />
                <Comp />
              </div>
            </div>
          ))}
        </div>

        <footer className="mt-12 text-center text-zinc-500 text-sm">
          Diga o número escolhido (ex: "Modelo 1") para eu integrar no boot do app.
        </footer>
      </div>
    </div>
  );
}
