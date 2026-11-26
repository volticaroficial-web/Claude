import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { Heart, Car, Store, ChevronRight } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { useListingFavorites } from "@/hooks/use-listing-favorites";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Listing = {
  id: number;
  nome?: string;
  thumbnail?: string;
  preco?: number | string;
  cidade?: string;
  estado?: string;
};

export default function FavoritosPage() {
  const [, navigate] = useLocation();
  const { favorites: favWorkshops } = useFavorites();
  const { ids: favListingIds } = useListingFavorites();

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      if (favListingIds.length === 0) {
        if (!cancelled) {
          setListings([]);
          setLoading(false);
        }
        return;
      }
      try {
        const results = await Promise.all(
          favListingIds.map(async (id) => {
            try {
              const r = await fetch(`${BASE}/api/classificados/${id}`, { credentials: "include" });
              if (!r.ok) return null;
              const data = await r.json();
              return { ...data, id } as Listing;
            } catch {
              return null;
            }
          }),
        );
        if (!cancelled) {
          setListings(results.filter((x): x is Listing => !!x));
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [favListingIds]);

  const empty = favWorkshops.length === 0 && favListingIds.length === 0;

  return (
    <Layout>
      <div className="container mx-auto px-4 py-6 max-w-5xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
            <Heart className="w-5 h-5 text-red-500 fill-red-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Meus Favoritos</h1>
            <p className="text-sm text-muted-foreground">Veículos e serviços salvos.</p>
          </div>
        </div>

        {empty && (
          <div className="border border-dashed rounded-2xl p-10 text-center">
            <Heart className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground mb-1">Você ainda não tem favoritos.</p>
            <p className="text-sm text-muted-foreground">
              Toque no coração em um veículo ou serviço para salvá-lo aqui.
            </p>
          </div>
        )}

        {favListingIds.length > 0 && (
          <section className="mb-10">
            <div className="flex items-center gap-2 mb-3">
              <Car className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Classificados</h2>
              <span className="text-sm text-muted-foreground">({favListingIds.length})</span>
            </div>
            {loading ? (
              <p className="text-sm text-muted-foreground">Carregando…</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {listings.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => navigate(`/classificados/${c.id}`)}
                    className="text-left bg-white rounded-xl overflow-hidden border border-gray-100 hover:border-primary/30 hover:shadow transition"
                  >
                    <div className="aspect-[4/3] bg-gray-100">
                      {c.thumbnail ? (
                        <img src={c.thumbnail} alt={c.nome ?? ""} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-300">
                          <Car className="w-8 h-8" />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="text-sm font-semibold line-clamp-1">{c.nome ?? `Anúncio #${c.id}`}</p>
                      {c.preco != null && (
                        <p className="text-xs text-primary font-bold mt-1">
                          {typeof c.preco === "number"
                            ? c.preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
                            : c.preco}
                        </p>
                      )}
                      {(c.cidade || c.estado) && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                          {[c.cidade, c.estado].filter(Boolean).join(" / ")}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {favWorkshops.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Store className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Oficinas e Serviços</h2>
              <span className="text-sm text-muted-foreground">({favWorkshops.length})</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {favWorkshops.map((w: any) => (
                <button
                  key={w.id}
                  onClick={() => navigate(w.slug ? `/oficina/${w.slug}` : `/oficinas`)}
                  className="flex items-center gap-3 bg-white rounded-xl border border-gray-100 p-3 text-left hover:border-primary/30 hover:shadow transition"
                >
                  <div className="w-14 h-14 rounded-lg bg-gray-100 overflow-hidden shrink-0">
                    {w.logoUrl ? (
                      <img src={w.logoUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <Store className="w-6 h-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{w.name ?? `Oficina #${w.id}`}</p>
                    {(w.city || w.state) && (
                      <p className="text-xs text-muted-foreground truncate">
                        {[w.city, w.state].filter(Boolean).join(" / ")}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </Layout>
  );
}
