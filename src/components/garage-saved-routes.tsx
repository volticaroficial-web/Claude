import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Route as RouteIcon, Navigation, Star, Trash2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listSavedRoutes, toggleRouteFavorite, deleteSavedRoute } from "@/lib/route-planner.functions";
import { formatBRL } from "@/lib/format";
import { useLocation } from "wouter";

/** Rotas que a pessoa salvou no planejador de viagem da página Recarga. */
export function GarageSavedRoutes() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const fetchRoutes = useServerFn(listSavedRoutes);
  const toggleFn = useServerFn(toggleRouteFavorite);
  const deleteFn = useServerFn(deleteSavedRoute);

  const { data: routes, isLoading } = useQuery({
    queryKey: ["saved-routes"],
    queryFn: () => fetchRoutes(),
  });

  const toggle = useMutation({
    mutationFn: (v: { id: string; isFavorite: boolean }) => toggleFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-routes"] }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-routes"] }),
  });

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-br from-sky-500 to-blue-600 rounded-2xl p-5 text-white shadow-lg shadow-blue-500/20">
        <div className="flex items-center gap-2 mb-2">
          <RouteIcon className="w-5 h-5" />
          <h2 className="font-bold text-lg">Minhas Rotas</h2>
        </div>
        <p className="text-blue-100 text-sm">As viagens que você planejou, prontas para repetir.</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando rotas…</p>
      ) : !routes?.length ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center space-y-3">
          <p className="text-sm text-slate-600">Você ainda não salvou nenhuma rota.</p>
          <Button size="sm" onClick={() => navigate("/recarga")}>
            <Zap className="w-4 h-4 mr-1.5" /> Planejar uma viagem
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {routes.map((r) => (
            <div key={r.id} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-slate-900 font-bold text-sm truncate">{r.name}</p>
                  <p className="text-slate-500 text-xs mt-0.5">
                    {r.distanceKm ? `${Math.round(r.distanceKm)} km` : "—"}
                    {r.durationMin ? ` · ${Math.floor(r.durationMin / 60)}h${String(Math.round(r.durationMin % 60)).padStart(2, "0")}` : ""}
                    {` · ${r.stops.length} parada${r.stops.length === 1 ? "" : "s"}`}
                  </p>
                  {(r.energyCost !== null || r.tollCost !== null) && (
                    <p className="text-slate-500 text-xs mt-0.5">
                      {r.energyCost !== null && `Recarga ${formatBRL(r.energyCost)}`}
                      {r.energyCost !== null && r.tollCost !== null && " · "}
                      {r.tollCost !== null && `Pedágio ${formatBRL(r.tollCost)}`}
                    </p>
                  )}
                </div>
                <button
                  className="p-1.5 rounded-lg hover:bg-amber-50"
                  title={r.isFavorite ? "Remover dos favoritos" : "Marcar como favorita"}
                  onClick={() => toggle.mutate({ id: r.id, isFavorite: !r.isFavorite })}
                >
                  <Star className={`w-4 h-4 ${r.isFavorite ? "text-amber-500 fill-amber-500" : "text-slate-400"}`} />
                </button>
                <button className="p-1.5 rounded-lg hover:bg-red-50" title="Apagar rota" onClick={() => remove.mutate(r.id)}>
                  <Trash2 className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              <Button
                size="sm"
                className="w-full mt-3"
                onClick={() => {
                  const waypoints = r.stops.map((s) => `${s.lat},${s.lng}`).join("/");
                  window.open(
                    `https://www.google.com/maps/dir/${r.originLat},${r.originLng}/${waypoints ? waypoints + "/" : ""}${r.destLat},${r.destLng}`,
                    "_blank",
                  );
                }}
              >
                <Navigation className="w-3.5 h-3.5 mr-1.5" /> Iniciar rota
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
