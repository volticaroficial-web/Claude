import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { VehicleReportCard } from "@/components/vehicle-report-card";
import { AddPlatePrompt } from "@/components/add-plate-prompt";
import { EditVehicleModal } from "@/components/edit-vehicle-modal";
import { motion, AnimatePresence } from "framer-motion";
import {
  Car, Plus, ChevronRight, Zap, Settings, Clock,
  Trash2, TrendingUp, Wrench, BarChart3, AlertCircle,
  Gauge, Battery, MapPin, ExternalLink, FileSearch, Pencil, Trophy, Tag, DollarSign,
  Calculator, Users, Newspaper, MessageCircle, Star, ArrowRight, Fuel
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useTheme } from "@/components/theme-provider";
import {
  useUserVehicles, useDeleteVehicle, useGarageStats, useUserReports, useAddVehicleFromPlate,
  useFipePrice,
  type UserVehicleWithDetails
} from "@/hooks/use-garage";

import { GarageNav } from "@/components/garage-nav";
import { getVehiclePhoto } from "@/lib/vehicle-photos";
import { AddVehicleModal } from "@/components/add-vehicle-modal";
import { GarageObdPromo } from "@/components/garage-obd-promo";
import { ApoiarBanner } from "@/components/apoiar-banner";
import { GarageSavedRoutes } from "@/components/garage-saved-routes";
import { PushPermissionBanner } from "@/components/push-permission-banner";
import { Route as RouteIcon } from "lucide-react";
import { toast } from "sonner";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell
} from "recharts";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

function vehicleTypeLabel(type: string) {
  if (type === "eletrico") return "Elétrico";
  if (type === "hibrido") return "Híbrido";
  if (type === "phev") return "Plug-in";
  return type;
}

function vehicleTypeColor(type: string) {
  if (type === "eletrico") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (type === "hibrido") return "bg-blue-50 text-blue-700 border-blue-200";
  if (type === "phev") return "bg-violet-50 text-violet-700 border-violet-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

function fmtBRL(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function VehicleFipeRow({ row }: { row: UserVehicleWithDetails }) {
  const { vehicle, version, model, brand } = row;
  const fipeBrand = vehicle.brandText ?? brand?.name ?? null;
  const fipeModel = vehicle.modelText ?? model?.name ?? null;
  const fipeYear = vehicle.purchaseYear ?? version?.year ?? null;
  const type = model?.type ?? "eletrico";
  const saved = vehicle.fipeBrandCode && vehicle.fipeModelCode && vehicle.fipeYearCode
    ? { brandCode: vehicle.fipeBrandCode, modelCode: vehicle.fipeModelCode, yearCode: vehicle.fipeYearCode }
    : null;
  const { data, isLoading } = useFipePrice(fipeBrand, fipeModel, fipeYear, type, version?.name ?? null, saved);
  if (!fipeBrand || !fipeModel || !fipeYear) return null;
  if (isLoading) {
    return (
      <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/50 flex items-center gap-2 text-[11px] text-slate-400">
        <DollarSign className="w-3 h-3" /> Consultando FIPE…
      </div>
    );
  }
  if (!data || data.source !== "fipe" || !data.prices?.length) return null;
  const p = data.prices[0];
  return (
    <div className="px-4 py-2 border-t border-slate-100 bg-amber-50/40 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-[9px] font-bold uppercase tracking-wider text-amber-700 shrink-0">FIPE</span>
        <span className="text-[10px] text-slate-500 truncate">{p.label}</span>
      </div>
      <span className="text-sm font-extrabold text-slate-900 shrink-0">{fmtBRL(p.price)}</span>
    </div>
  );
}

function formatMonth(monthStr: string) {
  const [y, m] = monthStr.split("-");
  return format(new Date(Number(y), Number(m) - 1, 1), "MMM", { locale: ptBR });
}

function SpendingChart({ data }: { data: { month: string; total: number }[] }) {
  if (!data.length) return null;
  const max = Math.max(...data.map((d) => d.total));
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center">
            <BarChart3 className="w-4 h-4 text-blue-600" />
          </div>
          <span className="text-slate-800 text-sm font-semibold">Gastos com manutenção</span>
        </div>
        <span className="text-slate-400 text-xs">últimos meses</span>
      </div>
      <ResponsiveContainer width="100%" height={100}>
        <BarChart data={data} margin={{ top: 2, right: 4, left: -24, bottom: 0 }}>
          <XAxis
            dataKey="month"
            tick={{ fill: "#94a3b8", fontSize: 10 }}
            tickFormatter={formatMonth}
            axisLine={false}
            tickLine={false}
          />
          <YAxis hide />
          <Tooltip
            cursor={false}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as { month: string; total: number };
              return (
                <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs shadow-md">
                  <p className="text-slate-500">{format(new Date(d.month + "-01"), "MMMM yyyy", { locale: ptBR })}</p>
                  <p className="text-slate-900 font-bold">R$ {d.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                </div>
              );
            }}
          />
          <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={32}>
            {data.map((entry, index) => (
              <Cell
                key={index}
                fill={entry.total === max ? "#2563eb" : "#e2e8f0"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function VehicleCard({ row, onSelect, onEdit, yearlyTotal }: { row: UserVehicleWithDetails; onSelect: (tab?: string) => void; onEdit?: () => void; yearlyTotal?: number }) {
  const { vehicle, version, model, brand } = row;
  const deleteVehicle = useDeleteVehicle();
  const [imgFailed, setImgFailed] = useState(false);

  const displayBrand = vehicle.brandText ?? brand?.name ?? "";
  const displayModel = vehicle.modelText ?? model?.name ?? "Veículo";
  const displayName = (vehicle.nickname || [displayBrand, displayModel].filter(Boolean).join(" ")).toUpperCase();
  const modelType = model?.type ?? "eletrico";
  const resolvedPhoto = getVehiclePhoto(displayBrand, displayModel) ?? model?.imageUrl ?? null;
  const photoUrl = imgFailed ? null : resolvedPhoto;


  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm(`Remover ${displayName} da garagem?`)) return;
    await deleteVehicle.mutateAsync(vehicle.id);
    toast.success("Veículo removido");
  }

  function handleEdit(e: React.MouseEvent) {
    e.stopPropagation();
    onEdit?.();
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      onClick={() => onSelect()}
      className="relative group cursor-pointer"
    >
      <div className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200">

        {/* Image strip */}
        {photoUrl ? (
          <div className="relative h-36 overflow-hidden">
            <img src={photoUrl} alt={displayName} className="w-full h-full object-cover" onError={() => setImgFailed(true)} loading="lazy" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/30 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
              <div>
                <Badge className={`${vehicleTypeColor(modelType)} text-xs border mb-1 font-semibold`}>{vehicleTypeLabel(modelType)}</Badge>
                <h3 className="text-white font-bold fluid-lg leading-tight drop-shadow title-clip-2">{displayName}</h3>
                {version && <p className="text-slate-300 text-xs">{version.year} · {version.name}</p>}
              </div>
              {vehicle.isDefault && (
                <Badge className="bg-blue-600 text-white border-0 text-xs">Principal</Badge>
              )}
            </div>
            {/* Edit/delete always visible on mobile */}
            <div className="absolute top-2 right-2 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all">
              <button
                onClick={handleEdit}
                className="p-1.5 rounded-lg bg-white/20 backdrop-blur hover:bg-blue-500/40 text-white transition-all"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleDelete}
                className="p-1.5 rounded-lg bg-white/20 backdrop-blur hover:bg-red-500/40 text-white transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="px-4 pt-4 pb-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  {vehicle.isDefault && (
                    <Badge className="bg-blue-600 text-white border-0 text-xs">Principal</Badge>
                  )}
                  <Badge className={`${vehicleTypeColor(modelType)} text-xs border font-semibold`}>{vehicleTypeLabel(modelType)}</Badge>
                </div>
                <h3 className="text-slate-900 font-bold fluid-lg title-clip-2">{displayName}</h3>
                {version
                  ? <p className="text-slate-500 text-sm">{version.year} · {version.name}</p>
                  : vehicle.purchaseYear
                    ? <p className="text-slate-500 text-sm">{vehicle.purchaseYear}</p>
                    : null
                }
              </div>
              <div className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all">
                <button onClick={handleEdit} className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-all">
                  <Pencil className="w-4 h-4" />
                </button>
                <button onClick={handleDelete} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FIPE row */}
        <VehicleFipeRow row={row} />

        {/* Stats row */}
        <div className="grid grid-cols-4 gap-0 border-t border-slate-100">
          <div className="py-3 px-3 text-center border-r border-slate-100">
            <Gauge className="w-3.5 h-3.5 text-blue-400 mx-auto mb-1" />
            <p className="text-slate-800 font-bold text-sm leading-none">{(vehicle.currentKm / 1000).toFixed(0)}k</p>
            <p className="text-slate-400 text-[10px] mt-0.5">km</p>
          </div>
          {version?.batteryKwh ? (
            <div className="py-3 px-3 text-center border-r border-slate-100">
              <Battery className="w-3.5 h-3.5 text-emerald-500 mx-auto mb-1" />
              <p className="text-slate-800 font-bold text-sm leading-none">{version.batteryKwh}</p>
              <p className="text-slate-400 text-[10px] mt-0.5">kWh</p>
            </div>
          ) : version?.motorHp ? (
            <div className="py-3 px-3 text-center border-r border-slate-100">
              <Zap className="w-3.5 h-3.5 text-orange-500 mx-auto mb-1" />
              <p className="text-slate-800 font-bold text-sm leading-none">{version.motorHp}</p>
              <p className="text-slate-400 text-[10px] mt-0.5">cv</p>
            </div>
          ) : <div className="border-r border-slate-100" />}
          {version?.rangeKm ? (
            <div className="py-3 px-3 text-center border-r border-slate-100">
              <MapPin className="w-3.5 h-3.5 text-violet-500 mx-auto mb-1" />
              <p className="text-slate-800 font-bold text-sm leading-none">{version.rangeKm}</p>
              <p className="text-slate-400 text-[10px] mt-0.5">km aut.</p>
            </div>
          ) : <div className="border-r border-slate-100" />}
          <div className="py-3 px-3 flex flex-col items-center justify-center">
            {yearlyTotal != null && yearlyTotal > 0 ? (
              <>
                <DollarSign className="w-3.5 h-3.5 text-orange-400 mb-1" />
                <p className="text-slate-800 font-bold text-sm leading-none">
                  {yearlyTotal >= 1000 ? `R$${(yearlyTotal / 1000).toFixed(1)}k` : `R$${yearlyTotal.toFixed(0)}`}
                </p>
                <p className="text-slate-400 text-[10px] mt-0.5">{new Date().getFullYear()}</p>
              </>
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-500 transition-colors" />
            )}
          </div>
        </div>

        {/* Quick actions */}
        <div className="flex border-t border-slate-100">
          <button
            className="flex-1 py-2.5 flex items-center justify-center gap-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all text-xs font-semibold border-r border-slate-100"
            onClick={(e) => { e.stopPropagation(); onSelect("ficha"); }}
          >
            <Settings className="w-3.5 h-3.5" /> Central
          </button>
          <button
            className="flex-1 py-2.5 flex items-center justify-center gap-1.5 text-slate-500 hover:text-orange-500 hover:bg-orange-50 transition-all text-xs font-semibold border-r border-slate-100"
            onClick={(e) => { e.stopPropagation(); onSelect("gastos"); }}
          >
            <DollarSign className="w-3.5 h-3.5" /> Gastos
          </button>
          <button
            className="flex-1 py-2.5 flex items-center justify-center gap-1.5 text-slate-500 hover:text-violet-600 hover:bg-violet-50 transition-all text-xs font-semibold"
            onClick={(e) => { e.stopPropagation(); onSelect("ia"); }}
          >
            <Zap className="w-3.5 h-3.5" /> IA
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

// ─── Economia Tab ──────────────────────────────────────────────────────────
function EconomyTab({ vehicles }: { vehicles: UserVehicleWithDetails[] }) {
  const primary = vehicles.find(v => v.vehicle.isDefault) ?? vehicles[0];
  const [km, setKm] = useState(1500);
  const [consumoEv, setConsumoEv] = useState(primary?.version?.batteryKwh && primary?.version?.rangeKm
    ? Number(((primary.version.batteryKwh / primary.version.rangeKm) * 100).toFixed(1))
    : 15);
  const [consumoComb, setConsumoComb] = useState(10);
  const [precoKwh, setPrecoKwh] = useState(0.95);
  const [precoGas, setPrecoGas] = useState(6.20);

  const calc = useMemo(() => {
    const custoEv = (km * consumoEv / 100) * precoKwh;
    const custoComb = (km / consumoComb) * precoGas;
    const economia = custoComb - custoEv;
    return { custoEv, custoComb, economia, anual: economia * 12 };
  }, [km, consumoEv, consumoComb, precoKwh, precoGas]);

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl p-5 text-white shadow-lg shadow-emerald-500/20">
        <div className="flex items-center gap-2 mb-2">
          <Calculator className="w-5 h-5" />
          <h2 className="font-bold text-lg">Calculadora de Economia</h2>
        </div>
        <p className="text-emerald-50 text-sm">
          {primary ? `Baseado no seu ${primary.brand?.name ?? primary.vehicle.brandText ?? ""} ${primary.model?.name ?? primary.vehicle.modelText ?? ""}` : "Compare seu EV com um carro a combustão"}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        {[
          { label: "Km rodados por mês", value: km, set: setKm, suffix: "km", step: 100 },
          { label: "Consumo EV (kWh / 100km)", value: consumoEv, set: setConsumoEv, suffix: "kWh", step: 0.5 },
          { label: "Consumo combustão (km/L)", value: consumoComb, set: setConsumoComb, suffix: "km/L", step: 0.5 },
          { label: "Preço do kWh (R$)", value: precoKwh, set: setPrecoKwh, suffix: "R$", step: 0.05 },
          { label: "Preço gasolina (R$/L)", value: precoGas, set: setPrecoGas, suffix: "R$", step: 0.10 },
        ].map((f) => (
          <div key={f.label}>
            <label className="text-slate-600 text-xs font-semibold flex justify-between mb-1">
              <span>{f.label}</span>
              <span className="text-slate-900">{f.value} {f.suffix}</span>
            </label>
            <input
              type="number"
              step={f.step}
              value={f.value}
              onChange={(e) => f.set(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-1"><Zap className="w-3.5 h-3.5 text-emerald-500" />Seu EV/mês</div>
          <p className="text-emerald-600 font-bold text-xl">R$ {calc.custoEv.toFixed(2)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-1"><Fuel className="w-3.5 h-3.5 text-orange-500" />Combustão/mês</div>
          <p className="text-orange-600 font-bold text-xl">R$ {calc.custoComb.toFixed(2)}</p>
        </div>
      </div>

      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-2xl p-5 text-white text-center shadow-md shadow-emerald-500/20">
        <p className="text-emerald-100 text-xs uppercase tracking-wider font-semibold mb-1">Economia anual estimada</p>
        <p className="font-bold text-4xl">R$ {calc.anual.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
        <p className="text-emerald-100 text-sm mt-1">R$ {calc.economia.toFixed(2)} por mês</p>
      </div>
    </div>
  );
}

// ─── Comunidade Tab ────────────────────────────────────────────────────────
function CommunityTab({ vehicles }: { vehicles: UserVehicleWithDetails[] }) {
  const [, navigate] = useLocation();
  const primary = vehicles.find(v => v.vehicle.isDefault) ?? vehicles[0];
  const model = primary?.model?.name ?? primary?.vehicle.modelText;

  const groups = [
    { title: model ? `Grupo ${model}` : "Grupo geral EV", desc: model ? `Donos do ${model} trocando experiências` : "Comunidade VoltiCar de eletrificados", icon: Users, bg: "bg-violet-50", text: "text-violet-600" },
    { title: "Dicas de Recarga", desc: "Melhores postos, dicas e roteiros", icon: Zap, bg: "bg-emerald-50", text: "text-emerald-600" },
    { title: "Manutenção EV", desc: "Tire dúvidas com outros donos", icon: Wrench, bg: "bg-blue-50", text: "text-blue-600" },
    { title: "Compra e venda", desc: "Negocie com a comunidade", icon: Tag, bg: "bg-orange-50", text: "text-orange-600" },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-br from-violet-600 to-purple-700 rounded-2xl p-5 text-white shadow-lg shadow-violet-500/20">
        <div className="flex items-center gap-2 mb-2">
          <Users className="w-5 h-5" />
          <h2 className="font-bold text-lg">Comunidade VoltiCar</h2>
        </div>
        <p className="text-violet-100 text-sm">Conecte-se com outros donos de elétricos e híbridos no Brasil.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {groups.map((g) => (
          <button
            key={g.title}
            onClick={() => navigate("/comunidade")}
            className="bg-white border border-slate-200 rounded-2xl p-4 text-left hover:border-violet-300 hover:shadow-md transition-all group flex items-start gap-3"
          >
            <div className={`w-10 h-10 rounded-xl ${g.bg} flex items-center justify-center shrink-0`}>
              <g.icon className={`w-5 h-5 ${g.text}`} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-slate-900 font-bold text-sm">{g.title}</p>
              <p className="text-slate-500 text-xs mt-0.5">{g.desc}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-violet-600 transition-colors shrink-0 mt-2" />
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <h3 className="text-slate-900 font-bold text-sm flex items-center gap-2 mb-3">
          <Star className="w-4 h-4 text-yellow-500" /> Avalie sua experiência
        </h3>
        <p className="text-slate-600 text-sm mb-3">Ajude outros donos compartilhando uma review do seu veículo, posto de recarga ou oficina.</p>
        <Button onClick={() => navigate("/oficinas")} className="bg-violet-600 hover:bg-violet-700 text-white gap-2 w-full">
          <MessageCircle className="w-4 h-4" /> Deixar uma avaliação
        </Button>
      </div>
    </div>
  );
}

// ─── Latest community conversations (home block) ──────────────────────────
type CommunityRecent = {
  id: string;
  content: string;
  image_url: string | null;
  created_at: string;
  likes_count: number | null;
  comments_count: number | null;
  author_id: string;
  author_name?: string;
  author_avatar?: string | null;
};

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return `${Math.floor(s / 60)}min`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

function CommunityRecentBlock() {
  const [, navigate] = useLocation();
  const [posts, setPosts] = useState<CommunityRecent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data, error } = await supabase
        .from("community_posts")
        .select("id, content, image_url, created_at, likes_count, comments_count, author_id")
        .order("created_at", { ascending: false })
        .limit(4);
      if (!mounted) return;
      if (error || !data) { setLoading(false); return; }
      const ids = Array.from(new Set(data.map((p: any) => p.author_id)));
      const map: Record<string, { name: string; avatar: string | null }> = {};
      if (ids.length) {
        const { data: profs } = await supabase
          .from("community_profiles")
          .select("user_id, display_name, avatar_url")
          .in("user_id", ids);
        (profs ?? []).forEach((p: any) => { map[p.user_id] = { name: p.display_name || "Membro", avatar: p.avatar_url }; });
      }
      setPosts(data.map((p: any) => ({
        ...p,
        author_name: map[p.author_id]?.name || "Membro",
        author_avatar: map[p.author_id]?.avatar ?? null,
      })));
      setLoading(false);
    })();
    return () => { mounted = false; };
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="h-4 w-40 bg-slate-100 rounded mb-3 animate-pulse" />
        <div className="space-y-2">
          {[0, 1, 2].map(i => <div key={i} className="h-14 bg-slate-50 rounded-xl animate-pulse" />)}
        </div>
      </div>
    );
  }
  if (!posts.length) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
      className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Users className="w-4 h-4 text-violet-600" /> Últimas da Comunidade
        </h3>
        <button onClick={() => navigate("/comunidade")} className="text-violet-600 text-xs font-bold flex items-center gap-0.5 hover:gap-1 transition-all">
          Ver todas <ArrowRight className="w-3 h-3" />
        </button>
      </div>
      <div className="space-y-2">
        {posts.map(p => (
          <button
            key={p.id}
            onClick={() => navigate("/comunidade")}
            className="w-full text-left flex items-start gap-3 p-2.5 rounded-xl hover:bg-violet-50/60 transition-colors group"
          >
            {p.author_avatar
              ? <img src={p.author_avatar} alt={p.author_name} className="w-9 h-9 rounded-full object-cover shrink-0" />
              : <div className="w-9 h-9 rounded-full bg-violet-100 text-violet-700 font-bold flex items-center justify-center text-xs shrink-0">{(p.author_name || "?").charAt(0).toUpperCase()}</div>
            }
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-semibold text-slate-900 truncate">{p.author_name}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-400">{timeAgo(p.created_at)}</span>
              </div>
              <p className="text-slate-600 text-xs leading-snug line-clamp-2 mt-0.5">
                {p.content?.trim() || (p.image_url ? "📷 Compartilhou uma foto" : "")}
              </p>
              <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-1">
                <span className="flex items-center gap-0.5">❤️ {p.likes_count ?? 0}</span>
                <span className="flex items-center gap-0.5">💬 {p.comments_count ?? 0}</span>
              </div>
            </div>
            {p.image_url && (
              <img src={p.image_url} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
            )}
          </button>
        ))}
      </div>
      <button
        onClick={() => navigate("/comunidade")}
        className="mt-3 w-full text-center text-xs font-bold text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-xl py-2 transition-colors"
      >
        💬 Participe da conversa
      </button>
    </motion.div>
  );
}



// ─── Notícias Tab ──────────────────────────────────────────────────────────
function NewsTab() {
  const news = [
    { tag: "Lançamento", title: "BYD anuncia nova linha 2026 no Brasil", desc: "Modelos com maior autonomia chegam ao mercado brasileiro nos próximos meses.", badge: "bg-blue-50 text-blue-700 border-blue-200", query: "BYD nova linha 2026 Brasil carro elétrico" },
    { tag: "Recarga", title: "Brasil ultrapassa 15 mil eletropostos", desc: "Crescimento de 60% na infraestrutura de recarga em 2025.", badge: "bg-emerald-50 text-emerald-700 border-emerald-200", query: "Brasil eletropostos crescimento recarga veículos elétricos" },
    { tag: "Tecnologia", title: "Baterias de estado sólido em 2027", desc: "Fabricantes anunciam recarga em 10 minutos para 80% da bateria.", badge: "bg-violet-50 text-violet-700 border-violet-200", query: "baterias estado sólido veículos elétricos 2027" },
    { tag: "Incentivos", title: "IPVA reduzido para EVs em mais estados", desc: "Confira os estados com isenção total ou parcial para elétricos.", badge: "bg-orange-50 text-orange-700 border-orange-200", query: "IPVA veículos elétricos isenção estados Brasil" },
    { tag: "Lançamento", title: "Volvo EX30 chega ao Brasil", desc: "SUV compacto 100% elétrico promete autonomia de 480 km.", badge: "bg-blue-50 text-blue-700 border-blue-200", query: "Volvo EX30 Brasil autonomia preço" },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl p-5 text-white shadow-lg shadow-orange-500/20">
        <div className="flex items-center gap-2 mb-2">
          <Newspaper className="w-5 h-5" />
          <h2 className="font-bold text-lg">Notícias e Lançamentos</h2>
        </div>
        <p className="text-orange-100 text-sm">Tudo sobre o mundo dos eletrificados, atualizado para você.</p>
      </div>

      <div className="space-y-3">
        {news.map((n) => (
          <a
            key={n.title}
            href={`https://news.google.com/search?q=${encodeURIComponent(n.query)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`}
            target="_blank"
            rel="noopener noreferrer"
            className="block bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-orange-200 transition-all"
          >
            <Badge className={`${n.badge} text-xs mb-2`}>{n.tag}</Badge>
            <h3 className="text-slate-900 font-bold text-sm mb-1">{n.title}</h3>
            <p className="text-slate-500 text-xs leading-relaxed">{n.desc}</p>
            <span className="mt-2 inline-flex items-center gap-1 text-orange-600 text-xs font-semibold">
              Ler matérias <ExternalLink className="w-3 h-3" />
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}



function ImportListingsBanner({
  listings, vehicles, mapped,
}: { listings: any[]; vehicles: UserVehicleWithDetails[]; mapped: boolean }) {
  const addFromPlate = useAddVehicleFromPlate();
  const [adding, setAdding] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());

  const norm = (s: any) => String(s ?? "").toLowerCase().trim();

  const pending = useMemo(() => {
    if (!mapped || !listings.length) return [];
    const owned = new Set(
      vehicles.map(v => `${norm(v.vehicle.brandText)}|${norm(v.vehicle.modelText)}`)
    );
    return listings
      .filter(l => !dismissed.has(l.id))
      .filter(l => {
        const key = `${norm(l.marca)}|${norm(l.modelo)}`;
        return l.marca && l.modelo && !owned.has(key);
      })
      .slice(0, Math.max(0, 2 - 0)); // sempre no máximo 2
  }, [listings, vehicles, mapped, dismissed]);

  async function handleAdd(car: any) {
    setAdding(car.id);
    try {
      const yearMatch = String(car.ano ?? "").match(/\d{4}/);
      await addFromPlate.mutateAsync({
        brandText: car.marca,
        modelText: car.modelo,
        yearText: yearMatch ? yearMatch[0] : undefined,
        color: car.cor || undefined,
        currentKm: car.quilometragem || undefined,
        purchaseYear: yearMatch ? Number(yearMatch[0]) : undefined,
        nickname: car.nome,
      });
      toast.success(`${car.marca} ${car.modelo} adicionado à garagem`);
      setDismissed(prev => new Set(prev).add(car.id));
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível adicionar");
    } finally {
      setAdding(null);
    }
  }

  if (!pending.length) return null;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <div className="bg-gradient-to-br from-blue-50 to-violet-50 border border-blue-200 rounded-2xl p-4 shadow-sm">
        <div className="flex items-start gap-3 mb-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shrink-0 shadow-sm shadow-blue-600/30">
            <Car className="w-4.5 h-4.5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-slate-900 text-sm font-bold">
              {pending.length === 1 ? "Detectamos 1 veículo seu anunciado" : `Detectamos ${pending.length} veículos seus anunciados`}
            </p>
            <p className="text-slate-600 text-xs mt-0.5">
              Adicione à sua garagem para acompanhar manutenção, gastos e recalls.
            </p>
          </div>
        </div>
        <div className="space-y-2">
          {pending.map(car => (
            <div key={car.id} className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl p-2.5">
              <div className="w-11 h-11 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                {car.thumbnail
                  ? <img src={car.thumbnail} alt={car.nome} className="w-full h-full object-cover" />
                  : <div className="w-full h-full flex items-center justify-center"><Car className="w-5 h-5 text-slate-300" /></div>}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-slate-900 text-xs font-bold truncate">{car.marca} {car.modelo}</p>
                <p className="text-slate-500 text-[11px]">{car.ano}{car.cor ? ` · ${car.cor}` : ""}</p>
              </div>
              <Button
                size="sm"
                onClick={() => handleAdd(car)}
                disabled={adding === car.id}
                className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white"
              >
                {adding === car.id ? "Adicionando..." : "Adicionar"}
              </Button>
              <button
                onClick={() => setDismissed(prev => new Set(prev).add(car.id))}
                className="text-slate-400 hover:text-slate-600 text-xs px-1"
                aria-label="Dispensar"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}


export default function Garage() {

  const { user, loading: authLoading } = useAuth();
  const { setTheme } = useTheme();
  const [, navigate] = useLocation();
  const { data: vehicles, isLoading } = useUserVehicles(!!user);
  const { data: stats } = useGarageStats(!!user);
  const { data: reports } = useUserReports(!!user);
  const [myListings, setMyListings] = useState<any[]>([]);
  const [listingsMapped, setListingsMapped] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token;
      return fetch(`${BASE_URL}/api/user/my-listings`, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    })
      .then(r => r.ok ? r.json() : { results: [], mapped: false })
      .then(data => { setMyListings(data.results ?? []); setListingsMapped(data.mapped ?? false); })
      .catch(() => {});
  }, [user]);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<UserVehicleWithDetails | null>(null);
  const [reportVehicleIdx, setReportVehicleIdx] = useState(0);
  const [plateVehicleIdx, setPlateVehicleIdx] = useState(0);

  useEffect(() => {
    setTheme("light");
  }, []);

  useEffect(() => {
    if (user && vehicles !== undefined && vehicles.length === 0) {
      setShowAddModal(true);
    }
  }, [user, vehicles]);

  // ── Unauthenticated ────────────────────────────────────────────────────────
  if (authLoading) {
    return (
      <Layout>
        <div className="min-h-screen bg-[#f0f4ff] flex flex-col">
          <div className="flex-1 flex items-center justify-center p-6 pb-24">
            <div className="bg-white border border-slate-200 rounded-2xl h-40 w-full max-w-sm animate-pulse" />
          </div>
        </div>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="min-h-screen bg-[#f0f4ff] flex flex-col">
          <div className="flex-1 flex items-center justify-center p-6 pb-24">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center max-w-sm w-full"
            >
              <div className="w-20 h-20 rounded-3xl bg-blue-600 flex items-center justify-center mx-auto mb-6 shadow-lg shadow-blue-600/30">
                <Car className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-slate-900 fluid-2xl font-bold mb-2">Minha Garagem</h2>
              <p className="text-slate-500 mb-6 leading-relaxed text-sm">
                Gerencie seus veículos elétricos e híbridos. Histórico completo, agenda de manutenção e IA especialista.
              </p>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 mb-6 text-left shadow-sm">
                {[
                  { icon: <Car className="w-4 h-4 text-blue-600" />, text: "Ficha técnica completa do manual", bg: "bg-blue-50" },
                  { icon: <Clock className="w-4 h-4 text-emerald-600" />, text: "Agenda de manutenção preventiva", bg: "bg-emerald-50" },
                  { icon: <TrendingUp className="w-4 h-4 text-orange-600" />, text: "Histórico de serviços com custos", bg: "bg-orange-50" },
                  { icon: <Zap className="w-4 h-4 text-violet-600" />, text: "VoltiCar IA especialista no seu veículo", bg: "bg-violet-50" },
                ].map((item) => (
                  <div key={item.text} className="flex items-center gap-3 py-2">
                    <div className={`w-7 h-7 rounded-lg ${item.bg} flex items-center justify-center shrink-0`}>{item.icon}</div>
                    <span className="text-slate-700 text-sm font-medium">{item.text}</span>
                  </div>
                ))}
              </div>

              <Button
                onClick={() => navigate("/garagem/entrar?tab=register")}
                className="w-full h-12 text-base font-semibold bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-600/25"
              >
                Cadastrar na VoltiCar
              </Button>
              <p className="text-slate-500 text-sm mt-3 text-center">
                Já tem conta?{" "}
                <button
                  onClick={() => navigate("/garagem/entrar")}
                  className="text-blue-600 hover:underline font-semibold"
                >
                  Entrar
                </button>
              </p>
            </motion.div>
          </div>
        </div>
      </Layout>
    );
  }

  const totalSpent = stats?.monthlyCosts.reduce((s, m) => s + m.total, 0) ?? 0;
  const hasVehicles = (vehicles?.length ?? 0) > 0;

  return (
    <Layout>
      <div className="min-h-screen bg-[#f0f4ff]">

      <div className="max-w-2xl lg:max-w-7xl mx-auto px-4 pt-4 pb-24">

        {/* Greeting */}
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-5 lg:mb-6">
          <p className="text-slate-400 text-sm">{getGreeting()},</p>
          <h1 className="text-slate-900 fluid-3xl font-bold leading-tight">
            {user.name.split(" ")[0]} 👋
          </h1>
        </motion.div>

        <PushPermissionBanner context="garage" />

        <Tabs defaultValue="veiculos" className="w-full">
          <TabsList className="grid grid-cols-5 w-full h-auto bg-white border border-slate-200 p-1 mb-5 rounded-xl shadow-sm">
            <TabsTrigger value="veiculos" className="flex items-center gap-1.5 text-xs sm:text-sm data-[state=active]:bg-blue-600 data-[state=active]:text-white">
              <Car className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Veículos</span><span className="sm:hidden">Garagem</span>
            </TabsTrigger>
            <TabsTrigger value="economia" className="flex items-center gap-1.5 text-xs sm:text-sm data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
              <Calculator className="w-3.5 h-3.5" /> Economia
            </TabsTrigger>
            <TabsTrigger value="comunidade" className="flex items-center gap-1.5 text-xs sm:text-sm data-[state=active]:bg-violet-600 data-[state=active]:text-white">
              <Users className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Comunidade</span><span className="sm:hidden">Comunid.</span>
            </TabsTrigger>
            <TabsTrigger value="noticias" className="flex items-center gap-1.5 text-xs sm:text-sm data-[state=active]:bg-orange-600 data-[state=active]:text-white">
              <Newspaper className="w-3.5 h-3.5" /> Notícias
            </TabsTrigger>
            <TabsTrigger value="rotas" className="flex items-center gap-1.5 text-xs sm:text-sm data-[state=active]:bg-sky-600 data-[state=active]:text-white">
              <RouteIcon className="w-3.5 h-3.5" /> Rotas
            </TabsTrigger>
          </TabsList>

          <TabsContent value="veiculos" className="mt-0">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-8">

          {/* ── Left column — vehicles ─────────────────────────────────────────── */}
          <div className="lg:col-span-2">

            {/* Promo VoltiCar OBD2 */}
            <div className="mb-4">
              <GarageObdPromo firstVehicleId={vehicles?.[0]?.vehicle.id ?? null} />
            </div>

            <div className="mb-4">
              <ApoiarBanner variant="compact" />
            </div>


            <div className="flex items-center justify-between mb-3">
              <h2 className="text-slate-900 text-base font-bold">Meus Veículos</h2>
              {hasVehicles && (
                <Button
                  size="sm"
                  onClick={() => setShowAddModal(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white h-8 text-xs gap-1 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar
                </Button>
              )}
            </div>

            {isLoading ? (
              <div className="space-y-4">
                {[1, 2].map((i) => (
                  <div key={i} className="bg-white rounded-2xl h-52 animate-pulse border border-slate-200" />
                ))}
              </div>
            ) : vehicles?.length === 0 ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-12">
                <div className="w-24 h-24 bg-blue-50 border-2 border-dashed border-blue-200 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Car className="w-12 h-12 text-blue-400" />
                </div>
                <h3 className="text-slate-900 fluid-xl font-bold mb-2">Nenhum veículo cadastrado</h3>
                <p className="text-slate-500 mb-6 max-w-xs mx-auto text-sm">
                  Adicione seu veículo para acessar a ficha técnica, agenda de manutenção e VoltiCar IA.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto">
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="group bg-white border-2 border-blue-200 hover:border-blue-500 rounded-2xl p-4 text-left transition-all hover:shadow-md"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 group-hover:bg-blue-100 flex items-center justify-center mb-2">
                      <FileSearch className="w-5 h-5 text-blue-600" />
                    </div>
                    <p className="font-bold text-slate-900 text-sm">Pela placa</p>
                    <p className="text-xs text-slate-500 mt-0.5">Busca automática dos dados</p>
                  </button>
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="group bg-white border-2 border-slate-200 hover:border-emerald-500 rounded-2xl p-4 text-left transition-all hover:shadow-md"
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 group-hover:bg-emerald-100 flex items-center justify-center mb-2">
                      <Car className="w-5 h-5 text-emerald-600" />
                    </div>
                    <p className="font-bold text-slate-900 text-sm">Marca / Modelo</p>
                    <p className="text-xs text-slate-500 mt-0.5">Cadastro manual</p>
                  </button>
                </div>
              </motion.div>

            ) : (
              <div className="space-y-4">
                <AnimatePresence>
                  {vehicles?.map((row) => (
                    <VehicleCard
                      key={row.vehicle.id}
                      row={row}
                      onSelect={(tab) => navigate(`/garagem/veiculo/${row.vehicle.id}${tab ? `?tab=${tab}` : ""}`)}
                      onEdit={() => setEditingVehicle(row)}
                      yearlyTotal={stats?.vehicleYearlyTotals?.[row.vehicle.id]}
                    />
                  ))}
                </AnimatePresence>

                {/* História real do veículo */}
                {(() => {
                  const withPlate = vehicles?.filter((row) => row.vehicle.licensePlate) ?? [];
                  if (withPlate.length === 0) return null;
                  const safeIdx = Math.min(reportVehicleIdx, withPlate.length - 1);
                  const selected = withPlate[safeIdx]!;
                  return (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center">
                          <FileSearch className="w-4 h-4 text-blue-600" />
                        </div>
                        <h3 className="text-slate-800 text-sm font-bold">História real do veículo</h3>
                      </div>
                      {withPlate.length > 1 && (
                        <div className="flex gap-2 flex-wrap">
                          {withPlate.map((row, idx) => {
                            const label = [row.brand?.name, row.model?.name].filter(Boolean).join(" ") || row.vehicle.licensePlate;
                            const active = idx === safeIdx;
                            return (
                              <button
                                key={row.vehicle.id}
                                onClick={() => setReportVehicleIdx(idx)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-150 ${
                                  active
                                    ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                                    : "bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-600"
                                }`}
                              >
                                <Car className="w-3 h-3" />
                                <span className="max-w-[120px] truncate">{label}</span>
                                <span className={`font-mono text-[10px] ${active ? "text-blue-100" : "text-slate-400"}`}>
                                  {row.vehicle.licensePlate}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {false && (
                        <VehicleReportCard
                          key={`report-${selected.vehicle.id}`}
                          plate={selected.vehicle.licensePlate!}
                          prefilledEmail={user?.email ?? ""}
                          context="garage"
                          label={[selected.brand?.name, selected.model?.name].filter(Boolean).join(" ") || undefined}
                        />
                      )}
                    </div>
                  );
                })()}

                {/* Prompt para veículos sem placa */}
                {(() => {
                  const noPlate = (vehicles ?? []).filter((row) => !row.vehicle.licensePlate);
                  if (noPlate.length === 0) return null;
                  const safeIdx = Math.min(plateVehicleIdx, noPlate.length - 1);
                  const selected = noPlate[safeIdx];
                  return (
                    <div className="pt-1 space-y-2">
                      {noPlate.length > 1 && (
                        <div className="flex gap-2 flex-wrap items-center">
                          {noPlate.map((row, i) => {
                            const label = [row.vehicle.brandText ?? row.brand?.name, row.vehicle.modelText ?? row.model?.name].filter(Boolean).join(" ") || "Veículo";
                            const active = i === safeIdx;
                            return (
                              <button
                                key={row.vehicle.id}
                                onClick={() => setPlateVehicleIdx(i)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-150 ${
                                  active
                                    ? "border-orange-500 bg-orange-50 text-orange-700"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-orange-300 hover:text-orange-600"
                                }`}
                              >
                                <span className="max-w-[160px] truncate">{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {false && (
                        <AddPlatePrompt
                          key={`plate-prompt-${selected.vehicle.id}`}
                          context="garage"
                          onAddPlate={() => setEditingVehicle(selected)}
                        />
                      )}
                    </div>
                  );
                })()}

                {/* Adicionar outro veículo */}
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  onClick={() => setShowAddModal(true)}
                  className="w-full border-2 border-dashed border-slate-300 hover:border-blue-400 rounded-2xl p-5 text-slate-400 hover:text-blue-600 flex items-center justify-center gap-2 transition-all duration-200 bg-white/50 hover:bg-blue-50/50"
                >
                  <Plus className="w-4 h-4" />
                  <span className="text-sm font-semibold">Adicionar outro veículo</span>
                </motion.button>
              </div>
            )}

            {/* Dica — sem veículos */}
            {!hasVehicles && !isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="mt-6 bg-orange-50 border border-orange-200 rounded-2xl p-4 flex gap-3"
              >
                <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-4 h-4 text-orange-600" />
                </div>
                <div>
                  <p className="text-orange-800 font-semibold text-sm">Sabia que?</p>
                  <p className="text-orange-700/80 text-xs mt-0.5 leading-relaxed">
                    A VoltiCar IA tem o manual técnico completo de veículos elétricos e híbridos. Cadastre o seu e faça perguntas específicas sobre manutenção, carregamento e cuidados.
                  </p>
                </div>
              </motion.div>
            )}
          </div>

          {/* ── Right sidebar ──────────────────────────────────────────────────── */}
          <div className="space-y-5">

            {/* Stats cards */}
            {hasVehicles && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="grid grid-cols-3 lg:grid-cols-1 gap-3"
              >
                {/* Veículos */}
                <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col items-center text-center gap-1.5 sm:flex-row sm:text-left sm:gap-3">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                    <Car className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-slate-900 font-bold text-lg sm:text-2xl leading-none">{vehicles?.length ?? 0}</p>
                    <p className="text-slate-500 text-[11px] sm:text-xs mt-0.5 break-normal leading-tight">veículo{(vehicles?.length ?? 0) !== 1 ? "s" : ""}</p>
                  </div>
                </div>
                {/* Serviços */}
                <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col items-center text-center gap-1.5 sm:flex-row sm:text-left sm:gap-3">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                    <Wrench className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-slate-900 font-bold text-lg sm:text-2xl leading-none">{stats?.totalServices ?? 0}</p>
                    <p className="text-slate-500 text-[11px] sm:text-xs mt-0.5 break-normal leading-tight">serviços</p>
                  </div>
                </div>
                {/* Gastos */}
                <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col items-center text-center gap-1.5 sm:flex-row sm:text-left sm:gap-3">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-50 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5 text-orange-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-slate-900 font-bold text-lg sm:text-2xl leading-none whitespace-nowrap">
                      {totalSpent > 0 ? `R$${(totalSpent / 1000).toFixed(1)}k` : "R$ 0"}
                    </p>
                    <p className="text-slate-500 text-[11px] sm:text-xs mt-0.5 break-normal leading-tight">em gastos</p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Spending chart */}
            {hasVehicles && stats?.monthlyCosts && stats.monthlyCosts.length > 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
                <SpendingChart data={stats.monthlyCosts} />
              </motion.div>
            )}

            {/* Quick access */}
            {hasVehicles && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12 }} className="grid grid-cols-2 lg:grid-cols-1 gap-3">
                <button
                  onClick={() => vehicles?.[0] && navigate(`/garagem/veiculo/${vehicles[0].vehicle.id}?tab=ia`)}
                  className="bg-white border border-slate-200 rounded-2xl p-4 text-left hover:border-violet-300 hover:shadow-md transition-all group"
                >
                  <div className="w-8 h-8 rounded-lg bg-violet-50 flex items-center justify-center mb-2.5 group-hover:bg-violet-100 transition-colors">
                    <Zap className="w-4 h-4 text-violet-600" />
                  </div>
                  <p className="text-slate-900 font-bold text-sm">VoltiCar IA</p>
                  <p className="text-slate-500 text-xs mt-0.5">Especialista no seu veículo</p>
                </button>
                <button
                  onClick={() => vehicles?.[0] && navigate(`/garagem/veiculo/${vehicles[0].vehicle.id}?tab=manutencao`)}
                  className="bg-white border border-slate-200 rounded-2xl p-4 text-left hover:border-emerald-300 hover:shadow-md transition-all group"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center mb-2.5 group-hover:bg-emerald-100 transition-colors">
                    <Clock className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-slate-900 font-bold text-sm">Manutenções</p>
                  <p className="text-slate-500 text-xs mt-0.5">Agenda preventiva</p>
                </button>
                <button
                  onClick={() => navigate("/garagem/acceleration")}
                  className="bg-white border border-slate-200 rounded-2xl p-4 text-left hover:border-orange-300 hover:shadow-md transition-all group col-span-2 lg:col-span-1"
                >
                  <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center mb-2.5 group-hover:bg-orange-100 transition-colors">
                    <Trophy className="w-4 h-4 text-orange-600" />
                  </div>
                  <p className="text-slate-900 font-bold text-sm">0–100 km/h</p>
                  <p className="text-slate-500 text-xs mt-0.5">Meça a aceleração pelo GPS</p>
                </button>
              </motion.div>
            )}

            {/* Meus Relatórios */}
            {reports && reports.length > 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
                <h3 className="text-slate-900 text-sm font-bold mb-3 flex items-center gap-2">
                  <FileSearch className="w-4 h-4 text-blue-600" /> Meus Relatórios
                </h3>
                <div className="space-y-2">
                  {reports.map((r) => (
                    <div key={r.id} className="flex items-center justify-between bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                          <FileSearch className="w-4 h-4 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-slate-800 text-sm font-semibold">Placa {r.plate}</p>
                          <p className="text-slate-500 text-xs">
                            Consulta {r.planType} ·{" "}
                            <span className={r.status === "ready" ? "text-emerald-600 font-semibold" : r.status === "processing" ? "text-orange-600 font-semibold" : "text-slate-400"}>
                              {r.status === "ready" ? "Pronto" : r.status === "processing" ? "Em processamento" : "Pendente"}
                            </span>
                          </p>
                        </div>
                      </div>
                      {r.status === "ready" && (
                        <Button
                          size="sm"
                          onClick={() => window.open(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/reports/${r.id}/pdf`, "_blank")}
                          className="text-xs h-8 gap-1 bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                        >
                          <FileSearch className="w-3 h-3" /> PDF
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Banner: importar anúncios para a garagem */}
            <ImportListingsBanner listings={myListings} vehicles={vehicles ?? []} mapped={listingsMapped} />

            {/* Meus Anúncios */}
            {listingsMapped && myListings.length > 0 && (

              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.18 }}>
                <h3 className="text-slate-900 text-sm font-bold mb-3 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-blue-600" /> Meus Anúncios
                </h3>
                <div className="space-y-2">
                  {myListings.map((car: any) => {
                    const thumb = car.thumbnail ?? car.galeria?.[0];
                    return (
                      <a
                        key={car.id}
                        href={`/classificados/${car.id}`}
                        className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl p-3 hover:border-blue-300 hover:shadow-md transition-all group shadow-sm"
                      >
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                          {thumb
                            ? <img src={thumb} alt={car.nome} className="w-full h-full object-cover" />
                            : <div className="w-full h-full flex items-center justify-center"><Car className="w-6 h-6 text-slate-300" /></div>
                          }
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-slate-900 text-sm font-bold truncate">{car.nome}</p>
                          <p className="text-slate-500 text-xs">{car.ano} · {car.sistema}</p>
                          {car.preco && (
                            <p className="text-blue-600 text-xs font-bold mt-0.5">
                              {car.preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          )}
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 shrink-0 transition-colors" />
                      </a>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* Últimas da Comunidade */}
            <CommunityRecentBlock />

            {/* CTA Classificados */}
            {hasVehicles && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                <a
                  href="https://volticar.com.br/classificados"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 rounded-2xl p-4 transition-all group shadow-md shadow-blue-600/20"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-white font-bold text-sm">Pensou em vender ou trocar?</p>
                      <p className="text-blue-100 text-xs mt-0.5">Classificados de eletrificados da VoltiCar</p>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-white/70 group-hover:text-white transition-colors shrink-0 ml-3" />
                </a>
              </motion.div>
            )}
          </div>
        </div>
          </TabsContent>

          <TabsContent value="economia" className="mt-0">
            <EconomyTab vehicles={vehicles ?? []} />
          </TabsContent>

          <TabsContent value="comunidade" className="mt-0">
            <CommunityTab vehicles={vehicles ?? []} />
          </TabsContent>

          <TabsContent value="noticias" className="mt-0">
            <NewsTab />
          </TabsContent>

          <TabsContent value="rotas" className="mt-0">
            <GarageSavedRoutes />
          </TabsContent>
        </Tabs>
      </div>

      <AddVehicleModal open={showAddModal} onClose={() => setShowAddModal(false)} />
      {editingVehicle && (
        <EditVehicleModal
          open={!!editingVehicle}
          onClose={() => setEditingVehicle(null)}
          vehicle={{
            id: editingVehicle.vehicle.id,
            nickname: editingVehicle.vehicle.nickname,
            color: editingVehicle.vehicle.color,
            licensePlate: editingVehicle.vehicle.licensePlate,
            currentKm: editingVehicle.vehicle.currentKm,
            purchaseYear: editingVehicle.vehicle.purchaseYear,
          }}
        />
      )}
      </div>
    </Layout>
  );
}
