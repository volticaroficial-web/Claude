import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "@/components/app-router-link";
import { Search, X, Car, ArrowRight, Wrench, Zap, ShoppingBag, FileText } from "lucide-react";

interface Item {
  id: number; nome: string; slug: string;
  marca: string | null; modelo: string | null; ano: string | null;
  cidade: string; estado: string; preco: number | null;
}

type RemoteHit = {
  kind: "oficina" | "eletroposto" | "produto";
  label: string;
  sub: string;
  href: string;
};

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
let cache: Item[] | null = null;

function norm(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const PAGES = [
  { label: "Mapa de recarga", href: "/mapa-recarga", keys: "mapa recarga eletroposto carregador" },
  { label: "Classificados", href: "/classificados", keys: "classificados anuncios veiculos comprar" },
  { label: "Oficinas", href: "/oficinas", keys: "oficinas servicos mecanico marketplace" },
  { label: "Minha garagem", href: "/garagem", keys: "garagem meus veiculos fipe" },
  { label: "Meu painel", href: "/meu-painel", keys: "painel conta perfil dashboard" },
  { label: "Guia técnico", href: "/guia", keys: "guia dicas artigos" },
];

/** Busca global do Hub com sugestões enquanto digita. */
export function HubSearch({ className = "" }: { className?: string }) {
  const [, navigate] = useLocation();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>(cache ?? []);
  const [remote, setRemote] = useState<RemoteHit[]>([]);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cache || q.trim().length < 2) return;
    let cancelled = false;
    fetch(`${BASE}/api/classificados?page=1&per_page=200`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (cancelled || !d) return;
        cache = (d.results ?? []) as Item[];
        setItems(cache);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [q]);

  // Oficinas / eletropostos / produtos (busca no servidor, com debounce)
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setRemote([]); return; }
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`${BASE}/api/search?q=${encodeURIComponent(term)}`)
        .then(r => (r.ok ? r.json() : null))
        .then(d => { if (!cancelled && d) setRemote((d.results ?? []) as RemoteHit[]); })
        .catch(() => {});
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q]);

  const suggestions = useMemo(() => {
    const termos = norm(q.trim()).split(/\s+/).filter(Boolean);
    if (termos.length === 0) return [];
    const veic = items
      .filter(v => {
        const hay = norm([v.nome, v.marca, v.modelo, v.ano, v.cidade, v.estado].filter(Boolean).join(" "));
        return termos.every(t => hay.includes(t));
      })
      .slice(0, 6)
      .map(v => ({
        kind: "veiculo" as const,
        label: v.nome || `${v.marca ?? ""} ${v.modelo ?? ""}`.trim(),
        sub: [v.ano, [v.cidade, v.estado].filter(Boolean).join(" - ")].filter(Boolean).join(" · "),
        href: `/classificados/${v.slug || v.id}`,
      }));
    const pages = PAGES
      .filter(p => termos.every(t => norm(`${p.label} ${p.keys}`).includes(t)))
      .slice(0, 3)
      .map(p => ({ kind: "pagina" as const, label: p.label, sub: "Página", href: p.href }));
    return [...veic, ...remote, ...pages];
  }, [q, items, remote]);

  const options = useMemo(() => {
    const term = q.trim();
    if (!term) return [];
    return [
      ...suggestions,
      { kind: "oficinas-todos" as const, label: `Oficinas e serviços para “${term}”`, sub: "Marketplace", href: `/oficinas?search=${encodeURIComponent(term)}` },
      { kind: "recarga-todos" as const, label: `Eletropostos em “${term}”`, sub: "Recarga", href: `/mapa-recarga?cidade=${encodeURIComponent(term)}` },
      { kind: "loja-todos" as const, label: `Produtos para “${term}”`, sub: "Loja", href: `/loja?busca=${encodeURIComponent(term)}` },
      { kind: "todos" as const, label: `Ver todos os resultados para “${term}”`, sub: "", href: `/classificados?busca=${encodeURIComponent(term)}` },
    ];
  }, [suggestions, q]);

  useEffect(() => { setActive(-1); }, [q]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function go(href: string) {
    setOpen(false);
    navigate(href);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    const target = options[active]?.href ?? (term ? `/classificados?busca=${encodeURIComponent(term)}` : "/classificados");
    go(target);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open || options.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => (i + 1) % options.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => (i <= 0 ? options.length - 1 : i - 1)); }
    else if (e.key === "Escape") setOpen(false);
  }

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <form onSubmit={submit} className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Buscar no hub…"
          aria-label="Busca global"
          className="vc-input"
        />
        {q && (
          <button
            type="button"
            onClick={() => { setQ(""); setOpen(false); }}
            aria-label="Limpar busca"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {open && options.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-card shadow-lg"
        >
          {options.map((o, i) => (
            <li key={`${o.href}-${i}`}>
              <button
                type="button"
                
                onMouseDown={(e) => { e.preventDefault(); go(o.href); }}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm border-b border-border/50 last:border-0 ${
                  i === active ? "bg-primary/10" : "hover:bg-muted/50"
                }`}
              >
                <HitIcon kind={o.kind} />
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.sub && <span className="shrink-0 text-xs text-muted-foreground">{o.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function HitIcon({ kind }: { kind: string }) {
  const cls = "h-3.5 w-3.5 shrink-0";
  if (kind === "oficina") return <Wrench className={`${cls} text-muted-foreground`} />;
  if (kind === "eletroposto") return <Zap className={`${cls} text-muted-foreground`} />;
  if (kind === "produto") return <ShoppingBag className={`${cls} text-muted-foreground`} />;
  if (kind === "pagina") return <FileText className={`${cls} text-muted-foreground`} />;
  if (kind === "veiculo") return <Car className={`${cls} text-muted-foreground`} />;
  return <ArrowRight className={`${cls} text-primary`} />;
}
