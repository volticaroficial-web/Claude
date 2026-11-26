import { useState, useEffect, useMemo } from "react";
import { useLocation, Link } from "wouter";
import { Link as RouterLink } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import {
  Tag, MessageCircle, Car, ExternalLink, Loader2, Eye, MousePointerClick,
  AlertCircle, FileText, Plus, CheckCircle2, LineChart as LineChartIcon,
  Wrench, BatteryCharging, Heart, MoreHorizontal, ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MeusAnunciosPanel } from "@/page-components/painel";
import WorkshopQuotesTab from "@/page-components/workshop-quotes-tab";
import CrmIntegrationCard from "@/components/crm-integration-card";
import { DeleteAccountCard } from "@/components/delete-account-card";
import { RateAppCard } from "@/components/rate-app-card";
import { useServerFn } from "@tanstack/react-start";
import { listQuotes, type QuoteListRow } from "@/lib/quotes.functions";
import { StatusBadge, fmtBRL, fmtDateTime } from "@/page-components/quotes-shared";
import { AddVehicleModal, type AddVehiclePrefill } from "@/components/add-vehicle-modal";
import { useUserVehicles } from "@/hooks/use-garage";
import { getMyListingStats, type ListingStat } from "@/lib/listing-stats.functions";
import { syncMyVolticarListings } from "@/lib/volticar-sync.functions";
import { apiFetch } from "@/lib/api-fetch";
import { ConsoleShell, type ConsoleSection, type ConsoleSuggestion } from "@/components/painel/console-shell";
import { Kpi, Panel, EmptyState, SkeletonRows } from "@/components/painel/widgets";
import { toast } from "@/hooks/use-toast";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell,
} from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function formatPrice(price: number | null) {
  if (!price) return "Consulte";
  return price.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function normalize(s: any) {
  return String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

const CLICK_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  phone: "Telefone",
  external: "Site do anúncio",
  share: "Compartilhar",
  favorite: "Favoritar",
};

const SECTION_META: Record<ConsoleSection, { title: string; subtitle: string; search: string | null }> = {
  dashboard: { title: "Dashboard", subtitle: "Resumo da sua atividade na VoltiCar", search: "Pesquisar anúncio…" },
  veiculos: { title: "Meus Veículos", subtitle: "Anúncios publicados na VoltiCar", search: "Pesquisar veículo…" },
  estatisticas: { title: "Estatísticas", subtitle: "Desempenho real dos seus anúncios", search: "Filtrar anúncio…" },
  orcamentos: { title: "Orçamentos", subtitle: "Solicitações enviadas e recebidas", search: "Pesquisar por oficina, nº ou status…" },
  servicos: { title: "Meus Serviços", subtitle: "Oficinas e serviços anunciados", search: null },
  conta: { title: "Minha Conta", subtitle: "Dados, integrações e privacidade", search: null },
};

export default function MeuPainel() {
  const { user, loading: authLoading, logout } = useAuth();
  const [, navigate] = useLocation();
  const [section, setSection] = useState<ConsoleSection>("dashboard");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | "ativos" | "sem-dados">("todos");

  const [listings, setListings] = useState<any[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [mapped, setMapped] = useState(false);
  const [hasWorkshops, setHasWorkshops] = useState(false);
  const [quotes, setQuotes] = useState<QuoteListRow[] | null>(null);
  const [listingStats, setListingStats] = useState<Record<string, ListingStat>>({});
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [prefill, setPrefill] = useState<AddVehiclePrefill | null>(null);

  const fetchQuotes = useServerFn(listQuotes);
  const fetchListingStats = useServerFn(getMyListingStats);
  const syncListings = useServerFn(syncMyVolticarListings);
  const { data: userVehicles } = useUserVehicles(!!user);

  // aba via querystring (?aba=veiculos)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const aba = new URLSearchParams(window.location.search).get("aba") as ConsoleSection | null;
    if (aba && aba in SECTION_META) setSection(aba);
  }, []);

  function selectSection(s: ConsoleSection) {
    setSection(s);
    setSearch("");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("aba", s);
      window.history.replaceState({}, "", url.toString());
    }
  }

  /** Vai para uma seção mantendo (ou definindo) o termo de busca. */
  function goToSection(s: ConsoleSection, term: string) {
    setSection(s);
    setSearch(term);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("aba", s);
      window.history.replaceState({}, "", url.toString());
    }
  }

  function isListingInGarage(car: any): boolean {
    if (!userVehicles?.length) return false;
    const b = normalize(car.marca);
    const m = normalize(car.modelo);
    const y = car.ano ? Number(car.ano) : null;
    if (!b || !m) return false;
    return userVehicles.some((uv) => {
      const vb = normalize(uv.brand?.name || uv.vehicle.brandText);
      const vm = normalize(uv.model?.name || uv.vehicle.modelText);
      const vy = uv.vehicle.purchaseYear;
      const brandMatch = vb === b || vb.includes(b) || b.includes(vb);
      const modelMatch = vm === m || vm.includes(m) || m.includes(vm);
      const yearMatch = !y || !vy || Math.abs(vy - y) <= 1;
      return brandMatch && modelMatch && yearMatch;
    });
  }

  function handleAddListingToGarage(car: any) {
    setPrefill({
      brand: car.marca || "",
      model: car.modelo || "",
      year: car.ano || undefined,
      color: car.cor || undefined,
      nickname: car.nome || undefined,
      currentKm: car.quilometragem ?? undefined,
    });
    setAddModalOpen(true);
  }

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/entrar?returnTo=/meu-painel"); return; }
    if (user.role === "admin") { navigate("/admin"); return; }

    loadListings();

    // Vincula automaticamente (uma vez por sessão) os anúncios que o usuário
    // já tem no site principal, pelo e-mail da conta.
    const flag = `vc-sync-listings:${user.id}`;
    if (typeof window !== "undefined" && !sessionStorage.getItem(flag)) {
      sessionStorage.setItem(flag, "1");
      syncListings()
        .then((res) => { if (res?.count) loadListings(); })
        .catch(() => {});
    }

    apiFetch(`${BASE}/api/workshops/mine`)
      .then(r => r.ok ? r.json() : { workshops: [] })
      .then(d => setHasWorkshops(Array.isArray(d.workshops) && d.workshops.length > 0))
      .catch(() => {});

    fetchQuotes({ data: { scope: "client" } }).then(r => setQuotes(r.items)).catch(() => setQuotes([]));

    fetchListingStats()
      .then(list => {
        const map: Record<string, ListingStat> = {};
        for (const s of list) map[s.listing_id] = s;
        setListingStats(map);
      })
      .catch(() => {});
  }, [user, authLoading, fetchQuotes]);

  function loadListings() {
    setListingsLoading(true);
    return apiFetch(`${BASE}/api/user/my-listings`)
      .then(r => r.ok ? r.json() : { results: [], mapped: false })
      .then(data => { setListings(data.results ?? []); setMapped(data.mapped ?? false); })
      .catch(() => {})
      .finally(() => setListingsLoading(false));
  }

  async function handleSyncListings() {
    setSyncing(true);
    try {
      const res = await syncListings();
      await loadListings();
      toast(
        res?.count
          ? { title: "Anúncios sincronizados", description: `${res.count} anúncio(s) do site VoltiCar.` }
          : { title: "Nada novo por aqui", description: "Não encontramos anúncios no site VoltiCar com o seu e-mail." },
      );
    } catch {
      toast({ variant: "destructive", title: "Não foi possível sincronizar", description: "Tente novamente em instantes." });
    } finally {
      setSyncing(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/classificados");
  }

  const totals = useMemo(() => {
    const stats = Object.values(listingStats);
    const views = stats.reduce((a, s) => a + (s.views ?? 0), 0);
    const clicks = stats.reduce((a, s) => a + (s.clicks ?? 0), 0);
    const byType: Record<string, number> = {};
    for (const s of stats) {
      for (const [k, v] of Object.entries(s.clicks_by_type ?? {})) byType[k] = (byType[k] ?? 0) + Number(v || 0);
    }
    return { views, clicks, byType };
  }, [listingStats]);

  const filteredListings = useMemo(() => {
    const q = normalize(search);
    return listings.filter((car) => {
      const st = listingStats[String(car.id)];
      if (statusFilter === "ativos" && !(st && st.views > 0)) return false;
      if (statusFilter === "sem-dados" && st && st.views > 0) return false;
      if (!q) return true;
      const hay = normalize(
        `${car.nome} ${car.marca} ${car.modelo} ${car.ano} ${car.cidade} ${car.estado ?? ""} ${car.cor ?? ""} ${car.sistema ?? ""} ${car.id}`,
      );
      return q.split(" ").every((t) => hay.includes(t));
    });
  }, [listings, search, statusFilter, listingStats]);

  /** Estatísticas filtradas pelo termo de busca (título do anúncio ou id). */
  const filteredStats = useMemo(() => {
    const q = normalize(search);
    const all = Object.values(listingStats);
    if (!q) return all;
    return all.filter((s) => {
      const hay = normalize(`${s.title ?? ""} ${s.listing_id}`);
      return q.split(" ").every((t) => hay.includes(t));
    });
  }, [listingStats, search]);

  /** Orçamentos filtrados por nº, oficina ou status. */
  const filteredQuotes = useMemo(() => {
    const q = normalize(search);
    if (!quotes) return null;
    if (!q) return quotes;
    return quotes.filter((item) => {
      const hay = normalize(
        `${item.id} ${(item.workshop_snapshot as any)?.name ?? ""} ${item.workshop_id} ${item.status}`,
      );
      return q.split(" ").every((t) => hay.includes(t));
    });
  }, [quotes, search]);

  const viewsChart = useMemo(
    () =>
      filteredStats
        .filter(s => (s.views ?? 0) > 0)
        .sort((a, b) => b.views - a.views)
        .slice(0, 8)
        .map(s => ({
          name: (s.title ?? `#${s.listing_id}`).slice(0, 22),
          Visualizações: s.views,
          Cliques: s.clicks,
        })),
    [filteredStats],
  );

  const clicksChart = useMemo(() => {
    const byType: Record<string, number> = {};
    for (const s of filteredStats) {
      for (const [k, v] of Object.entries(s.clicks_by_type ?? {})) byType[k] = (byType[k] ?? 0) + Number(v || 0);
    }
    return Object.entries(byType)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => ({ name: CLICK_LABELS[k] ?? k, Cliques: v }));
  }, [filteredStats]);

  /** Sugestões exibidas abaixo da barra de pesquisa enquanto o usuário digita. */
  const suggestions = useMemo<ConsoleSuggestion[]>(() => {
    const term = search.trim();
    if (!term || !SECTION_META[section].search) return [];
    const out: ConsoleSuggestion[] = [];

    for (const car of filteredListings.slice(0, 6)) {
      const st = listingStats[String(car.id)];
      out.push({
        id: `listing-${car.id}`,
        label: car.nome || `${car.marca ?? ""} ${car.modelo ?? ""}`.trim() || `Anúncio #${car.id}`,
        sub: [car.ano, car.cidade, formatPrice(car.preco), st ? `${st.views} views` : null]
          .filter(Boolean).join(" · "),
        group: "Veículo",
        onSelect: () => goToSection("veiculos", car.nome || String(car.id)),
      });
    }

    for (const q of (filteredQuotes ?? []).slice(0, 4)) {
      const name = (q.workshop_snapshot as any)?.name ?? `Oficina #${q.workshop_id}`;
      out.push({
        id: `quote-${q.id}`,
        label: `Orçamento #${q.id} — ${name}`,
        sub: [q.status, q.total ? fmtBRL(q.total) : null].filter(Boolean).join(" · "),
        group: "Orçamento",
        onSelect: () => navigate(`/meu-painel/orcamentos?orcamento=${q.id}`),
      });
    }

    for (const s of filteredStats.filter((s) => (s.views ?? 0) > 0).slice(0, 3)) {
      const id = `stat-${s.listing_id}`;
      if (out.some((o) => o.label === (s.title ?? ""))) continue;
      out.push({
        id,
        label: s.title ?? `Anúncio #${s.listing_id}`,
        sub: `${s.views} visualizações · ${s.clicks} contatos`,
        group: "Estatística",
        onSelect: () => goToSection("estatisticas", s.title ?? String(s.listing_id)),
      });
    }

    return out.slice(0, 10);
  }, [search, section, filteredListings, filteredQuotes, filteredStats, listingStats]);

  if (authLoading) {
    return (
      <div className="min-h-[100dvh] grid place-items-center bg-background">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return null;

  const meta = SECTION_META[section];

  return (
    <ConsoleShell
      active={section}
      onSelect={selectSection}
      title={meta.title}
      subtitle={meta.subtitle}
      search={search}
      onSearch={setSearch}
      searchPlaceholder={meta.search}
      suggestions={suggestions}
      user={{ name: user.name, email: user.email }}
      onLogout={handleLogout}
      actions={
        <Button asChild size="sm" className="h-9">
          <a href="https://volticar.com.br/login-register/" target="_blank" rel="noopener noreferrer">
            <Plus className="w-4 h-4 mr-1.5" /> Anunciar
          </a>
        </Button>
      }
    >
      {section === "dashboard" && (
        <>
          {search.trim() && (
            <Panel
              title={`Resultados para “${search.trim()}”`}
              description={`${filteredListings.length} anúncio(s) · ${filteredQuotes?.length ?? 0} orçamento(s)`}
              action={<Button variant="ghost" size="sm" onClick={() => setSearch("")}>Limpar</Button>}
            >
              {filteredListings.length === 0 && (filteredQuotes?.length ?? 0) === 0 ? (
                <EmptyState Icon={Car} title="Nada encontrado" description="Tente outro termo de pesquisa." />
              ) : (
                <ul className="divide-y divide-border">
                  {filteredListings.slice(0, 6).map((car) => {
                    const st = listingStats[String(car.id)];
                    return (
                      <li key={`l-${car.id}`}>
                        <button
                          type="button"
                          onClick={() => selectSection("veiculos")}
                          className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-surface-2 transition-colors"
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold truncate">{car.nome}</span>
                            <span className="block text-[11px] text-muted-foreground truncate">
                              {car.ano ?? "—"}{car.cidade ? ` · ${car.cidade}` : ""} · {formatPrice(car.preco)}
                            </span>
                          </span>
                          <span className="text-[11px] text-muted-foreground shrink-0 flex items-center gap-1">
                            <Eye className="w-3 h-3" />{st ? st.views.toLocaleString("pt-BR") : "—"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {(filteredQuotes ?? []).slice(0, 4).map((q) => (
                    <li key={`q-${q.id}`}>
                      <RouterLink to="/meu-painel/orcamentos" search={{ orcamento: q.id }} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-2 transition-colors">
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold truncate">
                            Orçamento #{q.id} — {(q.workshop_snapshot as any)?.name ?? `Oficina #${q.workshop_id}`}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">{fmtDateTime(q.updated_at)}</span>
                        </span>
                        <span className="text-sm font-extrabold text-primary shrink-0">{q.total ? fmtBRL(q.total) : "—"}</span>
                      </RouterLink>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Kpi label="Anúncios" value={listings.length} Icon={Tag} tone="primary" hint="publicados na VoltiCar" />
            <Kpi label="Visualizações" value={totals.views.toLocaleString("pt-BR")} Icon={Eye} hint="somadas em todos os anúncios" />
            <Kpi label="Contatos" value={totals.clicks.toLocaleString("pt-BR")} Icon={MousePointerClick} hint="cliques de contato" />
            <Kpi label="Orçamentos" value={quotes?.length ?? "—"} Icon={FileText} hint="solicitados por você" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Kpi label="Na garagem" value={userVehicles?.length ?? 0} Icon={BatteryCharging} />
            <Kpi label="Serviços" value={hasWorkshops ? "Ativo" : "—"} Icon={Wrench} hint={hasWorkshops ? "oficina cadastrada" : "nenhum cadastro"} />
            <Kpi label="WhatsApp" value={totals.byType.whatsapp ?? 0} Icon={MessageCircle} />
            <Kpi label="Favoritos" value={totals.byType.favorite ?? 0} Icon={Heart} hint="recebidos nos anúncios" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Panel className="xl:col-span-2" title="Desempenho por anúncio" description="Dados reais de visualizações e contatos">
              {viewsChart.length === 0 ? (
                <EmptyState Icon={LineChartIcon} title="Sem dados de audiência ainda" description="Assim que seus anúncios receberem visitas, os gráficos aparecem aqui." />
              ) : (
                <div className="h-[280px] p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={viewsChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--vc-border, 220 14% 90%))" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-18} textAnchor="end" height={54} />
                      <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                      <Tooltip cursor={{ fill: "rgba(0,168,92,.06)" }} contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                      <Bar dataKey="Visualizações" radius={[6, 6, 0, 0]} fill="var(--color-primary)" />
                      <Bar dataKey="Cliques" radius={[6, 6, 0, 0]} fill="rgba(0,168,92,.35)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel title="Orçamentos recentes" action={<Button variant="ghost" size="sm" onClick={() => selectSection("orcamentos")}>Ver todos</Button>}>
              {quotes === null ? (
                <SkeletonRows rows={3} />
              ) : quotes.length === 0 ? (
                <EmptyState Icon={FileText} title="Nenhum orçamento" description="Solicite orçamentos em oficinas do marketplace." />
              ) : (
                <ul className="divide-y divide-border">
                  {quotes.slice(0, 5).map(q => (
                    <li key={q.id}>
                      <RouterLink to="/meu-painel/orcamentos" search={{ orcamento: q.id }} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-surface-2 transition-colors">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-xs font-bold text-muted-foreground">#{q.id}</span>
                            <StatusBadge status={q.status} />
                          </div>
                          <p className="text-sm font-semibold truncate">{(q.workshop_snapshot as any)?.name ?? `Oficina #${q.workshop_id}`}</p>
                          <p className="text-[11px] text-muted-foreground">{fmtDateTime(q.updated_at)}</p>
                        </div>
                        <span className="text-sm font-extrabold text-primary shrink-0">{q.total ? fmtBRL(q.total) : "—"}</span>
                      </RouterLink>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}

      {section === "veiculos" && (
        <Panel
          title={`${filteredListings.length} anúncio(s)`}
          description={mapped ? "Sincronizados com o volticar.com.br" : "Conta ainda não vinculada"}
          action={
            <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleSyncListings} disabled={syncing}>
              {syncing ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : null}
              Sincronizar agora
            </Button>
            <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
              {([["todos", "Todos"], ["ativos", "Com visitas"], ["sem-dados", "Sem visitas"]] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStatusFilter(id)}
                  className={`px-2.5 py-1 rounded-md text-[12px] font-semibold transition-colors ${
                    statusFilter === id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            </div>
          }
        >
          {listingsLoading ? (
            <SkeletonRows rows={5} />
          ) : !mapped ? (
            <EmptyState
              Icon={AlertCircle}
              title="Conta ainda não vinculada"
              description="Seus anúncios do volticar.com.br são vinculados automaticamente pelo seu e-mail."
              action={
                <Button size="sm" onClick={handleSyncListings} disabled={syncing}>
                  {syncing ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : null}
                  Sincronizar agora
                </Button>
              }
            />
          ) : filteredListings.length === 0 ? (
            <EmptyState
              Icon={Car}
              title="Nenhum veículo encontrado"
              description={search ? "Tente outro termo de pesquisa." : "Você ainda não tem veículos anunciados."}
              action={
                <Button asChild size="sm">
                  <a href="https://volticar.com.br" target="_blank" rel="noopener noreferrer">
                    Anunciar na VoltiCar <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
                  </a>
                </Button>
              }
            />
          ) : (
            <>
              {/* Tabela — desktop */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-[11px] uppercase tracking-wider text-muted-foreground bg-surface-2 border-b border-border">
                    <tr>
                      <th className="text-left font-semibold px-4 py-2.5">Veículo</th>
                      <th className="text-left font-semibold px-3 py-2.5">Ano</th>
                      <th className="text-left font-semibold px-3 py-2.5">Preço</th>
                      <th className="text-left font-semibold px-3 py-2.5">Local</th>
                      <th className="text-right font-semibold px-3 py-2.5">Visitas</th>
                      <th className="text-right font-semibold px-3 py-2.5">Contatos</th>
                      <th className="px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredListings.map((car) => {
                      const st = listingStats[String(car.id)];
                      const thumb = car.thumbnail ?? car.galeria?.[0];
                      const href = typeof car.url === "string" && /^https?:\/\//.test(car.url) ? car.url : `/classificados/${car.id}`;
                      return (
                        <tr key={car.id} className="hover:bg-surface-2 transition-colors">
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="h-10 w-14 shrink-0 rounded-md bg-muted overflow-hidden grid place-items-center">
                                {thumb ? <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Car className="w-4 h-4 text-muted-foreground/40" />}
                              </span>
                              <div className="min-w-0">
                                <p className="font-semibold truncate max-w-[240px]">{car.nome}</p>
                                <p className="text-[11px] text-muted-foreground truncate">{car.sistema ?? "—"}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground">{car.ano ?? "—"}</td>
                          <td className="px-3 py-2.5 font-semibold text-primary whitespace-nowrap">{formatPrice(car.preco)}</td>
                          <td className="px-3 py-2.5 text-muted-foreground truncate max-w-[150px]">{car.cidade ? `${car.cidade}${car.estado ? `, ${car.estado}` : ""}` : "—"}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{st ? st.views.toLocaleString("pt-BR") : "—"}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{st ? st.clicks.toLocaleString("pt-BR") : "—"}</td>
                          <td className="px-3 py-2.5 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button type="button" aria-label="Ações" className="h-8 w-8 grid place-items-center rounded-md hover:bg-background transition-colors">
                                  <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                  <a href={href} target="_blank" rel="noopener noreferrer">Ver anúncio</a>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => {
                                    navigator.clipboard?.writeText(typeof car.url === "string" ? car.url : `${window.location.origin}/classificados/${car.id}`);
                                    toast({ title: "Link copiado" });
                                  }}
                                >
                                  Compartilhar link
                                </DropdownMenuItem>
                                {!isListingInGarage(car) && (
                                  <DropdownMenuItem onClick={() => handleAddListingToGarage(car)}>
                                    Adicionar à garagem
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Lista — mobile */}
              <ul className="md:hidden divide-y divide-border">
                {filteredListings.map((car) => {
                  const st = listingStats[String(car.id)];
                  const thumb = car.thumbnail ?? car.galeria?.[0];
                  return (
                    <li key={car.id} className="p-3">
                      <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-3">
                        <span className="h-16 w-16 rounded-lg bg-muted overflow-hidden grid place-items-center shrink-0">
                          {thumb ? <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Car className="w-5 h-5 text-muted-foreground/40" />}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{car.nome}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {car.ano ?? "—"}
                            {car.cidade ? ` · ${car.cidade}` : ""}
                            {car.quilometragem != null ? ` · ${car.quilometragem.toLocaleString("pt-BR")} km` : ""}
                          </p>
                          <div className="mt-1.5 flex items-center gap-3 flex-wrap">
                            <span className="text-sm font-extrabold text-primary">{formatPrice(car.preco)}</span>
                            <span className="text-[11px] text-muted-foreground flex items-center gap-1"><Eye className="w-3 h-3" />{st ? st.views.toLocaleString("pt-BR") : "—"}</span>
                            <span className="text-[11px] text-muted-foreground flex items-center gap-1"><MousePointerClick className="w-3 h-3" />{st ? st.clicks.toLocaleString("pt-BR") : "—"}</span>
                          </div>
                          {isListingInGarage(car) ? (
                            <p className="mt-2 text-[11px] text-primary font-semibold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Na sua garagem</p>
                          ) : (
                            <Button size="sm" variant="outline" className="mt-2 h-8 text-xs" onClick={() => handleAddListingToGarage(car)}>
                              <Plus className="w-3.5 h-3.5 mr-1" /> Adicionar à garagem
                            </Button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Panel>
      )}

      {section === "estatisticas" && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <Panel title="Visualizações por anúncio" description="Top 8 — dados reais">
            {viewsChart.length === 0 ? (
              <EmptyState Icon={Eye} title="Sem dados" description="Nenhuma visita registrada nos seus anúncios até agora." />
            ) : (
              <div className="h-[320px] p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart layout="vertical" data={viewsChart} margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={110} />
                    <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                    <Bar dataKey="Visualizações" radius={[0, 6, 6, 0]} fill="var(--color-primary)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>

          <Panel title="Contatos por canal" description="Cliques reais registrados">
            {clicksChart.length === 0 ? (
              <EmptyState Icon={MousePointerClick} title="Sem contatos registrados" description="Cliques em WhatsApp, telefone e compartilhamento aparecem aqui." />
            ) : (
              <div className="h-[320px] p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={clicksChart} margin={{ top: 8, right: 8, left: -18 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                    <Bar dataKey="Cliques" radius={[6, 6, 0, 0]}>
                      {clicksChart.map((_, i) => (
                        <Cell key={i} fill={i === 0 ? "var(--color-primary)" : "rgba(0,168,92,.35)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>

          <Panel className="xl:col-span-2" title="Detalhamento por anúncio">
            {filteredStats.length === 0 ? (
              <EmptyState
                Icon={LineChartIcon}
                title={search ? "Nenhum anúncio encontrado" : "Sem dados"}
                description={search ? "Tente outro termo de pesquisa." : "Nada registrado ainda."}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-[11px] uppercase tracking-wider text-muted-foreground bg-surface-2 border-b border-border">
                    <tr>
                      <th className="text-left font-semibold px-4 py-2.5">Anúncio</th>
                      <th className="text-right font-semibold px-3 py-2.5">Visitas</th>
                      <th className="text-right font-semibold px-3 py-2.5">Contatos</th>
                      <th className="text-left font-semibold px-3 py-2.5">Última visita</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredStats
                      .sort((a, b) => b.views - a.views)
                      .map((s) => (
                        <tr key={s.listing_id} className="hover:bg-surface-2 transition-colors">
                          <td className="px-4 py-2.5 font-medium truncate max-w-[320px]">{s.title ?? `#${s.listing_id}`}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{s.views.toLocaleString("pt-BR")}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{s.clicks.toLocaleString("pt-BR")}</td>
                          <td className="px-3 py-2.5 text-muted-foreground">{s.last_view_at ? fmtDateTime(s.last_view_at) : "Sem dados"}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}

      {section === "orcamentos" && (
        <div className="space-y-4">
          <Panel
            title={search ? `Orçamentos — ${filteredQuotes?.length ?? 0} resultado(s)` : "Orçamentos solicitados"}
            action={<Button variant="outline" size="sm" onClick={() => navigate("/meu-painel/orcamentos")}>Abrir lista completa</Button>}
          >
            {filteredQuotes === null ? (
              <SkeletonRows rows={4} />
            ) : filteredQuotes.length === 0 ? (
              search ? (
                <EmptyState Icon={FileText} title="Nenhum orçamento encontrado" description="Tente outro termo de pesquisa." />
              ) : (
                <EmptyState Icon={FileText} title="Nenhum orçamento solicitado" description="Peça orçamentos às oficinas e serviços do marketplace." action={<Button size="sm" asChild><Link href="/oficinas">Ver oficinas</Link></Button>} />
              )
            ) : (
              <ul className="divide-y divide-border">
                {filteredQuotes.map(q => (
                  <li key={q.id}>
                    <RouterLink to="/meu-painel/orcamentos" search={{ orcamento: q.id }} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-surface-2 transition-colors">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-bold text-muted-foreground">#{q.id}</span>
                          <StatusBadge status={q.status} />
                        </div>
                        <p className="text-sm font-semibold truncate">{(q.workshop_snapshot as any)?.name ?? `Oficina #${q.workshop_id}`}</p>
                        <p className="text-[11px] text-muted-foreground">{fmtDateTime(q.updated_at)}</p>
                      </div>
                      <span className="text-sm font-extrabold text-primary shrink-0">{q.total ? fmtBRL(q.total) : "—"}</span>
                    </RouterLink>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {hasWorkshops && (
            <Panel title="Orçamentos recebidos">
              <div className="p-4"><WorkshopQuotesTab /></div>
            </Panel>
          )}
        </div>
      )}

      {section === "servicos" && (
        <div className="space-y-4">
          <MeusAnunciosPanel />
        </div>
      )}

      {section === "conta" && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          <Panel title="Perfil">
            <div className="p-4 space-y-3">
              <div className="flex items-center gap-3">
                <span className="h-12 w-12 grid place-items-center rounded-xl bg-primary/15 text-primary font-bold">
                  {user.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="font-bold truncate">{user.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
              </div>
              {user.emailVerified ? (
                <p className="text-xs text-primary font-semibold flex items-center gap-1.5"><ShieldCheck className="w-4 h-4" /> E-mail verificado</p>
              ) : (
                <Badge variant="outline" className="text-xs border-amber-400/50 text-amber-600 bg-amber-50">E-mail pendente de verificação</Badge>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" asChild><Link href="/garagem">Minha Garagem</Link></Button>
                <Button variant="outline" size="sm" asChild><Link href="/favoritos">Favoritos</Link></Button>
                <Button variant="ghost" size="sm" className="text-destructive" onClick={handleLogout}>Sair da conta</Button>
              </div>
            </div>
          </Panel>

          <div className="space-y-4">
            <CrmIntegrationCard />
            <RateAppCard />
            <DeleteAccountCard />
          </div>
        </div>
      )}

      <AddVehicleModal
        open={addModalOpen}
        onClose={() => { setAddModalOpen(false); setPrefill(null); }}
        prefill={prefill}
      />
    </ConsoleShell>
  );
}
