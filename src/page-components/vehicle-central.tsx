import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { VehicleReportCard } from "@/components/vehicle-report-card";
import { AddPlatePrompt } from "@/components/add-plate-prompt";
import { EditVehicleModal } from "@/components/edit-vehicle-modal";
import { getPlateInfo } from "@/lib/plate-utils";
import { getVehicleExtraData, computeElectricConsumption } from "@/lib/vehicle-data";
import { getVehiclePhoto } from "@/lib/vehicle-photos";
import { motion } from "framer-motion";
import {
  Car, Zap, Settings, Clock, MessageSquare, ChevronLeft,
  Plus, Trash2, Battery, Gauge, Timer, Shield, Wrench,
  CheckCircle2, AlertCircle, AlertTriangle, MapPin, TrendingUp, BarChart3, Calendar,
  Fuel, ExternalLink, RotateCcw, BookOpen, DollarSign, Share2, Copy, X, FileText,
  Activity, Pencil, Tag, Package, Newspaper, Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GarageNav } from "@/components/garage-nav";
import { VehicleChat } from "@/components/vehicle-chat";
import { AddServiceRecordModal } from "@/components/add-service-record-modal";
import { AddExpenseModal } from "@/components/add-expense-modal";
import { VehicleRecallBadge } from "@/components/vehicle-recall-badge";
import { VehicleManual } from "@/components/vehicle-manual";
import { FipeSelectorModal } from "@/components/fipe-selector-modal";
import { ObdPanel } from "@/components/obd-panel";
import {
  useUserVehicles, useMaintenanceTemplates, useServiceRecords,
  useDeleteServiceRecord, useFipePrice, useGeneratePassport,
  useVehicleExpenses, useDeleteExpense, useVehicleNews,
  type UserVehicleWithDetails, type MaintenanceTemplate, type ServiceRecord, type FipeYearPrice,
  type VehicleExpense, type VehicleExpenseCategory
} from "@/hooks/use-garage";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell,
  AreaChart, Area
} from "recharts";

type Tab = "ficha" | "manutencao" | "historico" | "ia" | "gastos" | "noticias" | "obd";

const VALID_TABS: Tab[] = ["ficha", "manutencao", "historico", "ia", "gastos", "noticias", "obd"];

function parseTab(value: string | null): Tab {
  return VALID_TABS.includes(value as Tab) ? (value as Tab) : "ficha";
}

function vehicleTypeLabel(type: string) {
  if (type === "eletrico") return "Elétrico";
  if (type === "hibrido") return "Híbrido";
  if (type === "phev") return "Híbrido Plug-in";
  return type;
}

function priorityIcon(priority: string) {
  if (priority === "high") return <AlertCircle className="w-4 h-4 text-orange-500" />;
  return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
}

function SpecCard({ label, value, unit }: { label: string; value: string | number | null; unit?: string }) {
  if (!value) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <p className="text-slate-500 text-xs mb-1">{label}</p>
      <p className="text-slate-800 font-semibold">{value}{unit && <span className="text-slate-400 text-sm ml-1">{unit}</span>}</p>
    </div>
  );
}

function MaintenanceCard({ item }: { item: MaintenanceTemplate }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{priorityIcon(item.priority)}</div>
        <div className="flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-slate-800 font-semibold text-sm">{item.title}</p>
            {item.priority === "high" && (
              <Badge className="bg-orange-50 text-orange-600 border-orange-200 text-xs shrink-0 font-semibold">Importante</Badge>
            )}
          </div>
          <p className="text-slate-500 text-xs mt-1 leading-relaxed">{item.description}</p>
          <div className="flex gap-3 mt-2">
            {item.intervalKm && (
              <span className="text-blue-600 text-xs font-medium">A cada {item.intervalKm.toLocaleString("pt-BR")} km</span>
            )}
            {item.intervalMonths && (
              <span className="text-blue-600 text-xs font-medium">ou {item.intervalMonths} meses</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function parseCost(cost: string | null): number {
  if (!cost) return 0;
  const n = parseFloat(cost.replace(/[^0-9,.]/g, "").replace(",", "."));
  return isNaN(n) ? 0 : n;
}

function ServiceHistoryCharts({ records }: { records: ServiceRecord[] }) {
  if (!records.length) return null;

  const monthlyData: Record<string, { month: string; total: number; count: number }> = {};
  let totalSpent = 0;
  let costCount = 0;

  for (const r of records) {
    const d = new Date(r.servicedAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = format(d, "MMM/yy", { locale: ptBR });
    const cost = parseCost(r.cost);
    if (!monthlyData[key]) monthlyData[key] = { month: label, total: 0, count: 0 };
    monthlyData[key].total += cost;
    monthlyData[key].count += 1;
    if (cost > 0) { totalSpent += cost; costCount++; }
  }

  const chartData = Object.values(monthlyData).slice(-6);
  const avgCost = costCount > 0 ? totalSpent / costCount : 0;

  return (
    <div className="mb-6 space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3 text-center shadow-sm">
          <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mx-auto mb-1.5">
            <Wrench className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <p className="text-slate-900 font-bold text-lg leading-none">{records.length}</p>
          <p className="text-slate-500 text-[10px] mt-0.5">serviços</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 text-center shadow-sm">
          <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center mx-auto mb-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <p className="text-slate-900 font-bold text-lg leading-none">
            {totalSpent > 0 ? `R$${(totalSpent / 1000).toFixed(1)}k` : "—"}
          </p>
          <p className="text-slate-500 text-[10px] mt-0.5">total gasto</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 text-center shadow-sm">
          <div className="w-7 h-7 rounded-lg bg-violet-50 flex items-center justify-center mx-auto mb-1.5">
            <Calendar className="w-3.5 h-3.5 text-violet-600" />
          </div>
          <p className="text-slate-900 font-bold text-lg leading-none">
            {avgCost > 0 ? `R$${avgCost.toFixed(0)}` : "—"}
          </p>
          <p className="text-slate-500 text-[10px] mt-0.5">média/serv.</p>
        </div>
      </div>

      {chartData.length > 1 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-lg bg-blue-50 flex items-center justify-center">
              <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <span className="text-slate-800 text-sm font-semibold">Gastos por mês</span>
          </div>
          <ResponsiveContainer width="100%" height={90}>
            <BarChart data={chartData} margin={{ top: 2, right: 4, left: -28, bottom: 0 }}>
              <XAxis dataKey="month" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip
                cursor={false}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload as { month: string; total: number; count: number };
                  return (
                    <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs shadow-md">
                      <p className="text-slate-500">{d.month}</p>
                      <p className="text-slate-900 font-bold">R$ {d.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                      <p className="text-slate-400">{d.count} serviço{d.count !== 1 ? "s" : ""}</p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="total" radius={[3, 3, 0, 0]} maxBarSize={28}>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={i === chartData.length - 1 ? "#2563eb" : "#e2e8f0"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function ServiceRecordCard({ record, vehicleId }: { record: ServiceRecord; vehicleId: number }) {
  const deleteRecord = useDeleteServiceRecord();

  async function handleDelete() {
    if (!confirm("Remover este registro?")) return;
    await deleteRecord.mutateAsync({ vehicleId, recordId: record.id });
    toast.success("Registro removido");
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm group">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1">
          <p className="text-slate-800 font-semibold text-sm">{record.title}</p>
          <div className="flex flex-wrap gap-3 mt-1">
            <span className="text-slate-500 text-xs flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {format(new Date(record.servicedAt), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </span>
            {record.kmAtService && (
              <span className="text-blue-600 text-xs font-medium flex items-center gap-1">
                <Gauge className="w-3 h-3" />
                {record.kmAtService.toLocaleString("pt-BR")} km
              </span>
            )}
            {record.workshopName && (
              <span className="text-slate-500 text-xs flex items-center gap-1">
                <Wrench className="w-3 h-3" /> {record.workshopName}
              </span>
            )}
          </div>
          {record.cost && (
            <span className="inline-block mt-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs px-2 py-0.5 rounded-md font-semibold">
              {record.cost}
            </span>
          )}
          {record.description && (
            <p className="text-slate-500 text-xs mt-2 leading-relaxed">{record.description}</p>
          )}
        </div>
        <button
          onClick={handleDelete}
          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 text-slate-300 hover:text-red-500 transition-all shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── Vehicle Health Score ─────────────────────────────────────────────────────
function VehicleHealthScore({
  km,
  purchaseYear,
  versionYear,
  batteryHealth,
  serviceRecords,
  modelType,
  templates,
}: {
  km: number;
  purchaseYear: number | null;
  versionYear: number | null;
  batteryHealth: { soh: number; cycles: number; chemistry: string } | null;
  serviceRecords: ServiceRecord[] | undefined;
  modelType: string;
  templates?: MaintenanceTemplate[];
}) {
  const year = purchaseYear ?? versionYear ?? new Date().getFullYear();
  const yearsOld = new Date().getFullYear() - year;

  // Template-driven scoring: each template item scored by how overdue it is vs km/months
  const records = serviceRecords ?? [];
  const monthsSinceYearStart = (d: Date) => (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24 * 30);

  const templateComponents = (templates ?? []).map((t) => {
    // Find most recent matching service record (loose title match)
    const titleWords = t.title.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    const last = records.find(r => {
      const rt = (r.title || "").toLowerCase();
      return titleWords.some(w => rt.includes(w));
    });
    const lastKm = last?.kmAtService ?? 0;
    const lastDate = last ? new Date(last.servicedAt) : null;
    const kmSince = Math.max(0, km - lastKm);
    const monthsSince = lastDate ? monthsSinceYearStart(lastDate) : (yearsOld * 12);

    let kmRatio = 0;
    if (t.intervalKm && t.intervalKm > 0) kmRatio = kmSince / t.intervalKm;
    let monthRatio = 0;
    if (t.intervalMonths && t.intervalMonths > 0) monthRatio = monthsSince / t.intervalMonths;
    const ratio = Math.max(kmRatio, monthRatio);

    // ratio 0 → 100, 1 → 60, 1.5+ → 30
    const score = ratio <= 0 ? 100
      : ratio < 0.6 ? Math.round(100 - ratio * 30)
      : ratio < 1 ? Math.round(82 - (ratio - 0.6) * 55)
      : ratio < 1.5 ? Math.round(60 - (ratio - 1) * 60)
      : 30;
    return { label: t.title, score: Math.max(20, Math.min(100, score)) };
  });

  const batteryScore = batteryHealth ? batteryHealth.soh : (modelType === "eletrico" || modelType === "phev") ? 88 : null;

  // Fallback heuristics if no templates available
  const fallback = templateComponents.length === 0;
  const tireScore = km < 15000 ? 95 : km < 30000 ? 88 : km < 45000 ? 75 : km < 60000 ? 58 : km < 75000 ? 42 : 30;
  const brakeKmScore = km < 20000 ? 95 : km < 35000 ? 82 : km < 50000 ? 65 : km < 65000 ? 48 : 35;
  const brakeYearScore = yearsOld < 2 ? 95 : yearsOld < 3 ? 72 : yearsOld < 4 ? 55 : 40;
  const brakeScore = Math.min(brakeKmScore, brakeYearScore);
  const suspScore = km < 30000 ? 95 : km < 50000 ? 85 : km < 70000 ? 70 : km < 90000 ? 55 : 40;
  const lastServiceScore = (() => {
    if (!records.length) return 60;
    const latest = new Date(records[0].servicedAt);
    const monthsAgo = (Date.now() - latest.getTime()) / (1000 * 60 * 60 * 24 * 30);
    return monthsAgo < 4 ? 95 : monthsAgo < 8 ? 82 : monthsAgo < 14 ? 65 : monthsAgo < 20 ? 48 : 35;
  })();

  const components = [
    ...(batteryScore !== null ? [{ label: "Bateria", score: batteryScore }] : []),
    ...(fallback ? [
      { label: "Pneus", score: tireScore },
      { label: "Freios", score: brakeScore },
      { label: "Suspensão", score: suspScore },
      { label: "Revisão", score: lastServiceScore },
    ] : templateComponents.slice(0, 6)),
  ];

  const overall = Math.round(components.reduce((s, c) => s + c.score, 0) / components.length);
  const alerts = components.filter((c) => c.score < 65);

  const scoreColor = (s: number) => s >= 80 ? "text-emerald-500" : s >= 60 ? "text-orange-500" : "text-red-500";
  const barColor  = (s: number) => s >= 80 ? "bg-emerald-500" : s >= 60 ? "bg-orange-500" : "bg-red-500";
  const scoreLabel = (s: number) => s >= 85 ? "Ótima" : s >= 70 ? "Boa" : s >= 55 ? "Regular" : "Precisa de atenção";

  const radius = 26;
  const circ = 2 * Math.PI * radius;
  const strokeDashoffset = circ - (overall / 100) * circ;
  const ringStroke = overall >= 80 ? "#22c55e" : overall >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <section>
      <h3 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
        <Activity className="w-3.5 h-3.5" /> Saúde do Veículo
      </h3>
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
        {/* Ring + label */}
        <div className="flex items-center gap-5">
          <div className="relative shrink-0">
            <svg width="72" height="72">
              <circle cx="36" cy="36" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="6" />
              <circle
                cx="36" cy="36" r={radius}
                fill="none"
                stroke={ringStroke}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={strokeDashoffset}
                transform="rotate(-90 36 36)"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className={`text-sm font-bold ${scoreColor(overall)}`}>{overall}%</span>
            </div>
          </div>
          <div className="flex-1">
            <p className={`text-xl font-bold leading-none ${scoreColor(overall)}`}>{scoreLabel(overall)}</p>
            <p className="text-slate-500 text-xs mt-1">Saúde geral estimada</p>
            {alerts.length > 0 && (
              <p className="text-orange-500 text-xs mt-2 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {alerts.map((a) => a.label).join(", ")} {alerts.length === 1 ? "merece" : "merecem"} atenção
              </p>
            )}
          </div>
        </div>

        {/* Component bars */}
        <div className="space-y-2.5">
          {components.map((c) => (
            <div key={c.label} className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 w-24 shrink-0">
                {c.score < 65
                  ? <AlertCircle className="w-3 h-3 text-orange-500 shrink-0" />
                  : <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                }
                <span className="text-xs text-slate-500">{c.label}</span>
              </div>
              <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor(c.score)}`}
                  style={{ width: `${c.score}%` }}
                />
              </div>
              <span className={`text-xs font-semibold w-8 text-right shrink-0 ${scoreColor(c.score)}`}>
                {c.score}%
              </span>
            </div>
          ))}
        </div>

        <p className="text-slate-400 text-[10px] leading-relaxed">
          * Estimativas baseadas em km rodados, idade e histórico de serviços. Diagnóstico preciso requer inspeção presencial.
        </p>
      </div>
    </section>
  );
}

export default function VehicleCentral() {
  const [, params] = useRoute("/garagem/veiculo/:id");
  const [, navigate] = useLocation();
  const vehicleId = params?.id ? Number(params.id) : null;
  const { user, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>("ficha");

  useEffect(() => {
    setActiveTab(parseTab(new URLSearchParams(window.location.search).get("tab")));
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeTab]);
  const [showAddRecord, setShowAddRecord] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseEditTarget, setExpenseEditTarget] = useState<VehicleExpense | null>(null);
  const [expenseYearFilter, setExpenseYearFilter] = useState<number>(new Date().getFullYear());
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<VehicleExpenseCategory | "todas">("todas");
  const [passportCopied, setPassportCopied] = useState(false);

  const generatePassport = useGeneratePassport();

  const { data: vehicles, isLoading: vehiclesLoading } = useUserVehicles(!!user);
  const row = vehicles?.find((v) => v.vehicle.id === vehicleId);
  const { data: expenses } = useVehicleExpenses(user && vehicleId ? vehicleId : null);
  const deleteExpense = useDeleteExpense();

  const { data: maintenance } = useMaintenanceTemplates(row?.model?.id ?? null);
  const { data: serviceRecords } = useServiceRecords(user && vehicleId ? vehicleId : null);
  const news = useVehicleNews(activeTab === "noticias" && vehicleId ? vehicleId : null);
  const fipeBrand = row?.vehicle.brandText ?? row?.brand?.name ?? null;
  const fipeModel = row?.vehicle.modelText ?? row?.model?.name ?? null;
  const fipeYear = row?.vehicle.purchaseYear ?? row?.version?.year ?? null;
  const savedFipeCodes = row?.vehicle.fipeBrandCode && row?.vehicle.fipeModelCode && row?.vehicle.fipeYearCode
    ? { brandCode: row.vehicle.fipeBrandCode, modelCode: row.vehicle.fipeModelCode, yearCode: row.vehicle.fipeYearCode }
    : null;
  // Consulta FIPE: usa códigos salvos quando existem; senão, faz auto-match
  // pegando a primeira variante compatível com o tipo (elétrico/híbrido).
  // O nome da variante encontrada é exibido como observação ao lado do código.
  const { data: fipeData, isLoading: fipeLoading, isError: fipeError } = useFipePrice(
    fipeBrand,
    fipeModel,
    fipeYear,
    row?.model?.type ?? null,
    row?.version?.name ?? null,
    savedFipeCodes,
  );
  const [fipeModalOpen, setFipeModalOpen] = useState(false);

  if (authLoading || (user && vehiclesLoading)) {
    return (
      <div className="min-h-screen bg-[#f0f4ff]">
        <GarageNav showBack backLabel="Minha Garagem" backPath="/garagem" />
        <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl h-36 animate-pulse" />
          <div className="bg-white border border-slate-200 rounded-2xl h-72 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f0f4ff]">
        <GarageNav showBack backLabel="Minha Garagem" backPath="/garagem" />
        <div className="flex items-center justify-center h-64 px-4">
          <div className="text-center bg-white border border-slate-200 rounded-2xl p-6 shadow-sm max-w-sm">
            <Car className="w-12 h-12 text-blue-500 mx-auto mb-3" />
            <p className="text-slate-900 font-bold">Entre para ver seu veículo</p>
            <Button onClick={() => navigate("/garagem/entrar")} className="mt-4 bg-blue-600 hover:bg-blue-700 text-white">
              Entrar na Garagem
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!row) {
    return (
      <div className="min-h-screen bg-[#f0f4ff]">
        <GarageNav showBack backLabel="Minha Garagem" backPath="/garagem" />
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Car className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">Veículo não encontrado</p>
            <Button variant="ghost" onClick={() => navigate("/garagem")} className="mt-3 text-blue-600 hover:text-blue-700">
              Voltar à garagem
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const { vehicle, version, model, brand } = row;
  const displayBrand = vehicle.brandText ?? brand?.name ?? "";
  const displayModel = vehicle.modelText ?? model?.name ?? "Veículo";
  const vehicleName = (vehicle.nickname || [displayBrand, displayModel].filter(Boolean).join(" ")).toUpperCase();
  const photoUrl = getVehiclePhoto(displayBrand, displayModel) ?? model?.imageUrl ?? null;
  const modelType = model?.type ?? "eletrico";

  const extraData = getVehicleExtraData(displayBrand, displayModel);
  const computedConsumption = (modelType === "eletrico" || modelType === "phev")
    ? computeElectricConsumption(version?.batteryKwh ?? null, version?.rangeKm ?? null)
    : null;
  const consumptionValue = extraData.consumption ?? computedConsumption;
  const consumptionLabel = extraData.consumptionLabel ?? (modelType === "eletrico" ? "Consumo elétrico" : modelType === "hibrido" ? "Consumo combinado" : "Consumo elétrico");

  const isAdmin = user?.role === "admin";
  const tabs = [
    { id: "ficha" as Tab, label: "Ficha", icon: <Settings className="w-4 h-4" /> },
    { id: "historico" as Tab, label: "Histórico", icon: <Wrench className="w-4 h-4" /> },
    { id: "gastos" as Tab, label: "Gastos", icon: <DollarSign className="w-4 h-4" /> },
    { id: "ia" as Tab, label: "VoltiCar IA", icon: <Zap className="w-4 h-4" /> },
    // OBD Pro visível apenas para admin durante a fase beta
    ...(isAdmin ? [{ id: "obd" as Tab, label: "VoltiCar OBD2", icon: <Activity className="w-4 h-4" /> }] : []),
  ];

  const batteryHealth = (() => {
    if (!version?.rangeKm || !vehicle.currentKm || vehicle.currentKm < 1) return null;
    const isLFP = displayBrand.toLowerCase().includes("byd") || displayBrand.toLowerCase().includes("chery");
    const avgDischargeKm = version.rangeKm * 0.8;
    const cycles = Math.round(vehicle.currentKm / avgDischargeKm);
    const degradation = cycles * (isLFP ? 0.015 : 0.025);
    const soh = Math.max(isLFP ? 75 : 70, Math.round(100 - degradation));
    return { cycles, soh, chemistry: isLFP ? "LFP" : "NMC" };
  })();

  const otherVehicles = (vehicles ?? []).filter((v) => v.vehicle.id !== vehicleId);

  return (
    <div className="min-h-screen bg-[#f0f4ff]">
      <GarageNav showBack backLabel="Minha Garagem" backPath="/garagem" title={vehicleName} />


      {/* Hero */}
      <div className="relative overflow-hidden bg-white border-b border-slate-200 pt-5 pb-6 shadow-sm">
        <div className="relative max-w-7xl mx-auto px-4">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-2 mb-2">
              <Badge className={`text-xs font-semibold border ${modelType === "eletrico" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : modelType === "hibrido" ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-violet-50 text-violet-700 border-violet-200"}`}>
                {vehicleTypeLabel(modelType)}
              </Badge>
              {vehicle.color && (
                <span className="text-slate-500 text-xs">{vehicle.color}</span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-slate-900">{vehicleName}</h1>
            <p className="text-slate-500 text-sm mt-0.5">{[displayBrand, version?.year, version?.name].filter(Boolean).join(" · ")}</p>
            {vehicle.licensePlate && (() => {
              const plateInfo = getPlateInfo(vehicle.licensePlate);
              return (
                <div className="mt-2 space-y-1">
                  <p className="text-slate-500 text-xs">🪪 {vehicle.licensePlate}</p>
                  {plateInfo && (
                    <div className="flex flex-wrap gap-3 mt-1">
                      <span className="text-orange-600 text-xs flex items-center gap-1 font-medium">
                        🔄 Rodízio SP: <strong className="text-orange-700 ml-0.5">{plateInfo.rotacao}</strong>
                      </span>
                      <span className="text-blue-600 text-xs flex items-center gap-1 font-medium">
                        📋 Licenciamento: <strong className="ml-0.5">{plateInfo.licenciamentoMes}</strong>
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Quick stats */}
            <div className="grid grid-cols-3 gap-2.5 mt-5">
              <div className="bg-[#f0f4ff] border border-slate-200 rounded-xl p-3 text-center">
                <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center mx-auto mb-1.5">
                  <Gauge className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <p className="text-slate-900 font-bold text-base">{vehicle.currentKm.toLocaleString("pt-BR")}</p>
                <p className="text-slate-500 text-xs">km rodados</p>
              </div>
              {version?.batteryKwh ? (
                <div className="bg-[#f0f4ff] border border-slate-200 rounded-xl p-3 text-center">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center mx-auto mb-1.5">
                    <Battery className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  {batteryHealth ? (
                    <>
                      <p className="text-slate-900 font-bold text-base">~{batteryHealth.soh}%</p>
                      <p className="text-slate-500 text-[10px] leading-tight">Saúde Bateria</p>
                      <p className="text-slate-400 text-[10px] mt-0.5">~{batteryHealth.cycles}cx</p>
                    </>
                  ) : (
                    <>
                      <p className="text-slate-900 font-bold text-base">{version.batteryKwh}</p>
                      <p className="text-slate-500 text-xs">kWh bateria</p>
                    </>
                  )}
                </div>
              ) : version?.motorHp ? (
                <div className="bg-[#f0f4ff] border border-slate-200 rounded-xl p-3 text-center">
                  <div className="w-7 h-7 rounded-lg bg-orange-100 flex items-center justify-center mx-auto mb-1.5">
                    <Zap className="w-3.5 h-3.5 text-orange-600" />
                  </div>
                  <p className="text-slate-900 font-bold text-base">{version.motorHp}</p>
                  <p className="text-slate-500 text-xs">cv motor</p>
                </div>
              ) : null}
              {version?.rangeKm ? (
                <div className="bg-[#f0f4ff] border border-slate-200 rounded-xl p-3 text-center">
                  <div className="w-7 h-7 rounded-lg bg-violet-100 flex items-center justify-center mx-auto mb-1.5">
                    <MapPin className="w-3.5 h-3.5 text-violet-600" />
                  </div>
                  <p className="text-slate-900 font-bold text-base">{version.rangeKm}</p>
                  <p className="text-slate-500 text-xs">km autonomia</p>
                </div>
              ) : version?.zeroTo100 ? (
                <div className="bg-[#f0f4ff] border border-slate-200 rounded-xl p-3 text-center">
                  <div className="w-7 h-7 rounded-lg bg-orange-100 flex items-center justify-center mx-auto mb-1.5">
                    <Timer className="w-3.5 h-3.5 text-orange-600" />
                  </div>
                  <p className="text-slate-900 font-bold text-base">{version.zeroTo100}s</p>
                  <p className="text-slate-500 text-xs">0–100 km/h</p>
                </div>
              ) : null}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Tabs */}
      <div className="sticky top-14 z-30 bg-white/95 backdrop-blur-xl border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex overflow-x-auto scrollbar-hide">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-4 py-3.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-all ${activeTab === tab.id ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-800"}`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab content */}
      <div className="max-w-7xl mx-auto px-4 py-5 pb-24">
        {activeTab === "ficha" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
            {/* 🚀 NOVIDADE — VoltiCar OBD2 (somente admin durante o beta) */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate(`/garagem/veiculo/${vehicleId}/obd`)}
                className="w-full text-left rounded-2xl p-3 flex items-center gap-3 transition-all active:scale-[.99]"
                style={{
                  background: "linear-gradient(135deg, #052e16 0%, #064e3b 100%)",
                  border: "1px solid rgba(34,197,94,.4)",
                }}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#22c55e", color: "#041008" }}>
                  <Activity className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black tracking-wider" style={{ background: "#22c55e", color: "#041008" }}>NOVO</span>
                    <p className="text-white text-sm font-bold truncate">VoltiCar OBD2</p>
                  </div>
                  <p className="text-emerald-100/75 text-[11px] leading-snug truncate">
                    Diagnóstico ao vivo, DTC com IA e alertas.
                  </p>
                </div>
                <ChevronLeft className="w-4 h-4 rotate-180 shrink-0" style={{ color: "#22c55e" }} />
              </button>
            )}


            {/* Saúde do Veículo — topo da ficha */}
            <VehicleHealthScore
              km={vehicle.currentKm}
              purchaseYear={vehicle.purchaseYear}
              versionYear={version?.year ?? null}
              batteryHealth={batteryHealth}
              serviceRecords={serviceRecords}
              modelType={modelType}
              templates={maintenance}
            />

            {/* Valor FIPE — topo */}
            <section>
              <h3 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2"><DollarSign className="w-3.5 h-3.5" /> Valor FIPE</span>
                <button
                  type="button"
                  onClick={() => setFipeModalOpen(true)}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 normal-case tracking-normal"
                >
                  {savedFipeCodes ? "Ajustar" : "Selecionar"}
                </button>
              </h3>
              {fipeLoading ? (
                <div className="bg-white border border-slate-200 rounded-xl p-4 text-sm text-slate-500 animate-pulse">
                  Consultando tabela FIPE…
                </div>
              ) : fipeData && fipeData.source === "fipe" && fipeData.prices.length > 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                  <div className="flex items-start justify-between mb-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-500 text-xs truncate">{fipeData.brandName}</p>
                      <p className="text-slate-900 font-bold text-2xl mt-0.5">{fipeData.prices[0].label}</p>
                      <p className="text-slate-400 text-xs mt-1">
                        Tabela FIPE · {new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
                      </p>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <p className="text-slate-500 text-xs">Cód. FIPE</p>
                      <p className="text-slate-700 font-mono text-sm">{fipeData.prices[0].fipeCode}</p>
                    </div>
                  </div>

                  {/* Observação: variante consultada na FIPE */}
                  <div className={`rounded-lg px-3 py-2 mb-3 text-[11px] leading-snug ${savedFipeCodes ? "bg-emerald-50 border border-emerald-200 text-emerald-800" : "bg-amber-50 border border-amber-200 text-amber-800"}`}>
                    <p className="font-semibold mb-0.5">
                      {savedFipeCodes ? "✓ Variante confirmada por você" : "ⓘ Variante usada nesta consulta"}
                    </p>
                    <p className="font-mono break-words">{fipeData.modelName}</p>
                    {!savedFipeCodes && (
                      <p className="mt-1">
                        Esta variante foi escolhida automaticamente. Se não for a do seu veículo, toque em <button type="button" onClick={() => setFipeModalOpen(true)} className="font-bold underline">Ajustar</button> e selecione a versão exata.
                      </p>
                    )}
                  </div>

                  {fipeData.prices.length > 1 && (
                    <div>
                      <p className="text-slate-500 text-xs mb-2">Evolução por ano do modelo</p>
                      <ResponsiveContainer width="100%" height={80}>
                        <AreaChart
                          data={[...fipeData.prices].reverse()}
                          margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
                        >
                          <XAxis dataKey="year" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                          <YAxis hide />
                          <Tooltip
                            cursor={false}
                            content={({ active, payload }) => {
                              if (!active || !payload?.length) return null;
                              const d = payload[0].payload as FipeYearPrice;
                              return (
                                <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs shadow-md">
                                  <p className="text-slate-500">{d.year}</p>
                                  <p className="text-slate-900 font-bold">{d.label}</p>
                                </div>
                              );
                            }}
                          />
                          <Area type="monotone" dataKey="price" stroke="#3b82f6" fill="rgba(59,130,246,0.12)" strokeWidth={2} dot={{ fill: "#3b82f6", r: 3 }} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
                  <p className="font-semibold mb-1">Não foi possível verificar as informações da FIPE.</p>
                  <p className="text-xs leading-relaxed mb-3">
                    {fipeError
                      ? "A consulta ao catálogo oficial falhou. Tente novamente em instantes."
                      : "Não encontramos uma variante compatível com este veículo no catálogo. Toque em Selecionar e escolha marca, modelo e ano exatos — salvamos para sempre mostrar o valor real."}
                  </p>
                  <Button size="sm" onClick={() => setFipeModalOpen(true)}>
                    {savedFipeCodes ? "Refazer seleção FIPE" : "Selecionar veículo na FIPE"}
                  </Button>
                </div>
              )}
            </section>
            {row && (
              <FipeSelectorModal
                open={fipeModalOpen}
                onOpenChange={setFipeModalOpen}
                vehicleId={row.vehicle.id}
                initialBrandName={fipeBrand}
                initialModelName={fipeModel}
                initialYear={fipeYear}
              />
            )}

            {/* Recall Oficial SENATRAN */}
            {(displayBrand || displayModel) && (
              <section>
                <h3 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5" /> Recall Oficial
                </h3>
                <VehicleRecallBadge
                  brand={displayBrand}
                  model={displayModel}
                  year={version?.year ?? vehicle.purchaseYear ?? null}
                />
              </section>
            )}

            {/* Passaporte Digital — ficha tab (abaixo do recall) */}
            {vehicle.shareToken ? (
              <div className="bg-white border border-violet-200 rounded-xl p-4 flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-9 h-9 bg-violet-100 rounded-xl flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-violet-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-slate-800 font-bold text-sm">Passaporte Digital ativo</p>
                    <p className="text-slate-500 text-xs mt-0.5 truncate">Link de venda — compartilhe com compradores</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  className="bg-violet-600 hover:bg-violet-700 text-white shrink-0 gap-1.5 shadow-sm"
                  onClick={() => {
                    const url = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/passaporte/${vehicle.shareToken}`;
                    window.open(url, "_blank");
                  }}
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Ver
                </Button>
              </div>
            ) : (
              <div className="bg-white border border-violet-200 rounded-xl p-4 flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-9 h-9 bg-violet-100 rounded-xl flex items-center justify-center shrink-0">
                    <Share2 className="w-4 h-4 text-violet-600" />
                  </div>
                  <div>
                    <p className="text-slate-800 font-bold text-sm">Passaporte Digital de Venda</p>
                    <p className="text-slate-500 text-xs mt-0.5">Histórico completo para mostrar ao comprador</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  className="bg-violet-600 hover:bg-violet-700 text-white shrink-0 gap-1.5 shadow-sm"
                  onClick={async () => {
                    if (!vehicleId) return;
                    const result = await generatePassport.mutateAsync(vehicleId);
                    const url = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/passaporte/${result.shareToken}`;
                    await navigator.clipboard.writeText(url).catch(() => {});
                    toast.success("Passaporte gerado! Link copiado.");
                  }}
                  disabled={generatePassport.isPending}
                >
                  <FileText className="w-3.5 h-3.5" />
                  {generatePassport.isPending ? "..." : "Gerar"}
                </Button>
              </div>
            )}

            {/* Add Plate Prompt — oculto temporariamente */}
            {false && !vehicle.licensePlate && (
              <div className="mt-3">
                <AddPlatePrompt context="central" variant="green" onAddPlate={() => setShowEditModal(true)} />
              </div>
            )}

            {/* Histórico Veicular — oculto temporariamente */}
            {false && vehicle.licensePlate && (
              <VehicleReportCard
                plate={vehicle.licensePlate!}
                prefilledEmail={user?.email ?? ""}
                context="central"
              />
            )}

            {/* Bateria & Autonomia */}
            {(version?.batteryKwh || version?.rangeKm) && (
              <section>
                <h3 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Battery className="w-3.5 h-3.5" /> Bateria & Autonomia
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <SpecCard label="Capacidade da bateria" value={version?.batteryKwh ?? null} unit="kWh" />
                  <SpecCard label="Autonomia estimada" value={version?.rangeKm ?? null} unit="km" />
                  {batteryHealth && (
                    <SpecCard
                      label="Saúde estimada (SOH)"
                      value={`~${batteryHealth.soh}%`}
                    />
                  )}
                  {batteryHealth && (
                    <SpecCard
                      label="Ciclos estimados"
                      value={`~${batteryHealth.cycles}`}
                    />
                  )}
                  {batteryHealth && (
                    <SpecCard label="Química da bateria" value={batteryHealth.chemistry} />
                  )}
                  <SpecCard label="Carregamento AC" value={version?.acChargingKw ?? null} unit="kW" />
                  <SpecCard label="Carregamento DC" value={version?.dcChargingKw ?? null} unit="kW" />
                  <SpecCard label="Conector" value={version?.chargingConnector?.toUpperCase() ?? null} />
                  <SpecCard label="Tempo de recarga (AC)" value={version?.chargingTimeH ? `~${version.chargingTimeH}h` : null} />
                </div>
                {batteryHealth && (
                  <p className="text-slate-400 text-[10px] mt-2 ml-0.5">
                    * Saúde e ciclos são estimativas baseadas nos km rodados e autonomia do modelo. Diagnóstico preciso requer OBD.
                  </p>
                )}
              </section>
            )}

            {/* Consumo */}
            {consumptionValue && (
              <section>
                <h3 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Fuel className="w-3.5 h-3.5" /> Eficiência Energética
                </h3>
                <div className="bg-white border border-emerald-200 rounded-xl p-4 flex items-center gap-4 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                    {modelType === "eletrico" ? <Zap className="w-5 h-5 text-emerald-600" /> : <Fuel className="w-5 h-5 text-emerald-600" />}
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">{consumptionLabel}</p>
                    <p className="text-slate-900 font-bold text-lg leading-tight">{consumptionValue}</p>
                  </div>
                </div>
              </section>
            )}

            {/* Motor & Desempenho */}
            <section>
              <h3 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                <Zap className="w-3.5 h-3.5" /> Motor & Desempenho
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <SpecCard label="Potência" value={version?.motorKw ? `${version.motorKw} kW / ${version.motorHp} cv` : null} />
                <SpecCard label="Torque" value={version?.torqueNm ?? null} unit="Nm" />
                <SpecCard label="0 a 100 km/h" value={version?.zeroTo100 ? `${version.zeroTo100}s` : null} />
                <SpecCard label="Velocidade máxima" value={version?.topSpeedKmh ?? null} unit="km/h" />
                <SpecCard label="Peso" value={version?.weightKg ?? null} unit="kg" />
                {vehicle.purchaseYear && <SpecCard label="Ano de compra" value={vehicle.purchaseYear} />}
              </div>
            </section>

            {/* Garantia */}
            {version?.warrantyBatteryYears && (
              <section>
                <h3 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5" /> Garantia
                </h3>
                <div className="bg-white border border-blue-200 rounded-xl p-4 flex items-center gap-3 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-slate-800 font-bold">Bateria: {version.warrantyBatteryYears} anos</p>
                    {version.warrantyBatteryKm && (
                      <p className="text-slate-500 text-sm">ou {version.warrantyBatteryKm.toLocaleString("pt-BR")} km — o que ocorrer primeiro</p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Manual do proprietário */}
            <VehicleManual
              brand={displayBrand}
              model={displayModel}
              version={version?.name ?? null}
              year={version?.year ?? vehicle.purchaseYear ?? null}
              fallbackUrl={extraData.manualUrl}
            />

            {/* Comunidade do modelo */}
            {row?.model?.id && (
              <a
                href={`/comunidade?modelo=${row.model.id}`}
                className="flex items-center justify-between bg-white border border-violet-200 hover:border-violet-400 hover:bg-violet-50/50 rounded-xl p-4 transition-all group shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4 text-violet-600" />
                  </div>
                  <div>
                    <p className="text-slate-800 font-semibold text-sm">Comunidade {displayBrand} {displayModel}</p>
                    <p className="text-slate-500 text-xs mt-0.5">Converse com outros donos deste modelo</p>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-violet-600 transition-colors shrink-0 ml-3" />
              </a>
            )}



            {/* Classificados CTA */}
            <a
              href="https://volticar.com.br/classificados"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 rounded-xl p-4 transition-all group shadow-sm"
            >
              <div>
                <p className="text-slate-800 font-semibold text-sm">Pensou em vender ou trocar seu eletrificado?</p>
                <p className="text-slate-500 text-xs mt-0.5">Conheça os classificados de eletrificados da VoltiCar</p>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors shrink-0 ml-3" />
            </a>

            {/* CTA oficina */}
            <div className="bg-white border border-emerald-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-slate-800 font-semibold text-sm">Precisa de uma revisão?</p>
                <p className="text-slate-500 text-xs mt-0.5">Oficinas especializadas em {modelType === "eletrico" ? "elétricos" : "híbridos"}</p>
              </div>
              <Button
                size="sm"
                onClick={() => navigate("/oficinas")}
                className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 shadow-sm"
              >
                <MapPin className="w-3.5 h-3.5 mr-1.5" />
                Buscar
              </Button>
            </div>
          </motion.div>
        )}

        {activeTab === "manutencao" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <p className="text-slate-500 text-sm mb-4">
              Agenda preventiva para veículos {vehicleTypeLabel(modelType).toLowerCase()} — baseada no manual oficial
            </p>
            <div className="space-y-3">
              {maintenance?.map((item) => (
                <MaintenanceCard key={item.id} item={item} />
              ))}
              {!maintenance?.length && (
                <div className="text-center py-10 text-slate-400">
                  <Clock className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <p>Carregando agenda...</p>
                </div>
              )}
            </div>

            {/* CTA IA */}
            <div className="mt-5 bg-white border border-blue-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-slate-800 font-semibold text-sm">Dúvidas sobre manutenção?</p>
                <p className="text-slate-500 text-xs mt-0.5">A VoltiCar IA tem o manual do seu veículo</p>
              </div>
              <Button size="sm" onClick={() => setActiveTab("ia")} className="bg-blue-600 hover:bg-blue-700 text-white shrink-0 shadow-sm">
                <Zap className="w-3.5 h-3.5 mr-1.5" /> Perguntar
              </Button>
            </div>
          </motion.div>
        )}

        {activeTab === "historico" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="flex items-center justify-between mb-4">
              <p className="text-slate-500 text-sm">
                {serviceRecords?.length
                  ? `${serviceRecords.length} serviço${serviceRecords.length > 1 ? "s" : ""} registrado${serviceRecords.length > 1 ? "s" : ""}`
                  : "Nenhum serviço registrado"}
              </p>
              <Button
                size="sm"
                onClick={() => setShowAddRecord(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Registrar
              </Button>
            </div>

            {serviceRecords && serviceRecords.length > 0 && (
              <ServiceHistoryCharts records={serviceRecords} />
            )}

            {serviceRecords?.length === 0 ? (
              <div className="text-center py-12">
                <Wrench className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-600 font-medium mb-1">Nenhum serviço registrado</p>
                <p className="text-slate-400 text-sm">Registre manutenções para acompanhar custos e histórico completo do veículo.</p>
                <Button onClick={() => setShowAddRecord(true)} variant="ghost" className="mt-4 text-blue-600 hover:text-blue-700 gap-2">
                  <Plus className="w-4 h-4" /> Adicionar primeiro registro
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {serviceRecords?.slice().reverse().map((record) => (
                  <ServiceRecordCard key={record.id} record={record} vehicleId={vehicleId!} />
                ))}
              </div>
            )}

            {/* ── Passaporte Digital ─────────────────────────── */}
            {vehicle.shareToken ? (
              <div className="mt-6 bg-white border border-violet-200 rounded-2xl p-4 shadow-sm">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 bg-violet-100 rounded-xl flex items-center justify-center">
                    <FileText className="w-4 h-4 text-violet-600" />
                  </div>
                  <div>
                    <p className="text-slate-800 font-bold text-sm">Passaporte Digital ativo</p>
                    <p className="text-slate-500 text-xs">Qualquer pessoa com o link pode ver o histórico</p>
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 flex items-center gap-2 mb-3">
                  <p className="text-slate-500 text-xs font-mono truncate flex-1 min-w-0">
                    {`${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/passaporte/${vehicle.shareToken}`}
                  </p>
                  <button
                    onClick={() => {
                      const url = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/passaporte/${vehicle.shareToken}`;
                      navigator.clipboard.writeText(url);
                      setPassportCopied(true);
                      setTimeout(() => setPassportCopied(false), 2000);
                    }}
                    className="shrink-0 text-slate-400 hover:text-blue-600 transition-colors"
                  >
                    {passportCopied ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1 bg-violet-600 hover:bg-violet-700 text-white gap-1.5 shadow-sm"
                    onClick={() => {
                      const url = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/passaporte/${vehicle.shareToken}`;
                      window.open(url, "_blank");
                    }}
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Ver passaporte
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-6 bg-white border border-violet-200 rounded-2xl p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 bg-violet-100 rounded-xl flex items-center justify-center shrink-0">
                    <Share2 className="w-4 h-4 text-violet-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-slate-800 font-bold text-sm">Passaporte Digital de Venda</p>
                    <p className="text-slate-500 text-xs mt-0.5 leading-relaxed">
                      Gere um link público com todo o histórico de manutenções para compartilhar com compradores.
                    </p>
                    <Button
                      size="sm"
                      className="mt-3 bg-violet-600 hover:bg-violet-700 text-white gap-1.5 shadow-sm"
                      onClick={async () => {
                        if (!vehicleId) return;
                        const result = await generatePassport.mutateAsync(vehicleId);
                        const url = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/passaporte/${result.shareToken}`;
                        await navigator.clipboard.writeText(url).catch(() => {});
                        toast.success("Passaporte gerado! Link copiado.");
                      }}
                      disabled={generatePassport.isPending}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {generatePassport.isPending ? "Gerando..." : "Gerar Passaporte"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === "gastos" && vehicleId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {/* Filters + Add button */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {/* Year filter */}
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={expenseYearFilter}
                  onChange={(e) => setExpenseYearFilter(Number(e.target.value))}
                  className="text-sm text-slate-700 font-semibold bg-white border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              {/* Category filter */}
              <select
                value={expenseCategoryFilter}
                onChange={(e) => setExpenseCategoryFilter(e.target.value as VehicleExpenseCategory | "todas")}
                className="text-sm text-slate-700 bg-white border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                <option value="todas">Todas categorias</option>
                <option value="ipva">IPVA</option>
                <option value="licenciamento">Licenciamento</option>
                <option value="seguro">Seguro</option>
                <option value="multa">Multa</option>
                <option value="recarga">Recarga</option>
                <option value="acessorio">Acessório</option>
                <option value="manutencao">Manutenção</option>
                <option value="outro">Outro</option>
              </select>

              <Button
                size="sm"
                onClick={() => { setExpenseEditTarget(null); setShowAddExpense(true); }}
                className="bg-orange-500 hover:bg-orange-600 text-white gap-1.5 shadow-sm shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Registrar
              </Button>
            </div>

            {/* Summary cards */}
            {(() => {
              const yearExpenses = (expenses ?? []).filter((e) => new Date(e.expenseDate).getFullYear() === expenseYearFilter);
              const filtered = yearExpenses.filter((e) => expenseCategoryFilter === "todas" || e.category === expenseCategoryFilter);
              const totalYear = yearExpenses.reduce((s, e) => s + parseFloat(e.amount), 0);
              const totalFiltered = filtered.reduce((s, e) => s + parseFloat(e.amount), 0);

              const categoryLabels: Record<VehicleExpenseCategory, string> = {
                ipva: "IPVA", licenciamento: "Licenciamento", seguro: "Seguro",
                multa: "Multa", recarga: "Recarga", acessorio: "Acessório",
                manutencao: "Manutenção", outro: "Outro",
              };
              const categoryColors: Record<VehicleExpenseCategory, string> = {
                ipva: "#3b82f6", licenciamento: "#6366f1", seguro: "#8b5cf6",
                multa: "#ef4444", recarga: "#10b981", acessorio: "#f59e0b",
                manutencao: "#f97316", outro: "#64748b",
              };

              const byCategory: Record<string, number> = {};
              for (const e of yearExpenses) {
                byCategory[e.category] = (byCategory[e.category] ?? 0) + parseFloat(e.amount);
              }
              const chartData = Object.entries(byCategory)
                .map(([cat, total]) => ({ cat, label: categoryLabels[cat as VehicleExpenseCategory] ?? cat, total, color: categoryColors[cat as VehicleExpenseCategory] ?? "#64748b" }))
                .sort((a, b) => b.total - a.total);

              const byMonth: Record<string, { month: string; total: number }> = {};
              for (const e of yearExpenses) {
                const d = new Date(e.expenseDate);
                const key = String(d.getMonth() + 1).padStart(2, "0");
                const label = format(d, "MMM", { locale: ptBR });
                if (!byMonth[key]) byMonth[key] = { month: label, total: 0 };
                byMonth[key].total += parseFloat(e.amount);
              }
              const monthChart = Object.values(byMonth);

              return (
                <>
                  {/* Totals */}
                  <div className="grid grid-cols-2 gap-3 mb-5">
                    <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm text-center">
                      <div className="w-7 h-7 rounded-lg bg-orange-50 flex items-center justify-center mx-auto mb-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-orange-500" />
                      </div>
                      <p className="text-slate-900 font-bold text-lg leading-none">
                        {totalYear > 0 ? `R$${totalYear.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : "—"}
                      </p>
                      <p className="text-slate-500 text-[10px] mt-0.5">Total {expenseYearFilter}</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm text-center">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mx-auto mb-1.5">
                        <Package className="w-3.5 h-3.5 text-blue-500" />
                      </div>
                      <p className="text-slate-900 font-bold text-lg leading-none">{yearExpenses.length}</p>
                      <p className="text-slate-500 text-[10px] mt-0.5">registros</p>
                    </div>
                  </div>

                  {/* Bar chart by category */}
                  {chartData.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm mb-4">
                      <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                        <Tag className="w-3.5 h-3.5" /> Por categoria em {expenseYearFilter}
                      </p>
                      <ResponsiveContainer width="100%" height={140}>
                        <BarChart data={chartData} margin={{ top: 2, right: 4, left: -24, bottom: 0 }}>
                          <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                          <YAxis hide />
                          <Tooltip
                            cursor={false}
                            content={({ active, payload }) => {
                              if (!active || !payload?.length) return null;
                              const d = payload[0].payload;
                              return (
                                <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs shadow-md">
                                  <p className="text-slate-500">{d.label}</p>
                                  <p className="text-slate-900 font-bold">R${Number(d.total).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                                </div>
                              );
                            }}
                          />
                          <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                            {chartData.map((entry, index) => (
                              <Cell key={index} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {/* Monthly bars */}
                  {monthChart.length > 1 && (
                    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm mb-4">
                      <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                        <TrendingUp className="w-3.5 h-3.5" /> Por mês em {expenseYearFilter}
                      </p>
                      <ResponsiveContainer width="100%" height={100}>
                        <BarChart data={monthChart} margin={{ top: 2, right: 4, left: -24, bottom: 0 }}>
                          <XAxis dataKey="month" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                          <YAxis hide />
                          <Tooltip
                            cursor={false}
                            content={({ active, payload }) => {
                              if (!active || !payload?.length) return null;
                              const d = payload[0].payload;
                              return (
                                <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs shadow-md">
                                  <p className="text-slate-500">{d.month}</p>
                                  <p className="text-slate-900 font-bold">R${Number(d.total).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                                </div>
                              );
                            }}
                          />
                          <Bar dataKey="total" fill="#f97316" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {/* Expense list */}
                  {filtered.length === 0 ? (
                    <div className="text-center py-12">
                      <DollarSign className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                      <p className="text-slate-600 font-medium mb-1">
                        {expenseCategoryFilter !== "todas" ? `Nenhum gasto de "${categoryLabels[expenseCategoryFilter as VehicleExpenseCategory]}" em ${expenseYearFilter}` : `Nenhum gasto registrado em ${expenseYearFilter}`}
                      </p>
                      <p className="text-slate-400 text-sm">Registre IPVA, seguro, recargas e outros gastos do veículo.</p>
                      <Button onClick={() => { setExpenseEditTarget(null); setShowAddExpense(true); }} variant="ghost" className="mt-4 text-orange-500 hover:text-orange-600 gap-2">
                        <Plus className="w-4 h-4" /> Registrar primeiro gasto
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {expenseCategoryFilter !== "todas" && (
                        <div className="bg-orange-50 border border-orange-200 rounded-xl px-3 py-2 flex items-center justify-between mb-1">
                          <span className="text-orange-700 text-sm font-semibold">
                            {categoryLabels[expenseCategoryFilter as VehicleExpenseCategory]}: R${totalFiltered.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                          <button onClick={() => setExpenseCategoryFilter("todas")} className="text-orange-400 hover:text-orange-600 transition-colors">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      {[...filtered].sort((a, b) => new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime()).map((expense) => (
                        <div key={expense.id} className="group bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm flex items-start gap-3">
                          <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                            style={{ backgroundColor: `${categoryColors[expense.category as VehicleExpenseCategory]}20` }}
                          >
                            <DollarSign className="w-4 h-4" style={{ color: categoryColors[expense.category as VehicleExpenseCategory] }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-slate-800 font-semibold text-sm truncate">{expense.description}</p>
                              <span className="text-slate-900 font-bold text-sm shrink-0">
                                R${parseFloat(expense.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span
                                className="text-xs font-medium px-1.5 py-0.5 rounded-md"
                                style={{ backgroundColor: `${categoryColors[expense.category as VehicleExpenseCategory]}20`, color: categoryColors[expense.category as VehicleExpenseCategory] }}
                              >
                                {categoryLabels[expense.category as VehicleExpenseCategory]}
                              </span>
                              <span className="text-slate-400 text-xs flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {format(new Date(expense.expenseDate + "T12:00:00"), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                              </span>
                            </div>
                            {expense.notes && (
                              <p className="text-slate-400 text-xs mt-1 leading-relaxed truncate">{expense.notes}</p>
                            )}
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <button
                              onClick={() => { setExpenseEditTarget(expense); setShowAddExpense(true); }}
                              className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-300 hover:text-blue-500 transition-all"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={async () => {
                                if (!confirm("Excluir este gasto?")) return;
                                await deleteExpense.mutateAsync({ vehicleId: vehicleId!, expenseId: expense.id });
                                toast.success("Gasto removido");
                              }}
                              className="p-1.5 rounded-lg hover:bg-red-50 text-slate-300 hover:text-red-500 transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </motion.div>
        )}

        {activeTab === "ia" && vehicleId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="mb-4 bg-white border border-blue-200 rounded-xl p-3 flex items-start gap-2.5 shadow-sm">
              <div className="w-6 h-6 rounded-lg bg-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                <Zap className="w-3.5 h-3.5 text-blue-600" />
              </div>
              <p className="text-slate-700 text-xs leading-relaxed">
                A <strong className="text-blue-600">VoltiCar IA</strong> tem acesso ao manual técnico do seu {vehicleName}, seu histórico de serviços{version?.year ? ` e a agenda de manutenção específica para o ${version.year}` : ""}.
              </p>
            </div>
            <VehicleChat vehicleId={vehicleId} vehicleName={vehicleName} />
          </motion.div>
        )}

        {activeTab === "noticias" && vehicleId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-1">
                <Newspaper className="w-4 h-4 text-blue-600" />
                <h3 className="text-slate-900 font-bold text-sm">Notícias sobre {vehicleName}</h3>
              </div>
              <p className="text-slate-500 text-xs">Atualizadas em tempo real pelo Google Notícias.</p>
            </div>

            {news.isLoading && (
              <div className="bg-white border border-slate-200 rounded-xl h-24 animate-pulse" />
            )}
            {news.data?.error && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 text-sm text-orange-700">
                {news.data.error}
              </div>
            )}
            {news.data && !news.data.items.length && !news.data.error && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-slate-500 text-sm">
                Nenhuma notícia encontrada para este veículo.
              </div>
            )}
            <div className="space-y-2">
              {news.data?.items.map((item, i) => (
                <a
                  key={i}
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-blue-400 hover:shadow-md transition-all group"
                >
                  <h4 className="text-slate-900 font-semibold text-sm leading-snug group-hover:text-blue-600 line-clamp-2">
                    {item.title}
                  </h4>
                  {item.description && (
                    <p className="text-slate-600 text-xs mt-1.5 line-clamp-2">{item.description}</p>
                  )}
                  <div className="flex items-center justify-between mt-2 text-xs text-slate-500">
                    <span className="font-medium truncate">{item.source}</span>
                    <span className="shrink-0 ml-2">
                      {item.pubDate ? new Date(item.pubDate).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-blue-600 text-xs mt-2 font-medium">
                    Ler na fonte <ExternalLink className="w-3 h-3" />
                  </div>
                </a>
              ))}
            </div>
          </motion.div>
        )}

        {activeTab === "obd" && vehicleId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <button
              onClick={() => navigate(`/garagem/veiculo/${vehicleId}/obd`)}
              className="w-full text-left rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5 hover:from-primary/15 transition-all group"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">Novo</span>
                  </div>
                  <h3 className="text-lg font-semibold">Abrir OBD Pro</h3>
                  <p className="text-sm text-slate-600">Dashboard ao vivo, IA conversacional, viagens com GPS e Health Score.</p>
                </div>
                <ChevronLeft className="w-5 h-5 rotate-180 text-primary group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
            <ObdPanel vehicleId={vehicleId} />
          </motion.div>
        )}
      </div>

      <AddServiceRecordModal
        open={showAddRecord}
        vehicleId={vehicleId!}
        currentKm={vehicle.currentKm}
        onClose={() => setShowAddRecord(false)}
      />

      <AddExpenseModal
        key={expenseEditTarget?.id ?? "new"}
        open={showAddExpense}
        vehicleId={vehicleId!}
        editing={expenseEditTarget ?? undefined}
        onClose={() => { setShowAddExpense(false); setExpenseEditTarget(null); }}
      />

      {showEditModal && (
        <EditVehicleModal
          open={showEditModal}
          onClose={() => setShowEditModal(false)}
          vehicle={{
            id: vehicle.id,
            nickname: vehicle.nickname,
            color: vehicle.color,
            licensePlate: vehicle.licensePlate,
            currentKm: vehicle.currentKm,
            purchaseYear: vehicle.purchaseYear,
          }}
        />
      )}
    </div>
  );
}
