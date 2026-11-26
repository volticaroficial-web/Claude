import { useState, useCallback, useRef, useEffect } from "react";
import { ImageUpload } from "@/components/image-upload";
import { providerMeta, PROVIDER_TYPES } from "@/lib/provider-types";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useReviewToast as useToast } from "@/hooks/use-review-toast";
import { Layout } from "@/components/layout";
import AdminCrmIntegrationsTab from "@/components/admin-crm-integrations-tab";
import AdminListingStatsTab from "@/components/admin-listing-stats-tab";
import { waLink } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShieldAlert, Check, X, Trash2, Search, RefreshCw, Users, Store,
  Star, MessageSquare, BarChart3, Eye, LogOut, ChevronLeft, ChevronRight,
  Crown, Zap, Mail, Phone, CheckCircle, AlertCircle, ExternalLink,
  CreditCard, TrendingUp, DollarSign, Clock, XCircle, Download, Calendar,
  MessageCircle, Send, Plus, Gift, Pencil, Power, PowerOff, ImageIcon, Upload, Loader2, KeyRound, Car,
  FileText, Brain, Activity, Bell, Megaphone, BatteryCharging, MapPin, QrCode, Heart,
  ShieldCheck, AlertTriangle,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { SERVICES } from "@/lib/services";
import IntegrationsTab from "@/components/admin/IntegrationsTab";
import PushCenterTab from "@/components/admin/PushCenterTab";
import { SignupsTab } from "@/components/admin/SignupsTab";
import QrTrackingTab from "@/components/admin/QrTrackingTab";
import ObdInterestTab from "@/components/admin/ObdInterestTab";
import ObdAccessTab from "@/components/admin/ObdAccessTab";
import SupportTab from "@/components/admin/SupportTab";
import EmailsTab from "@/components/admin/EmailsTab";
import PendingTab, { usePendingCount } from "@/components/admin/PendingTab";
import AppInstallsCard from "@/components/admin/AppInstallsCard";


const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ─── API helpers ─────────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data: { session } } = await supabase.auth.getSession();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts?.headers as Record<string, string> | undefined),
  };
  if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
  const r = await fetch(`${BASE}/api${path}`, {
    credentials: "include",
    ...opts,
    headers,
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({})) as { error?: string };
    throw new Error(err.error ?? `HTTP ${r.status}`);
  }
  if (r.status === 204) return undefined as T;
  return r.json() as Promise<T>;
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface AdminStats {
  workshops: { total: number; verified: number; pending: number; pendingPayment: number; awaitingApproval: number; active: number; sponsored: number; premium: number; free: number; adminCreated: number; cities: number; oficinas: number; carregadores: number; solar: number };
  users: { total: number; admins: number; verified: number };
  reviews: { total: number };
  leads: { total: number; newLeads: number };
  payments: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
    revenueTotal: number;
    revenueMonth: number;
    revenueToday: number;
    donationRevenue?: number;
    donationCount?: number;
    reportRevenue?: number;
    reportCount?: number;
    workshopRevenue?: number;
    workshopCount?: number;
    woocommerceRevenue?: number;
    woocommerceCount?: number;
  };
  chargingStations: { total: number; verified: number; pending: number; public: number; private: number; available: number; cities: number };
}

interface AdminPayment {
  id: number;
  workshopId?: number | null;
  mpPaymentId: string;
  status: string;
  amountCents: number;
  method: string | null;
  payerName: string | null;
  payerEmail: string | null;
  description: string | null;
  paidAt: string | null;
  createdAt: string;
  workshopName: string | null;
  workshopCity: string | null;
  workshopState: string | null;
  workshopPhone: string | null;
  workshopPlan?: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
  source?: "workshop" | "report" | "donation" | "woocommerce" | string;
  plate?: string | null;
  planType?: string | null;
  donationId?: string | null;
}

interface FinancialData {
  daily: { day: string; revenue: number; count: number }[];
  monthly: { month: string; revenue: number; count: number }[];
  byMethod: { method: string; revenue: number; count: number }[];
}

// ─── Formatters ───────────────────────────────────────────────────────────────

const BRL = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const METHOD_LABELS: Record<string, string> = {
  pix: "PIX",
  credit_card: "Cartão de Crédito",
  debit_card: "Cartão de Débito",
  account_money: "Saldo MP",
  ticket: "Boleto",
  bank_transfer: "Transferência",
};

const PAYMENT_STATUS: Record<string, { label: string; cls: string }> = {
  approved: { label: "Aprovado", cls: "bg-green-100 text-green-700" },
  pending: { label: "Pendente", cls: "bg-amber-100 text-amber-700" },
  in_process: { label: "Em análise", cls: "bg-amber-100 text-amber-700" },
  authorized: { label: "Autorizado", cls: "bg-blue-100 text-blue-700" },
  rejected: { label: "Recusado", cls: "bg-red-100 text-red-700" },
  cancelled: { label: "Cancelado", cls: "bg-gray-100 text-gray-700" },
  refunded: { label: "Estornado", cls: "bg-gray-100 text-gray-700" },
};

interface AdminWorkshop {
  id: number; name: string; slug: string; city: string; state: string;
  address: string | null; neighborhood: string | null; zipCode: string | null;
  lat: number; lng: number;
  phone: string | null; whatsapp: string | null; instagram: string | null; website: string | null;
  logoUrl: string | null; bannerUrl: string | null;
  description: string | null;
  verified: boolean; plan: string; subscriptionStatus: string; isAdminCreated: boolean;
  adminApproved: boolean; adminApprovedAt: string | null; adminRejectionReason: string | null;
  avgRating: number; reviewCount: number;
  serviceTypes: string[]; brands: string[]; openingHours: string | null;
  createdAt: string;
  providerType: string;
  owner: { id: number; name: string; email: string; emailVerified: boolean } | null;
  latestPayment: { status: string; mpPaymentId: string; amountCents: number; paidAt: string | null } | null;
}

interface AdminWorkshopImage {
  id: number; workshopId: number; url: string; caption: string | null; createdAt: string;
}

interface AdminUser {
  id: number; name: string; email: string; role: string;
  emailVerified: boolean; workshopId: number | null; createdAt: string;
  workshopName: string | null; workshopSlug: string | null;
}

interface AdminReview {
  id: number; workshopId: number; authorName: string; authorEmail: string | null;
  rating: number; comment: string | null; pending: boolean; createdAt: string;
  workshopName: string | null; workshopSlug: string | null;
}

interface AdminLead {
  id: number; workshopId: number; name: string; phone: string;
  email: string | null; serviceType: string | null; status: string;
  createdAt: string; workshopName: string | null;
}

// ─── Mini components ──────────────────────────────────────────────────────────

const PLAN_CONFIG: Record<string, { label: string; color: string }> = {
  free: { label: "Free", color: "bg-muted text-muted-foreground" },
  premium: { label: "Premium", color: "bg-blue-100 text-blue-700" },
  sponsored: { label: "Patrocinado", color: "bg-amber-100 text-amber-700" },
};

function PlanBadge({ plan }: { plan: string }) {
  const c = PLAN_CONFIG[plan] ?? PLAN_CONFIG.free;
  return <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${c.color}`}>{c.label}</span>;
}

function StatCard({ label, value, sub, icon: Icon, color = "text-primary" }: { label: string; value: number | string; sub?: string; icon: React.ComponentType<{ className?: string }>; color?: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
          <Icon className={`h-4 w-4 ${color}`} />
        </div>
        <p className="text-3xl font-bold">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function Pagination({ page, total, limit, onPage }: { page: number; total: number; limit: number; onPage: (p: number) => void }) {
  const pages = Math.ceil(total / limit);
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-3 text-xs text-muted-foreground">
      <span>{total} registros</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" className="h-7 w-7" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="h-3 w-3" />
        </Button>
        <span className="font-medium">{page}/{pages}</span>
        <Button variant="outline" size="icon" className="h-7 w-7" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          <ChevronRight className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}

// ─── Dashboard tab ────────────────────────────────────────────────────────────

type WidgetType = "financial-summary" | "provider-types" | "operational-stats" | "payment-stats" | "revenue-chart" | "plan-distribution" | "activity-feed" | "charging-stations" | "charging-stations-chart";

interface WidgetConfig {
  id: string;
  type: WidgetType;
}

const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: "w1", type: "financial-summary" },
  { id: "w2", type: "provider-types" },
  { id: "w3", type: "operational-stats" },
  { id: "w4", type: "payment-stats" },
  { id: "w5", type: "revenue-chart" },
  { id: "w6", type: "plan-distribution" },
  { id: "w7", type: "activity-feed" },
  { id: "w8", type: "charging-stations" },
];

const WIDGET_LABELS: Record<WidgetType, { label: string; icon: any }> = {
  "financial-summary": { label: "Resumo Financeiro", icon: DollarSign },
  "provider-types": { label: "Tipos de Prestador", icon: Store },
  "operational-stats": { label: "Stats Operacionais", icon: CheckCircle },
  "payment-stats": { label: "Stats de Pagamentos", icon: CreditCard },
  "revenue-chart": { label: "Gráfico de Receita", icon: TrendingUp },
  "plan-distribution": { label: "Distribuição de Planos", icon: Crown },
  "activity-feed": { label: "Feed de Atividades", icon: Activity },
  "charging-stations": { label: "Eletropostos", icon: BatteryCharging },
  "charging-stations-chart": { label: "Gráfico de Eletropostos", icon: BarChart3 },
};

function WidgetRenderer({ type, stats, financial }: { type: WidgetType; stats: AdminStats; financial: FinancialData | undefined }) {
  const chartData = (financial?.daily ?? []).map(d => ({
    day: d.day.slice(8, 10) + "/" + d.day.slice(5, 7),
    Receita: d.revenue / 100,
    Pagamentos: d.count,
  }));

  switch (type) {
    case "financial-summary":
      return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-green-700 uppercase tracking-wide">Receita Total</p>
                <DollarSign className="h-4 w-4 text-green-600" />
              </div>
              <p className="text-3xl font-bold text-green-700">{BRL(stats.payments.revenueTotal)}</p>
              <p className="text-xs text-green-600 mt-1">{stats.payments.approved} pagamentos aprovados</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">Receita do Mês</p>
                <Calendar className="h-4 w-4 text-blue-600" />
              </div>
              <p className="text-3xl font-bold text-blue-700">{BRL(stats.payments.revenueMonth)}</p>
              <p className="text-xs text-blue-600 mt-1">{new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-purple-700 uppercase tracking-wide">Receita Hoje</p>
                <TrendingUp className="h-4 w-4 text-purple-600" />
              </div>
              <p className="text-3xl font-bold text-purple-700">{BRL(stats.payments.revenueToday)}</p>
              <p className="text-xs text-purple-600 mt-1">{new Date().toLocaleDateString("pt-BR")}</p>
            </CardContent>
          </Card>
        </div>
      );
    case "provider-types":
      return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-slate-50 to-gray-50 border-slate-200">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">🔧 Oficinas</p>
                <span className="text-xs text-muted-foreground">{stats.workshops.cities} cidades</span>
              </div>
              <p className="text-3xl font-bold text-slate-800">{stats.workshops.oficinas}</p>
              <p className="text-xs text-slate-500 mt-1">mecânica EV e híbridos</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-yellow-50 to-amber-50 border-yellow-200">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-yellow-700 uppercase tracking-wide">⚡ Carregadores</p>
              </div>
              <p className="text-3xl font-bold text-yellow-800">{stats.workshops.carregadores}</p>
              <p className="text-xs text-yellow-600 mt-1">instaladores de wallbox</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-orange-700 uppercase tracking-wide">☀️ Energia Solar</p>
              </div>
              <p className="text-3xl font-bold text-orange-800">{stats.workshops.solar}</p>
              <p className="text-xs text-orange-600 mt-1">instaladores de painéis</p>
            </CardContent>
          </Card>
        </div>
      );
    case "operational-stats":
      return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Total prestadores" value={stats.workshops.total} sub={`${stats.workshops.cities} cidades`} icon={Store} />
          <StatCard label="Ativas" value={stats.workshops.active} sub="com plano ativo" icon={CheckCircle} color="text-green-500" />
          <StatCard label="Pend. pagamento" value={stats.workshops.pendingPayment} sub="aguardando MP" icon={Clock} color="text-amber-500" />
          <StatCard label="Verificadas" value={stats.workshops.verified} icon={CheckCircle} color="text-green-500" />
        </div>
      );
    case "payment-stats":
      return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Pag. aprovados" value={stats.payments.approved} icon={Check} color="text-green-500" />
          <StatCard label="Pag. pendentes" value={stats.payments.pending} icon={Clock} color="text-amber-500" />
          <StatCard label="Pag. recusados" value={stats.payments.rejected} icon={XCircle} color="text-red-500" />
          <StatCard label="Leads novos" value={stats.leads.newLeads} sub={`${stats.leads.total} total`} icon={MessageSquare} color="text-blue-500" />
        </div>
      );
    case "revenue-chart":
      return (
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Receita dos últimos 30 dias
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" tickFormatter={(v) => `R$${v}`} />
                  <Tooltip
                    formatter={(value: number) => [value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), "Receita"]}
                    labelFormatter={(l) => `Dia ${l}`}
                    contentStyle={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="Receita" stroke="#10b981" strokeWidth={2} fill="url(#revGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      );
    case "plan-distribution":
      return (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <StatCard label="Patrocinadas" value={stats.workshops.sponsored} icon={Crown} color="text-amber-500" />
          <StatCard label="Premium" value={stats.workshops.premium} icon={Zap} color="text-blue-500" />
          <StatCard label="Free" value={stats.workshops.free} icon={Store} />
          <StatCard label="Grátis (admin)" value={stats.workshops.adminCreated} sub="cadastros isentos" icon={Gift} color="text-purple-500" />
          <StatCard label="Avaliações" value={stats.reviews.total} icon={Star} />
        </div>
      );
    case "activity-feed":
      return <ActivityFeed />;
    case "charging-stations":
      return (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <StatCard label="Eletropostos" value={stats.chargingStations.total} sub={`${stats.chargingStations.cities} cidades`} icon={BatteryCharging} />
          <StatCard label="Verificados" value={stats.chargingStations.verified} icon={CheckCircle} color="text-green-500" />
          <StatCard label="Pendentes" value={stats.chargingStations.pending} icon={Clock} color="text-amber-500" />
          <StatCard label="Disponíveis" value={stats.chargingStations.available} icon={Zap} color="text-blue-500" />
          <StatCard label="Públicos" value={stats.chargingStations.public} icon={Eye} color="text-purple-500" />
        </div>
      );
    case "charging-stations-chart":
      return null;
    default:
      return null;
  }
}

function DashboardTab() {
  const { data: stats } = useQuery<AdminStats>({
    queryKey: ["/admin/stats"],
    queryFn: () => apiFetch("/admin/stats"),
    refetchInterval: 30000,
  });

  const { data: financial } = useQuery<FinancialData>({
    queryKey: ["/admin/financial", 30],
    queryFn: () => apiFetch("/admin/financial?days=30"),
    refetchInterval: 60000,
  });

  const [editing, setEditing] = useState(false);
  const [widgets, setWidgets] = useState<WidgetConfig[]>(() => {
    try {
      const saved = localStorage.getItem("admin-dashboard-widgets");
      if (!saved) return DEFAULT_WIDGETS;
      const parsed: WidgetConfig[] = JSON.parse(saved);
      // Remove duplicates keeping first occurrence of each type
      const seen = new Set<string>();
      const deduped = parsed.filter(w => {
        if (seen.has(w.type)) return false;
        seen.add(w.type);
        return true;
      });
      // If deduplication removed entries, persist clean state immediately
      if (deduped.length !== parsed.length) {
        try { localStorage.setItem("admin-dashboard-widgets", JSON.stringify(deduped)); } catch { /* ignore */ }
      }
      return deduped.length > 0 ? deduped : DEFAULT_WIDGETS;
    } catch { return DEFAULT_WIDGETS; }
  });

  useEffect(() => {
    localStorage.setItem("admin-dashboard-widgets", JSON.stringify(widgets));
  }, [widgets]);

  function addWidget(type: WidgetType) {
    setWidgets(w => w.some(x => x.type === type) ? w : [...w, { id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, type }]);
  }

  function removeWidget(id: string) {
    setWidgets(w => w.filter(x => x.id !== id));
  }

  function moveWidget(id: string, dir: -1 | 1) {
    setWidgets(w => {
      const idx = w.findIndex(x => x.id === id);
      if (idx < 0) return w;
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= w.length) return w;
      const copy = [...w];
      const [item] = copy.splice(idx, 1);
      copy.splice(newIdx, 0, item);
      return copy;
    });
  }

  if (!stats) return <div className="py-10 text-center text-muted-foreground">Carregando...</div>;

  return (
    <div className="space-y-6">
      {/* Edit bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {editing && (
            <>
              <span className="text-sm font-medium text-muted-foreground">Adicionar:</span>
              {(Object.entries(WIDGET_LABELS) as [WidgetType, { label: string; icon: any }][]).map(([type, cfg]) => {
                const Icon = cfg.icon;
                return (
                  <Button key={type} size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => addWidget(type)}>
                    <Icon className="h-3 w-3" />{cfg.label}
                  </Button>
                );
              })}
            </>
          )}
        </div>
        <Button size="sm" variant={editing ? "default" : "outline"} className="h-8 text-xs gap-1" onClick={() => setEditing(v => !v)}>
          {editing ? <><Check className="h-3.5 w-3.5" />Concluir</> : <><Pencil className="h-3.5 w-3.5" />Editar dashboard</>}
        </Button>
      </div>

      {editing && (
        <p className="text-xs text-muted-foreground">
          Use ↑/↓ para reordenar widgets e ✕ para remover. Clique "Concluir" para salvar.
        </p>
      )}

      <AppInstallsCard />

      {/* Widgets */}
      {widgets.map((w, i) => (
        <div key={w.id} className="relative group">
          {editing && (
            <div className="flex items-center gap-1 mb-1">
              <span className="text-xs font-medium text-muted-foreground">{WIDGET_LABELS[w.type].label}</span>
              <div className="flex-1" />
              <Button size="sm" variant="ghost" className="h-6 w-6 p-0" disabled={i === 0} onClick={() => moveWidget(w.id, -1)}><ChevronLeft className="h-3 w-3 rotate-90" /></Button>
              <Button size="sm" variant="ghost" className="h-6 w-6 p-0" disabled={i === widgets.length - 1} onClick={() => moveWidget(w.id, 1)}><ChevronRight className="h-3 w-3 rotate-90" /></Button>
              <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive hover:bg-destructive/10" onClick={() => removeWidget(w.id)}><X className="h-3 w-3" /></Button>
            </div>
          )}
          <WidgetRenderer type={w.type} stats={stats} financial={financial} />
        </div>
      ))}

      {widgets.length === 0 && (
        <div className="text-center py-12 border-2 border-dashed rounded-lg">
          <p className="text-sm text-muted-foreground">Dashboard vazio. Clique em "Editar dashboard" para adicionar widgets.</p>
        </div>
      )}
    </div>
  );
}

interface ActivityItem {
  id: number; type: string; detail: string; entity: string; createdAt: string;
}

const ACTIVITY_ICONS: Record<string, any> = {
  user_registered: Users,
  workshop_registered: Store,
  vehicle_added: Car,
  payment_received: CreditCard,
  report_created: FileText,
};

const ACTIVITY_COLORS: Record<string, string> = {
  user_registered: "bg-blue-100 text-blue-700",
  workshop_registered: "bg-emerald-100 text-emerald-700",
  vehicle_added: "bg-violet-100 text-violet-700",
  payment_received: "bg-amber-100 text-amber-700",
  report_created: "bg-cyan-100 text-cyan-700",
};

const ACTIVITY_LABELS: Record<string, string> = {
  user_registered: "Novo usuário",
  workshop_registered: "Nova oficina",
  vehicle_added: "Veículo cadastrado",
  payment_received: "Pagamento",
  report_created: "Consulta criada",
};

function ActivityFeed() {
  const { data } = useQuery<{ activities: ActivityItem[] }>({
    queryKey: ["/admin/activities"],
    queryFn: () => apiFetch("/admin/activities?limit=20"),
    refetchInterval: 15000,
  });

  const activities = data?.activities ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          Atividades em tempo real
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
          {activities.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhuma atividade recente</p>
          ) : activities.map((a) => {
            const Icon = ACTIVITY_ICONS[a.type] ?? Activity;
            const colorCls = ACTIVITY_COLORS[a.type] ?? "bg-gray-100 text-gray-700";
            return (
              <div key={`${a.type}-${a.id}`} className="flex items-center gap-3 py-2 border-b last:border-0">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${colorCls}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{ACTIVITY_LABELS[a.type] ?? a.type}</p>
                  <p className="text-xs text-muted-foreground truncate">{a.detail}</p>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(a.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Payments tab ─────────────────────────────────────────────────────────────

function PaymentsTab() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const LIMIT = 25;

  const query = useQuery<{ payments: AdminPayment[]; total: number }>({
    queryKey: ["/admin/payments", search, status, source, dateFrom, dateTo, page],
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(LIMIT), offset: String((page - 1) * LIMIT) });
      if (search) params.set("search", search);
      if (status !== "all") params.set("status", status);
      if (source !== "all") params.set("source", source);
      if (dateFrom) params.set("dateFrom", new Date(dateFrom).toISOString());
      if (dateTo) {
        const d = new Date(dateTo); d.setHours(23, 59, 59, 999);
        params.set("dateTo", d.toISOString());
      }
      return apiFetch(`/admin/payments?${params}`);
    },
    refetchInterval: 30000,
  });

  function exportCsv() {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    if (source !== "all") params.set("source", source);
    if (dateFrom) params.set("dateFrom", new Date(dateFrom).toISOString());
    if (dateTo) {
      const d = new Date(dateTo); d.setHours(23, 59, 59, 999);
      params.set("dateTo", d.toISOString());
    }
    window.open(`${BASE}/api/admin/payments/export?${params}`, "_blank");
  }

  const payments = query.data?.payments ?? [];

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-end">
        <div className="relative flex-1 min-w-56">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar oficina, e-mail ou ID MP..." className="pl-9 h-9" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Select value={status} onValueChange={v => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            <SelectItem value="approved">Aprovados</SelectItem>
            <SelectItem value="pending">Pendentes</SelectItem>
            <SelectItem value="rejected">Recusados/Cancelados</SelectItem>
          </SelectContent>
        </Select>
        <Select value={source} onValueChange={v => { setSource(v); setPage(1); }}>
          <SelectTrigger className="w-44 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            <SelectItem value="workshop">Planos de oficina</SelectItem>
            <SelectItem value="woocommerce">Loja VoltiCar</SelectItem>
            <SelectItem value="donation">Apoios / doações</SelectItem>
            <SelectItem value="report">Consultas de placa</SelectItem>
          </SelectContent>
        </Select>
        <div>
          <label className="text-xs text-muted-foreground block mb-0.5">De</label>
          <Input type="date" className="h-9 w-36" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1); }} />
        </div>
        <div>
          <label className="text-xs text-muted-foreground block mb-0.5">Até</label>
          <Input type="date" className="h-9 w-36" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1); }} />
        </div>
        <Button variant="outline" size="sm" className="h-9" onClick={() => query.refetch()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
        <Button size="sm" className="h-9" onClick={exportCsv}>
          <Download className="h-4 w-4 mr-2" />CSV
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                {["Tipo", "Oficina / Consulta", "Pagador", "Método", "Valor", "Status", "ID MP", "Data", "Ações"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {query.isLoading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}><td colSpan={9} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td></tr>
                  ))
                : query.isError
                  ? <tr><td colSpan={9} className="px-4 py-10 text-center text-red-500">{(query.error as Error)?.message ?? "Erro ao carregar pagamentos"}</td></tr>
                : payments.length === 0
                  ? <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">Nenhum pagamento encontrado</td></tr>
                  : payments.map(p => {
                      const s = PAYMENT_STATUS[p.status] ?? { label: p.status, cls: "bg-muted text-muted-foreground" };
                      const isPending = ["pending", "in_process", "authorized"].includes(p.status);
                      const isReport = p.source === "report";
                      const isDonation = p.source === "donation";
                      const isWooCommerce = p.source === "woocommerce";
                      const contactPhone = (isReport || isWooCommerce) ? "" : (p.workshopPhone ?? "");
                      const contactEmail = (isReport || isDonation || isWooCommerce) ? (p.payerEmail ?? "") : (p.ownerEmail ?? "");
                      const PLAN_LABELS: Record<string, string> = { free: "Free", premium: "Premium", sponsored: "Patrocinado", bronze: "Bronze", prata: "Prata", ouro: "Ouro", diamante: "Diamante" };
                      const planLabel = isReport
                        ? `Consulta ${PLAN_LABELS[p.planType ?? ""] ?? p.planType ?? "de placa"} – Placa ${p.plate ?? "?"}`
                        : isDonation
                          ? `Apoio ao projeto – ${p.payerName ?? "Apoiador"}`
                          : isWooCommerce
                            ? `Venda Loja VoltiCar – ${p.description ?? p.mpPaymentId}`
                            : `Plano ${PLAN_LABELS[p.workshopPlan ?? ""] ?? p.workshopPlan ?? "VoltiCar"} – ${p.workshopName ?? "sua oficina"}`;
                      const waMsg = isReport
                        ? `Olá! Identificamos que o pagamento da sua *${planLabel}* na VoltiCar está pendente.\n\nFinalize o pagamento para receber o relatório completo do veículo na sua caixa de entrada.\n\nCaso precise de ajuda, estamos à disposição!`
                        : `Olá! Identificamos que o pagamento do *${planLabel}* na VoltiCar ainda está pendente.\n\nFinalize o pagamento para ativar o perfil da sua oficina e começar a receber clientes interessados em veículos elétricos e híbridos.\n\nCaso precise de ajuda, estamos à disposição!`;
                      const emailSubject = isReport
                        ? `Pagamento pendente – ${planLabel} – VoltiCar`
                        : `Pagamento pendente – ${planLabel} – VoltiCar`;
                      const emailBody = isReport
                        ? `Olá!%0A%0AIdentificamos que o pagamento da sua ${planLabel} na VoltiCar ainda está pendente.%0A%0AAssim que o pagamento for confirmado, o relatório completo do veículo será enviado automaticamente para o seu e-mail.%0A%0ACaso tenha dúvidas ou precise de suporte, estamos à disposição.%0A%0AAtenciosamente,%0AEquipe VoltiCar`
                        : `Olá!%0A%0AIdentificamos que o pagamento do ${planLabel} na VoltiCar ainda está pendente.%0A%0AAssim que o pagamento for confirmado, o perfil da sua oficina será publicado automaticamente na plataforma VoltiCar e você começará a receber contatos de clientes.%0A%0ACaso tenha dúvidas ou precise de suporte, estamos à disposição.%0A%0AAtenciosamente,%0AEquipe VoltiCar`;
                      return (
                        <tr key={`${isReport ? "r" : "w"}-${p.id}`} className="hover:bg-muted/30">
                          <td className="px-4 py-3">
                            {isReport ? (
                              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 whitespace-nowrap">Consulta Placa</span>
                            ) : isDonation ? (
                              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700 whitespace-nowrap">Apoio</span>
                            ) : isWooCommerce ? (
                              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 whitespace-nowrap">Loja</span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">Oficina</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {isReport ? (
                              <>
                                <div className="font-medium text-sm font-mono">{p.plate ?? "—"}</div>
                                <div className="text-xs text-muted-foreground capitalize">{p.planType ?? ""}</div>
                              </>
                            ) : isDonation ? (
                              <>
                                <div className="font-medium text-sm">Apoio VoltiCar</div>
                                <div className="text-xs text-muted-foreground">{p.description ?? "Doação ao projeto"}</div>
                              </>
                            ) : isWooCommerce ? (
                              <>
                                <div className="font-medium text-sm">Loja VoltiCar</div>
                                <div className="text-xs text-muted-foreground">{p.description ?? p.mpPaymentId}</div>
                              </>
                            ) : (
                              <>
                                <div className="font-medium text-sm">{p.workshopName ?? "—"}</div>
                                <div className="text-xs text-muted-foreground">{p.workshopCity}, {p.workshopState}</div>
                                {p.ownerName && (
                                  <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                                    <Mail className="h-3 w-3" />{p.ownerEmail}
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {p.payerName ?? <span className="text-muted-foreground">—</span>}
                            {p.payerEmail && <div className="text-muted-foreground">{p.payerEmail}</div>}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <Badge variant="outline" className="text-xs font-medium">
                              {p.method ? (METHOD_LABELS[p.method] ?? p.method) : "—"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 font-semibold text-sm whitespace-nowrap">{BRL(p.amountCents)}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.cls}`}>{s.label}</span>
                          </td>
                          <td className="px-4 py-3 text-xs font-mono text-muted-foreground max-w-[120px] truncate">{p.mpPaymentId}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                            <div>{new Date(p.paidAt ?? p.createdAt).toLocaleDateString("pt-BR")}</div>
                            <div className="text-[10px]">{new Date(p.paidAt ?? p.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
                          </td>
                          <td className="px-4 py-3">
                            {isPending && (
                              <div className="flex gap-1 flex-wrap">
                                {contactPhone && (
                                  <a
                                    href={waLink(contactPhone, waMsg) ?? "#"}
                                    target="_blank"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-green-50 text-green-600 text-xs font-medium hover:bg-green-100 transition-colors"
                                    title="Enviar WhatsApp"
                                  >
                                    <MessageCircle className="h-3 w-3" />WhatsApp
                                  </a>
                                )}
                                {contactEmail && (
                                  <a
                                    href={`mailto:${contactEmail}?subject=${encodeURIComponent(emailSubject)}&body=${emailBody}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 text-blue-600 text-xs font-medium hover:bg-blue-100 transition-colors"
                                    title="Enviar E-mail"
                                  >
                                    <Send className="h-3 w-3" />E-mail
                                  </a>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
            </tbody>
          </table>
        </div>
        {query.data && (
          <div className="px-4 pb-3">
            <Pagination page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />
          </div>
        )}
      </Card>
    </div>
  );
}

// ─── Financial tab ────────────────────────────────────────────────────────────

function FinancialTab() {
  const [days, setDays] = useState("30");

  const { data: stats } = useQuery<AdminStats>({
    queryKey: ["/admin/stats"],
    queryFn: () => apiFetch("/admin/stats"),
    refetchInterval: 30000,
  });
  const { data: fin } = useQuery<FinancialData>({
    queryKey: ["/admin/financial", days],
    queryFn: () => apiFetch(`/admin/financial?days=${days}`),
    refetchInterval: 60000,
  });

  function exportAll() {
    window.open(`${BASE}/api/admin/payments/export`, "_blank");
  }

  const daily = (fin?.daily ?? []).map(d => ({
    day: d.day.slice(8, 10) + "/" + d.day.slice(5, 7),
    Receita: d.revenue / 100,
    Pagamentos: d.count,
  }));

  const monthly = (fin?.monthly ?? []).map(m => ({
    month: m.month,
    Receita: m.revenue / 100,
  }));

  const PIE_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"];
  const byMethod = (fin?.byMethod ?? []).map(m => ({
    name: METHOD_LABELS[m.method] ?? m.method,
    value: m.revenue / 100,
    count: m.count,
  }));

  const approvedPayments = stats?.payments.approved ?? 0;
  const donationTotal = (stats?.payments as any)?.donationRevenue ?? 0;
  const reportTotal = (stats?.payments as any)?.reportRevenue ?? 0;
  const workshopTotal = (stats?.payments as any)?.workshopRevenue ?? 0;
  const woocommerceTotal = stats?.payments.woocommerceRevenue ?? 0;
  const classifiedTotal = (stats?.payments as any)?.classifiedRevenue ?? 0;
  const classifiedCount = (stats?.payments as any)?.classifiedCount ?? 0;
  const classifiedToday = (stats?.payments as any)?.classifiedRevenueToday ?? 0;

  return (
    <div className="space-y-6">
      {/* Summary */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Arrecadado total" value={BRL(stats.payments.revenueTotal)} sub={`${approvedPayments} pagamentos`} icon={DollarSign} color="text-green-500" />
          <StatCard label="Este mês" value={BRL(stats.payments.revenueMonth)} icon={Calendar} color="text-blue-500" />
          <StatCard label="Hoje" value={BRL(stats.payments.revenueToday)} icon={TrendingUp} color="text-purple-500" />
          <StatCard label="Pendentes" value={stats.payments.pending} sub={`${stats.payments.rejected} recusados`} icon={Clock} color="text-amber-500" />
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground font-medium">Loja VoltiCar</p><p className="text-2xl font-bold text-emerald-600">{BRL(woocommerceTotal)}</p><p className="text-xs text-muted-foreground">{stats.payments.woocommerceCount ?? 0} pagamentos</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground font-medium">Apoios / doações</p><p className="text-2xl font-bold text-rose-600">{BRL(donationTotal)}</p><p className="text-xs text-muted-foreground">{stats.payments.donationCount ?? 0} pagamentos</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground font-medium">Consultas de placa</p><p className="text-2xl font-bold text-amber-600">{BRL(reportTotal)}</p><p className="text-xs text-muted-foreground">{stats.payments.reportCount ?? 0} pagamentos</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground font-medium">Planos de oficina</p><p className="text-2xl font-bold text-blue-600">{BRL(workshopTotal)}</p><p className="text-xs text-muted-foreground">{stats.payments.workshopCount ?? 0} pagamentos</p></CardContent></Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs text-muted-foreground font-medium">Classificados</p>
              <p className="text-2xl font-bold text-cyan-600">{BRL(classifiedTotal)}</p>
              <p className="text-xs text-muted-foreground">{classifiedCount} pagamentos</p>
              <p className="text-xs mt-1 text-cyan-700 font-medium">Hoje: {BRL(classifiedToday)}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Últimos 7 dias</SelectItem>
            <SelectItem value="30">Últimos 30 dias</SelectItem>
            <SelectItem value="90">Últimos 90 dias</SelectItem>
            <SelectItem value="180">Últimos 180 dias</SelectItem>
            <SelectItem value="365">Últimos 365 dias</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" className="h-9" onClick={exportAll}>
          <Download className="h-4 w-4 mr-2" />Exportar tudo (CSV)
        </Button>
      </div>

      {/* Daily revenue chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Receita diária</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="finGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" tickFormatter={(v) => `R$${v}`} />
                <Tooltip
                  formatter={(value: number) => [value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), "Receita"]}
                  contentStyle={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }}
                />
                <Area type="monotone" dataKey="Receita" stroke="#10b981" strokeWidth={2} fill="url(#finGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Receita mensal (últimos 12 meses)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" tickFormatter={(v) => `R$${v}`} />
                  <Tooltip formatter={(value: number) => [value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), "Receita"]}
                    contentStyle={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="Receita" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* By method */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Receita por método</CardTitle>
          </CardHeader>
          <CardContent>
            {byMethod.length === 0 ? (
              <div className="h-60 flex items-center justify-center text-sm text-muted-foreground">Sem dados</div>
            ) : (
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byMethod} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={(e: { name?: string }) => e.name ?? ""}>
                      {byMethod.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Monthly table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Tabela mensal</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  {["Mês", "Pagamentos", "Receita"].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {(fin?.monthly ?? []).length === 0
                  ? <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">Nenhum pagamento aprovado</td></tr>
                  : fin?.monthly.slice().reverse().map(m => (
                    <tr key={m.month} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">{m.month}</td>
                      <td className="px-4 py-3 text-muted-foreground">{m.count}</td>
                      <td className="px-4 py-3 font-semibold">{BRL(m.revenue)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Workshops tab ────────────────────────────────────────────────────────────

function WorkshopsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterVerified, setFilterVerified] = useState("all");
  const [filterPlan, setFilterPlan] = useState("all");
  const [filterAdmin, setFilterAdmin] = useState("all");
  const [filterApproval, setFilterApproval] = useState("all");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [editWorkshop, setEditWorkshop] = useState<AdminWorkshop | null>(null);
  const [filterProviderType, setFilterProviderType] = useState("all");
  const [rejecting, setRejecting] = useState<AdminWorkshop | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const LIMIT = 20;

  const query = useQuery<{ workshops: AdminWorkshop[]; total: number }>({
    queryKey: ["/admin/workshops", search, filterVerified, filterPlan, filterAdmin, filterProviderType, filterApproval, page],
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(LIMIT), offset: String((page - 1) * LIMIT) });
      if (search) params.set("search", search);
      if (filterVerified !== "all") params.set("verified", filterVerified);
      if (filterPlan !== "all") params.set("plan", filterPlan);
      if (filterAdmin === "admin") params.set("isAdminCreated", "true");
      if (filterAdmin === "paid") params.set("hasPayment", "true");
      if (filterAdmin === "free") params.set("isAdminCreated", "false");
      if (filterProviderType !== "all") params.set("providerType", filterProviderType);
      if (filterApproval !== "all") params.set("approval", filterApproval);
      return apiFetch(`/admin/workshops?${params}`);
    },
    refetchInterval: 30000,
  });

  const patch = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Record<string, unknown> }) =>
      apiFetch(`/admin/workshops/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/admin/workshops"] }),
  });

  const toggleActive = useMutation({
    mutationFn: (id: number): Promise<{ subscriptionStatus: string }> =>
      apiFetch(`/admin/workshops/${id}/toggle-active`, { method: "PATCH" }),
    onSuccess: (data: { subscriptionStatus: string }) => {
      qc.invalidateQueries({ queryKey: ["/admin/workshops"] });
      toast({ title: data.subscriptionStatus === "active" ? "Oficina ativada" : "Oficina desativada" });
    },
  });

  const del = useMutation({
    mutationFn: (id: number) => apiFetch(`/admin/workshops/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/admin/workshops"] });
      qc.invalidateQueries({ queryKey: ["/admin/stats"] });
      toast({ title: "Oficina excluída" });
    },
  });

  const approveAd = useMutation({
    mutationFn: (id: number) => apiFetch(`/admin/workshops/${id}/approve`, { method: "PATCH" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/admin/workshops"] });
      qc.invalidateQueries({ queryKey: ["/admin/stats"] });
      toast({ title: "Anúncio aprovado! Já aparece publicamente." });
    },
  });
  const rejectAd = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      apiFetch(`/admin/workshops/${id}/reject`, { method: "PATCH", body: JSON.stringify({ reason }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/admin/workshops"] });
      qc.invalidateQueries({ queryKey: ["/admin/stats"] });
      toast({ title: "Anúncio rejeitado.", description: "O dono será avisado." });
      setRejecting(null); setRejectReason("");
    },
  });

  const create = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiFetch("/admin/workshops", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/admin/workshops"] });
      qc.invalidateQueries({ queryKey: ["/admin/stats"] });
      toast({ title: "Oficina cadastrada!" });
      setShowCreate(false);
    },
  });

  function approve(id: number) {
    patch.mutate({ id, data: { verified: true } }, { onSuccess: () => toast({ title: "Oficina verificada!" }) });
  }
  function changePlan(id: number, plan: string) {
    patch.mutate({ id, data: { plan } }, { onSuccess: () => toast({ title: `Plano alterado para ${plan}` }) });
  }

  const workshops = query.data?.workshops ?? [];

  function PaymentStatusBadge({ w }: { w: AdminWorkshop }) {
    if (w.isAdminCreated) {
      return <Badge className="bg-purple-100 text-purple-700 border-0 text-xs"><Gift className="h-3 w-3 mr-1" />Gratuito</Badge>;
    }
    const s = w.latestPayment?.status ?? w.subscriptionStatus;
    const statusMap: Record<string, { label: string; cls: string }> = {
      approved: { label: "Aprovado", cls: "bg-green-100 text-green-700" },
      active: { label: "Aprovado", cls: "bg-green-100 text-green-700" },
      pending: { label: "Pendente", cls: "bg-amber-100 text-amber-700" },
      in_process: { label: "Pendente", cls: "bg-amber-100 text-amber-700" },
      authorized: { label: "Pendente", cls: "bg-amber-100 text-amber-700" },
      rejected: { label: "Recusado", cls: "bg-red-100 text-red-700" },
      cancelled: { label: "Cancelado", cls: "bg-gray-100 text-gray-700" },
      refunded: { label: "Estornado", cls: "bg-gray-100 text-gray-700" },
      inactive: { label: "Inativo", cls: "bg-gray-100 text-gray-700" },
    };
    const c = statusMap[s] ?? { label: "Desconhecido", cls: "bg-muted text-muted-foreground" };
    return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${c.cls}`}>{c.label}</span>;
  }

  return (
    <div className="space-y-4">
      {/* Provider type sub-tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-xl w-fit">
        {[
          { value: "all", label: "Todos" },
          { value: "oficina", label: "🔧 Oficinas" },
          { value: "servicos", label: "⚡ Serviços" },
        ].map(tab => (
          <button
            key={tab.value}
            type="button"
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
              filterProviderType === tab.value
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => { setFilterProviderType(tab.value); setPage(1); }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Header + filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por nome ou cidade..." className="pl-9 h-9" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Select value={filterVerified} onValueChange={v => { setFilterVerified(v); setPage(1); }}>
          <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value="false">Pendentes</SelectItem>
            <SelectItem value="true">Verificadas</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterPlan} onValueChange={v => { setFilterPlan(v); setPage(1); }}>
          <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os planos</SelectItem>
            <SelectItem value="free">Free</SelectItem>
            <SelectItem value="premium">Premium</SelectItem>
            <SelectItem value="sponsored">Patrocinado</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterAdmin} onValueChange={v => { setFilterAdmin(v); setPage(1); }}>
          <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as origens</SelectItem>
            <SelectItem value="paid">Pagas</SelectItem>
            <SelectItem value="free">Cadastro comum</SelectItem>
            <SelectItem value="admin">Grátis (admin)</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterApproval} onValueChange={v => { setFilterApproval(v); setPage(1); }}>
          <SelectTrigger className="w-48 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toda aprovação</SelectItem>
            <SelectItem value="awaiting">⏳ Aguardando aprovação</SelectItem>
            <SelectItem value="approved">✓ Aprovados</SelectItem>
            <SelectItem value="rejected">✗ Rejeitados</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" className="h-9" onClick={() => query.refetch()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
        <Button size="sm" className="h-9 bg-purple-600 hover:bg-purple-700 text-white" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4 mr-2" />Cadastrar
        </Button>
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                {["Oficina", "Contato/Owner", "Plano", "Status", "Pagamento", "Avaliação", "Ações"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {query.isLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded w-full" /></td></tr>
                ))
                : workshops.length === 0
                  ? <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Nenhuma oficina encontrada</td></tr>
                  : workshops.map(w => (
                    <tr key={w.id} className={`hover:bg-muted/30 ${!w.verified ? "bg-amber-50/30" : ""}`}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-sm flex items-center gap-1.5">
                          {w.name}
                          {w.isAdminCreated && (
                            <Badge className="bg-purple-100 text-purple-700 border-0 text-[10px] px-1.5 py-0" title="Cadastro gratuito pelo administrador">
                              <Gift className="h-2.5 w-2.5 mr-0.5" />Admin
                            </Badge>
                          )}
                          {(() => {
                            const meta = providerMeta(w.providerType);
                            if (meta.id === "oficina") return null;
                            return (
                              <Badge className={`${meta.adminBadgeClass} border-0 text-[10px] px-1.5 py-0`}>
                                {meta.emoji} {meta.short}
                              </Badge>
                            );
                          })()}
                        </div>
                        <div className="text-xs text-muted-foreground">{w.city}, {w.state}</div>
                        <a href={`/oficina/${w.slug}`} target="_blank" className="text-xs text-primary hover:underline flex items-center gap-1 mt-0.5">
                          Ver perfil <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </td>
                      <td className="px-4 py-3">
                        {w.owner ? (
                          <div>
                            <div className="text-xs font-medium">{w.owner.name}</div>
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Mail className="h-3 w-3" /> {w.owner.email}
                              {w.owner.emailVerified
                                ? <CheckCircle className="h-3 w-3 text-green-500" />
                                : <AlertCircle className="h-3 w-3 text-amber-500" />}
                            </div>
                            {w.whatsapp && (
                              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Phone className="h-3 w-3" /> {w.whatsapp}
                              </div>
                            )}
                          </div>
                        ) : <span className="text-xs text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <Select value={w.plan} onValueChange={v => changePlan(w.id, v)}>
                          <SelectTrigger className="h-7 w-32 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="free">Free</SelectItem>
                            <SelectItem value="premium">Premium</SelectItem>
                            <SelectItem value="sponsored">Patrocinado</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-3">
                        {w.verified
                          ? <Badge className="bg-green-100 text-green-700 border-0 text-xs"><CheckCircle className="h-3 w-3 mr-1" />Verificada</Badge>
                          : <Badge className="bg-amber-100 text-amber-700 border-0 text-xs"><AlertCircle className="h-3 w-3 mr-1" />Pendente</Badge>}
                      </td>
                      <td className="px-4 py-3">
                        <PaymentStatusBadge w={w} />
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-medium">⭐ {w.avgRating.toFixed(1)}</span>
                        <span className="text-muted-foreground ml-1">({w.reviewCount})</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 flex-wrap">
                          {!w.adminApproved && (w.subscriptionStatus === "active" || w.isAdminCreated) && (
                            <Button size="sm" className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                              onClick={() => approveAd.mutate(w.id)} disabled={approveAd.isPending}
                              title="Liberar anúncio publicamente">
                              <Check className="h-3 w-3 mr-1" />Aprovar anúncio
                            </Button>
                          )}
                          {w.adminApproved && (
                            <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] px-1.5 py-0" title={w.adminApprovedAt ? `Aprovado em ${new Date(w.adminApprovedAt).toLocaleString("pt-BR")}` : ""}>
                              <CheckCircle className="h-2.5 w-2.5 mr-0.5" /> Aprovado
                            </Badge>
                          )}
                          {!w.adminApproved && w.adminRejectionReason && (
                            <Badge className="bg-red-100 text-red-700 border-0 text-[10px] px-1.5 py-0" title={w.adminRejectionReason}>
                              <XCircle className="h-2.5 w-2.5 mr-0.5" /> Rejeitado
                            </Badge>
                          )}
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-blue-600 hover:bg-blue-50" title="Editar"
                            onClick={() => setEditWorkshop(w)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" className={`h-7 w-7 p-0 ${w.subscriptionStatus === "active" ? "text-green-600 hover:bg-green-50" : "text-gray-500 hover:bg-gray-50"}`}
                            title={w.subscriptionStatus === "active" ? "Desativar" : "Ativar"}
                            onClick={() => toggleActive.mutate(w.id)}>
                            {w.subscriptionStatus === "active" ? <Power className="h-3.5 w-3.5" /> : <PowerOff className="h-3.5 w-3.5" />}
                          </Button>
                          {!w.verified && (
                            <Button size="sm" className="h-7 px-2 text-xs bg-green-500 hover:bg-green-600 text-white"
                              onClick={() => approve(w.id)} disabled={patch.isPending}
                              title="Marcar como verificada">
                              <Check className="h-3 w-3 mr-1" />Verificar
                            </Button>
                          )}
                          {w.adminApproved && (
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-500 hover:bg-red-50" title="Rejeitar anúncio"
                              onClick={() => { setRejecting(w); setRejectReason(""); }}>
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10">
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Excluir oficina?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Esta ação vai excluir permanentemente <strong>{w.name}</strong> e todos os seus dados (leads, avaliações). Esta ação não pode ser desfeita.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction className="bg-destructive hover:bg-destructive/90"
                                  onClick={() => del.mutate(w.id)}>Excluir</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </td>
                    </tr>
                  ))
              }
            </tbody>
          </table>
        </div>
        {query.data && (
          <div className="px-4 pb-3">
            <Pagination page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />
          </div>
        )}
      </Card>

      {/* Create workshop dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-purple-500" />
              Cadastrar oficina (admin)
            </DialogTitle>
            <DialogDescription>
              Nenhum campo é obrigatório. Salve como rascunho e complete depois.
            </DialogDescription>
          </DialogHeader>
          <WorkshopForm
            onSubmit={(d) => create.mutate(d)}
            onCancel={() => setShowCreate(false)}
            isPending={create.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Edit workshop dialog */}
      <Dialog open={!!editWorkshop} onOpenChange={(o) => !o && setEditWorkshop(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-blue-500" />
              Editar oficina
            </DialogTitle>
          </DialogHeader>
          {editWorkshop && (
            <WorkshopForm
              workshop={editWorkshop}
              onSubmit={(d) => {
                patch.mutate({ id: editWorkshop.id, data: d }, { onSuccess: () => setEditWorkshop(null) });
              }}
              onCancel={() => setEditWorkshop(null)}
              isPending={patch.isPending}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Reject ad dialog */}
      <Dialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><XCircle className="h-5 w-5 text-red-500" />Rejeitar anúncio</DialogTitle>
            <DialogDescription>{rejecting?.name} — informe o motivo, o dono será avisado.</DialogDescription>
          </DialogHeader>
          <Input placeholder="Motivo da rejeição" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>Cancelar</Button>
            <Button className="bg-red-600 hover:bg-red-700 text-white" disabled={rejectAd.isPending}
              onClick={() => rejecting && rejectAd.mutate({ id: rejecting.id, reason: rejectReason })}>
              Rejeitar anúncio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function WorkshopForm({ workshop, onSubmit, onCancel, isPending }: {
  workshop?: AdminWorkshop;
  onSubmit: (d: Record<string, unknown>) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  if (workshop) {
    return (
      <Tabs defaultValue="dados" className="w-full">
        <TabsList className="w-full mb-4">
          <TabsTrigger value="dados" className="flex-1">Dados da oficina</TabsTrigger>
          <TabsTrigger value="imagens" className="flex-1">
            <ImageIcon className="h-4 w-4 mr-1" />
            Imagens
          </TabsTrigger>
        </TabsList>
        <TabsContent value="dados">
          <WorkshopFields workshop={workshop} onSubmit={onSubmit} onCancel={onCancel} isPending={isPending} />
        </TabsContent>
        <TabsContent value="imagens">
          <WorkshopImageManager workshopId={workshop.id} />
          <div className="flex gap-2 mt-4 pt-3 border-t">
            <Button variant="outline" className="flex-1" onClick={onCancel}>Fechar</Button>
          </div>
        </TabsContent>
      </Tabs>
    );
  }
  return <WorkshopFields onSubmit={onSubmit} onCancel={onCancel} isPending={isPending} />;
}

function WorkshopFields({ workshop, onSubmit, onCancel, isPending }: {
  workshop?: AdminWorkshop;
  onSubmit: (d: Record<string, unknown>) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const isEdit = !!workshop;
  const [form, setForm] = useState(() => {
    if (workshop) {
      return {
        name: workshop.name ?? "", city: workshop.city ?? "", state: workshop.state ?? "",
        address: workshop.address ?? "", neighborhood: workshop.neighborhood ?? "",
        zipCode: workshop.zipCode ?? "", lat: workshop.lat?.toString() ?? "", lng: workshop.lng?.toString() ?? "",
        phone: workshop.phone ?? "", whatsapp: workshop.whatsapp ?? "",
        email: workshop.owner?.email ?? "", ownerName: workshop.owner?.name ?? "",
        description: workshop.description ?? "", instagram: workshop.instagram ?? "",
        website: workshop.website ?? "", logoUrl: workshop.logoUrl ?? "", bannerUrl: workshop.bannerUrl ?? "",
        verified: workshop.verified,
        plan: workshop.plan ?? "free",
        subscriptionStatus: workshop.subscriptionStatus ?? "inactive",
        serviceTypes: workshop.serviceTypes ?? [],
        brands: workshop.brands ?? [], openingHours: workshop.openingHours ?? "",
      };
    }
    return {
      name: "", city: "", state: "", address: "", neighborhood: "", zipCode: "",
      lat: "", lng: "", phone: "", whatsapp: "", email: "", ownerName: "",
      description: "", instagram: "", website: "", logoUrl: "", bannerUrl: "",
      verified: false, plan: "free", subscriptionStatus: "inactive",
      serviceTypes: [] as string[], brands: [] as string[], openingHours: "",
    };
  });
  const [imageUrls, setImageUrls] = useState("");
  const update = (k: string, v: unknown) => setForm(p => ({ ...p, [k]: v }));
  const toggleService = (slug: string) => {
    const arr = form.serviceTypes.includes(slug)
      ? form.serviceTypes.filter((s: string) => s !== slug)
      : [...form.serviceTypes, slug];
    update("serviceTypes", arr);
  };
  const toggleBrand = (brand: string) => {
    const arr = form.brands.includes(brand)
      ? form.brands.filter((b: string) => b !== brand)
      : [...form.brands, brand];
    update("brands", arr);
  };

  const BRANDS = [
    "BYD","Tesla","Nissan","Volvo","BMW","Chevrolet","Renault","Toyota",
    "Fiat","Ford","Volkswagen","Hyundai","Kia","Peugeot","Citroen","Honda",
    "Jeep","Jaguar","Land-Rover","Mercedes","Audi","Porsche","Lexus","Outros",
  ];

  return (
    <div className="space-y-4 py-2">
      <div className="grid grid-cols-2 gap-3">
        <Input placeholder="Nome da oficina" value={form.name} onChange={e => update("name", e.target.value)} />
        <Input placeholder="E-mail do proprietário" value={form.email} onChange={e => update("email", e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input placeholder="Nome do proprietário" value={form.ownerName} onChange={e => update("ownerName", e.target.value)} />
        <Input placeholder="WhatsApp" value={form.whatsapp} onChange={e => update("whatsapp", e.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Input placeholder="Cidade" value={form.city} onChange={e => update("city", e.target.value)} />
        <Input placeholder="Estado" value={form.state} onChange={e => update("state", e.target.value)} />
        <Input placeholder="Bairro" value={form.neighborhood} onChange={e => update("neighborhood", e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input placeholder="Endereço" value={form.address} onChange={e => update("address", e.target.value)} />
        <Input placeholder="CEP" value={form.zipCode} onChange={e => update("zipCode", e.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Input placeholder="Telefone" value={form.phone} onChange={e => update("phone", e.target.value)} />
        <Input placeholder="Instagram" value={form.instagram} onChange={e => update("instagram", e.target.value)} />
        <Input placeholder="Website" value={form.website} onChange={e => update("website", e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <ImageUpload
          label="📷 Foto de Perfil (Logo)"
          currentUrl={form.logoUrl || null}
          hint="Imagem quadrada exibida como perfil da oficina nos resultados de busca."
          accept="image/png,image/jpeg,image/webp"
          onUploaded={(path) => update("logoUrl", path)}
        />
        <ImageUpload
          label="🖼️ Foto de Capa (Banner)"
          currentUrl={form.bannerUrl || null}
          hint="Imagem horizontal exibida no topo da página da oficina."
          accept="image/png,image/jpeg,image/webp"
          onUploaded={(path) => update("bannerUrl", path)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input placeholder="Latitude (ex: -23.5505)" value={form.lat} onChange={e => update("lat", e.target.value)} />
        <Input placeholder="Longitude (ex: -46.6333)" value={form.lng} onChange={e => update("lng", e.target.value)} />
      </div>
      {/* Plan & subscription status — edit only */}
      {isEdit && (
        <div className="grid grid-cols-2 gap-3 p-3 border rounded-lg bg-muted/30">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground">Plano</p>
            <Select value={form.plan} onValueChange={v => update("plan", v)}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="free">Free (Gratuito)</SelectItem>
                <SelectItem value="premium">Premium</SelectItem>
                <SelectItem value="sponsored">Patrocinado</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground">Status da assinatura</p>
            <Select value={form.subscriptionStatus} onValueChange={v => update("subscriptionStatus", v)}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Ativa</SelectItem>
                <SelectItem value="inactive">Inativa</SelectItem>
                <SelectItem value="pending">Pendente</SelectItem>
                <SelectItem value="cancelled">Cancelada</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
      <textarea
        className="w-full min-h-[60px] rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        placeholder="Descrição"
        value={form.description}
        onChange={e => update("description", e.target.value)}
      />
      <textarea
        className="w-full min-h-[60px] rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        placeholder="Horários de funcionamento (JSON)"
        value={form.openingHours}
        onChange={e => update("openingHours", e.target.value)}
      />
      {/* Services */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground mb-2">Serviços</p>
        <div className="flex flex-wrap gap-2">
          {SERVICES.map(s => (
            <button key={s.slug} type="button"
              className={`text-xs px-2 py-1 rounded-md border transition-colors ${form.serviceTypes.includes(s.slug) ? "bg-green-50 border-green-300 text-green-700 font-medium" : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"}`}
              onClick={() => toggleService(s.slug)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
      {/* Brands */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground mb-2">Marcas</p>
        <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
          {BRANDS.map(b => (
            <button key={b} type="button"
              className={`text-xs px-2 py-1 rounded-md border transition-colors ${form.brands.includes(b) ? "bg-blue-50 border-blue-300 text-blue-700 font-medium" : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"}`}
              onClick={() => toggleBrand(b)}>
              {b}
            </button>
          ))}
        </div>
      </div>
      {/* Images field (only for create) */}
      {!isEdit && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground mb-2">Imagens da oficina</p>
          <textarea
            className="w-full min-h-[60px] rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            placeholder="Cole URLs de imagens (uma por linha). Serão salvas na galeria."
            value={imageUrls}
            onChange={e => setImageUrls(e.target.value)}
          />
          <p className="text-xs text-muted-foreground mt-1">Cole uma URL por linha para adicionar à galeria.</p>
        </div>
      )}
      {/* Verified switch */}
      <div className="flex items-center gap-3 py-2 border-t">
        <Switch id="verified" checked={form.verified} onCheckedChange={v => update("verified", v)} />
        <Label htmlFor="verified" className="text-sm font-medium">
          {form.verified ? "✅ Publicar verificada (ativa imediatamente)" : "📝 Salvar como rascunho (não publica)"}
        </Label>
      </div>
      <div className="flex gap-2 pt-2">
        <Button variant="outline" className="flex-1" onClick={onCancel}>Cancelar</Button>
        <Button className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
          disabled={isPending}
          onClick={() => {
            const payload: Record<string, unknown> = {
              ...form,
              lat: form.lat ? parseFloat(form.lat) : undefined,
              lng: form.lng ? parseFloat(form.lng) : undefined,
              serviceTypes: form.serviceTypes,
              brands: form.brands,
              imageUrls: imageUrls.trim()
                ? imageUrls.split("\n").map(u => u.trim()).filter(Boolean)
                : undefined,
            };
            // Remove empty strings
            for (const key of Object.keys(payload)) {
              if (payload[key] === "") payload[key] = undefined;
            }
            onSubmit(payload);
          }}>
          {isPending ? "Salvando..." : (isEdit ? "Salvar alterações" : "Salvar cadastro")}
        </Button>
      </div>
    </div>
  );
}

// ─── Workshop image manager (add/remove images in edit) ───────────────────────

function WorkshopImageManager({ workshopId }: { workshopId: number }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string[]>([]);

  const { data: images, isLoading } = useQuery<AdminWorkshopImage[]>({
    queryKey: ["/admin/workshops", workshopId, "images"],
    queryFn: () => apiFetch(`/admin/workshops/${workshopId}/images`),
    enabled: !!workshopId,
  });

  const delImg = useMutation({
    mutationFn: (imageId: number) => apiFetch(`/admin/workshops/${workshopId}/images/${imageId}`, {
      method: "DELETE",
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/admin/workshops", workshopId, "images"] });
      toast({ title: "Imagem removida" });
    },
    onError: (e: Error) => toast({ title: "Erro ao remover", description: e.message, variant: "destructive" }),
  });

  async function handleFileUpload(files: FileList) {
    if (!files.length) return;
    setUploading(true);
    setUploadProgress([]);
    const msgs: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      msgs.push(`Enviando ${file.name}...`);
      setUploadProgress([...msgs]);
      try {
        // 1. Requisitar URL de upload assinada
        const { uploadURL, objectPath } = await apiFetch<{ uploadURL: string; objectPath: string }>(
          "/storage/uploads/request-url",
          {
            method: "POST",
            body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
          }
        );

        // 2. Enviar o arquivo diretamente para o storage (PUT)
        const putRes = await fetch(uploadURL, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type },
        });
        if (!putRes.ok) throw new Error("Falha no envio do arquivo");

        // 3. Construir URL de acesso e salvar na galeria
        // objectPath vem como /objects/uuid → acesso via /api/storage/objects/uuid
        const entityId = objectPath.replace(/^\/objects\//, "");
        const imageUrl = `${BASE}/api/storage/objects/${entityId}`;
        await apiFetch(`/admin/workshops/${workshopId}/images`, {
          method: "POST",
          body: JSON.stringify({ url: imageUrl }),
        });

        msgs[i] = `✓ ${file.name}`;
        setUploadProgress([...msgs]);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Erro desconhecido";
        msgs[i] = `✗ ${file.name}: ${msg}`;
        setUploadProgress([...msgs]);
      }
    }

    await qc.invalidateQueries({ queryKey: ["/admin/workshops", workshopId, "images"] });
    setUploading(false);
    // Reset input so same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = "";
    toast({ title: `${files.length} imagem(s) processada(s)` });
  }

  return (
    <div className="space-y-4 py-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-muted-foreground" />
          <p className="text-sm font-semibold">Galeria de imagens</p>
          <Badge variant="secondary">{images?.length ?? 0}</Badge>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="gap-2"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploading ? "Enviando..." : "Enviar do computador"}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={e => { if (e.target.files?.length) handleFileUpload(e.target.files); }}
        />
      </div>

      {/* Upload progress */}
      {uploadProgress.length > 0 && (
        <div className="rounded-md bg-muted/50 border px-3 py-2 space-y-1">
          {uploadProgress.map((msg, i) => (
            <p key={i} className="text-xs text-muted-foreground">{msg}</p>
          ))}
        </div>
      )}

      {/* Image grid */}
      {isLoading ? (
        <div className="flex items-center gap-2 text-muted-foreground py-8 justify-center">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-sm">Carregando imagens...</span>
        </div>
      ) : images && images.length > 0 ? (
        <div className="grid grid-cols-3 gap-3">
          {images.map((img) => (
            <div key={img.id} className="relative group aspect-video rounded-md overflow-hidden border bg-muted">
              <img src={img.url} alt="" className="w-full h-full object-cover" loading="lazy" />
              {/* Hover overlay */}
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => delImg.mutate(img.id)}
                  disabled={delImg.isPending}
                  className="w-8 h-8 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed rounded-lg gap-3">
          <ImageIcon className="h-10 w-10 text-muted-foreground/40" />
          <div>
            <p className="text-sm font-medium text-muted-foreground">Nenhuma imagem cadastrada</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Clique em "Enviar do computador" para adicionar fotos da oficina</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Users tab ────────────────────────────────────────────────────────────────

const ROLE_BADGES: Record<string, { label: string; cls: string }> = {
  admin: { label: "Admin", cls: "bg-red-100 text-red-700 border-red-200" },
  financeiro: { label: "Financeiro", cls: "bg-green-100 text-green-700 border-green-200" },
  operacional: { label: "Operacional", cls: "bg-blue-100 text-blue-700 border-blue-200" },
  suporte: { label: "Suporte", cls: "bg-purple-100 text-purple-700 border-purple-200" },
  marketplace: { label: "Marketplace", cls: "bg-amber-100 text-amber-700 border-amber-200" },
  owner: { label: "Owner", cls: "bg-gray-100 text-gray-700 border-gray-200" },
};

function RoleBadge({ role }: { role: string }) {
  const cfg = ROLE_BADGES[role] ?? ROLE_BADGES.owner;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cfg.cls}`}>{cfg.label}</span>;
}

function UsersTab() {
  const { toast } = useToast();
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", email: "", password: "", confirm: "", role: "owner" });
  const LIMIT = 20;

  const query = useQuery<{ users: AdminUser[]; total: number }>({
    queryKey: ["/admin/users", search, page],
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(LIMIT), offset: String((page - 1) * LIMIT) });
      if (search) params.set("search", search);
      return apiFetch(`/admin/users?${params}`);
    },
  });

  const patch = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Record<string, unknown> }) =>
      apiFetch(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/admin/users"] }); toast({ title: "Usuário atualizado" }); },
  });

  const del = useMutation({
    mutationFn: (id: number) => apiFetch(`/admin/users/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/admin/users"] }); qc.invalidateQueries({ queryKey: ["/admin/stats"] }); toast({ title: "Usuário excluído" }); },
    onError: (err: Error) => toast({ variant: "destructive", title: "Erro", description: err.message }),
  });

  const create = useMutation({
    mutationFn: (body: { name: string; email: string; password: string; role: string }) =>
      apiFetch("/admin/users", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/admin/users"] });
      qc.invalidateQueries({ queryKey: ["/admin/stats"] });
      toast({ title: "Usuário criado" });
      setShowCreate(false);
      setCreateForm({ name: "", email: "", password: "", confirm: "", role: "owner" });
    },
    onError: (err: Error) => toast({ variant: "destructive", title: "Erro", description: err.message }),
  });

  const users = query.data?.users ?? [];

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por nome ou e-mail..." className="pl-9 h-9" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Button variant="outline" size="sm" className="h-9" onClick={() => query.refetch()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
        {me?.role === "admin" && (
          <Button size="sm" className="h-9 bg-purple-600 hover:bg-purple-700 text-white" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-1" />Novo
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                {["Usuário", "E-mail", "Oficina", "Perfil", "Role", "Status", "Cadastro", "Ações"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {query.isLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td></tr>
                ))
                : users.length === 0
                  ? <tr><td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">Nenhum usuário encontrado</td></tr>
                  : users.map(u => (
                    <tr key={u.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium text-sm">{u.name} {u.id === me?.id && <span className="text-xs text-primary">(você)</span>}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{u.email}</td>
                      <td className="px-4 py-3 text-xs">
                        {u.workshopName
                          ? <a href={`/oficina/${u.workshopSlug}`} target="_blank" className="text-primary hover:underline">{u.workshopName}</a>
                          : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <Select value={u.role} onValueChange={v => patch.mutate({ id: u.id, data: { role: v } })}>
                          <SelectTrigger className="h-7 w-28 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="owner">Owner</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="financeiro">Financeiro</SelectItem>
                            <SelectItem value="operacional">Operacional</SelectItem>
                            <SelectItem value="suporte">Suporte</SelectItem>
                            <SelectItem value="marketplace">Marketplace</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
                      <td className="px-4 py-3">
                        {u.emailVerified
                          ? <Badge className="bg-green-100 text-green-700 border-0 text-xs">✓ Verificado</Badge>
                          : <button className="text-xs text-amber-600 hover:underline" onClick={() => patch.mutate({ id: u.id, data: { emailVerified: true } })}>
                              Verificar manualmente
                            </button>}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(u.createdAt).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="px-4 py-3">
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                              disabled={u.id === me?.id}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Excluir usuário?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Isso vai excluir <strong>{u.name}</strong> ({u.email}) permanentemente. A oficina vinculada não será excluída.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => del.mutate(u.id)}>Excluir</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        {query.data && (
          <div className="px-4 pb-3">
            <Pagination page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />
          </div>
        )}
      </Card>

      {/* Create user dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-purple-500" />Novo usuário
            </DialogTitle>
            <DialogDescription>Crie um usuário com senha e role definidos.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Nome</Label>
                <Input placeholder="Nome completo" value={createForm.name} onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))} className="h-9 mt-1" />
              </div>
              <div>
                <Label className="text-xs">Role</Label>
                <Select value={createForm.role} onValueChange={v => setCreateForm(f => ({ ...f, role: v }))}>
                  <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="owner">Owner</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="financeiro">Financeiro</SelectItem>
                    <SelectItem value="operacional">Operacional</SelectItem>
                    <SelectItem value="suporte">Suporte</SelectItem>
                    <SelectItem value="marketplace">Marketplace</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">E-mail</Label>
              <Input type="email" placeholder="usuario@email.com" value={createForm.email} onChange={e => setCreateForm(f => ({ ...f, email: e.target.value }))} className="h-9 mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Senha</Label>
                <Input type="password" placeholder="Mín. 8 caracteres" value={createForm.password} onChange={e => setCreateForm(f => ({ ...f, password: e.target.value }))} className="h-9 mt-1" />
              </div>
              <div>
                <Label className="text-xs">Confirmar senha</Label>
                <Input type="password" placeholder="Repita a senha" value={createForm.confirm} onChange={e => setCreateForm(f => ({ ...f, confirm: e.target.value }))} className="h-9 mt-1" />
              </div>
            </div>
            {createForm.password && createForm.password !== createForm.confirm && (
              <p className="text-xs text-red-500">As senhas não coincidem.</p>
            )}
            {createForm.password && createForm.password.length < 8 && (
              <p className="text-xs text-amber-500">Senha deve ter ao menos 8 caracteres.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
            <Button
              className="bg-purple-600 hover:bg-purple-700 text-white"
              disabled={create.isPending || !createForm.name || !createForm.email || !createForm.password || createForm.password !== createForm.confirm || createForm.password.length < 8}
              onClick={() => create.mutate({ name: createForm.name, email: createForm.email, password: createForm.password, role: createForm.role })}
            >
              {create.isPending ? "Criando..." : "Criar usuário"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Reviews tab ──────────────────────────────────────────────────────────────

function ReviewsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const LIMIT = 30;

  const [pendingOnly, setPendingOnly] = useState(false);

  const query = useQuery<{ reviews: AdminReview[]; total: number }>({
    queryKey: ["/admin/reviews", page, pendingOnly],
    queryFn: () => apiFetch(`/admin/reviews?limit=${LIMIT}&offset=${(page - 1) * LIMIT}${pendingOnly ? "&pendingOnly=true" : ""}`),
  });

  const del = useMutation({
    mutationFn: (id: number) => apiFetch(`/admin/reviews/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/admin/reviews"] }); toast({ title: "Avaliação excluída" }); },
  });

  const approve = useMutation({
    mutationFn: (id: number) => apiFetch(`/admin/reviews/${id}/approve`, { method: "PATCH" }),
    onSuccess: (result: any) => { qc.invalidateQueries({ queryKey: ["/admin/reviews"] }); qc.invalidateQueries({ predicate: q => /workshop|reviews|market/i.test(JSON.stringify(q.queryKey)) }); toast({ title: "Avaliação aprovada e publicada!", description: result?.emailStatus === "sent" ? "Confirmação enviada ao autor por e-mail." : result?.emailStatus === "no_author_email" ? "Esta avaliação antiga não possui e-mail do autor." : "O autor não recebe e-mails desta conta." }); },
    onError: (error: Error) => { qc.invalidateQueries({ queryKey: ["/admin/reviews"] }); toast({ title: "Atenção", description: error.message, variant: "destructive" }); },
  });

  const reviews = query.data?.reviews ?? [];
  const pendingCount = reviews.filter(r => r.pending).length;

  const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button
          variant={pendingOnly ? "default" : "outline"}
          size="sm"
          onClick={() => { setPendingOnly(v => !v); setPage(1); }}
          className="gap-2"
        >
          <span>Aguardando aprovação</span>
          {pendingOnly && pendingCount > 0 && (
            <span className="bg-white text-primary rounded-full text-xs font-bold px-1.5">{pendingCount}</span>
          )}
        </Button>
        <span className="text-sm text-muted-foreground">
          {pendingOnly ? "Mostrando somente avaliações pendentes" : "Todas as avaliações"}
        </span>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                {["Autor", "Oficina", "Nota", "Comentário", "Status", "Data", ""].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {query.isLoading
                ? Array.from({ length: 6 }).map((_, i) => <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td></tr>)
                : reviews.length === 0
                  ? <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Nenhuma avaliação</td></tr>
                  : reviews.map(r => (
                    <tr key={r.id} className={`hover:bg-muted/30 ${r.pending ? "bg-amber-50/50" : ""}`}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-sm">{r.authorName}</div>
                        {r.authorEmail && <div className="text-xs text-muted-foreground">{r.authorEmail}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {r.workshopSlug
                          ? <a href={`/oficina/${r.workshopSlug}`} target="_blank" className="text-primary hover:underline text-xs">{r.workshopName}</a>
                          : <span className="text-xs text-muted-foreground">{r.workshopName}</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-amber-500 text-sm">{stars(r.rating)}</span>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="text-xs text-muted-foreground truncate">{r.comment ?? "—"}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {r.pending
                          ? <span className="inline-flex items-center gap-1 text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">Pendente</span>
                          : <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">Publicada</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {(
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-green-600 hover:bg-green-50 text-xs"
                              onClick={() => approve.mutate(r.id)}
                              disabled={approve.isPending}
                            >
                              {r.pending ? "Aprovar" : "Reenviar aviso"}
                            </Button>
                          )}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10">
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Excluir avaliação?</AlertDialogTitle>
                              <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => del.mutate(r.id)}>Excluir</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                        </div>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        {query.data && <div className="px-4 pb-3"><Pagination page={page} total={query.data.total} limit={LIMIT} onPage={setPage} /></div>}
      </Card>
    </div>
  );
}

// ─── Garagem tab ──────────────────────────────────────────────────────────────

interface GarageUser {
  id: number; name: string; email: string; verified: boolean; createdAt: string | null;
  vehicles: Array<{ id: number; plate: string | null; nickname: string | null; brand: string | null; model: string | null; year: number | null; color: string | null; isDefault: boolean }>;
}

function GarageUsersTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editUser, setEditUser] = useState<GarageUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [saving, setSaving] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-garage-users", search, page],
    queryFn: () => apiFetch<{ users: GarageUser[]; total: number }>(`/admin/garage/users?search=${encodeURIComponent(search)}&page=${page}&limit=20`),
    placeholderData: (prev) => prev,
  });

  async function handleSaveUser() {
    if (!editUser) return;
    setSaving(true);
    try {
      await apiFetch(`/admin/garage/users/${editUser.id}`, { method: "PATCH", body: JSON.stringify({ name: editName, email: editEmail }) });
      toast({ title: "Usuário atualizado" });
      setEditUser(null);
      qc.invalidateQueries({ queryKey: ["admin-garage-users"] });
    } catch (err) {
      toast({ title: "Erro", description: (err as Error).message, variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function handleDeleteVehicle(vehicleId: number, userName: string) {
    if (!confirm(`Remover veículo de ${userName}?`)) return;
    try {
      await apiFetch(`/admin/garage/vehicles/${vehicleId}`, { method: "DELETE" });
      toast({ title: "Veículo removido" });
      qc.invalidateQueries({ queryKey: ["admin-garage-users"] });
    } catch (err) {
      toast({ title: "Erro", description: (err as Error).message, variant: "destructive" });
    }
  }

  const users = data?.users ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Car className="h-5 w-5 text-blue-500" />
          <h2 className="text-lg font-semibold">Usuários da Garagem</h2>
          {total > 0 && <Badge variant="secondary">{total} usuários</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar usuário, e-mail ou placa..." className="pl-9 h-9 w-64"
              value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-muted-foreground">Carregando...</div>
      ) : users.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">Nenhum usuário encontrado</div>
      ) : (
        <div className="space-y-3">
          {users.map((u) => (
            <Card key={u.id} className="overflow-hidden">
              <CardContent className="p-0">
                {/* User header */}
                <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shrink-0">
                      <span className="text-blue-600 dark:text-blue-400 font-bold text-sm">{u.name.charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{u.name}</p>
                      <p className="text-muted-foreground text-xs truncate">{u.email}</p>
                    </div>
                    {u.verified
                      ? <Badge variant="secondary" className="shrink-0 text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200">✓ Verificado</Badge>
                      : <Badge variant="secondary" className="shrink-0 text-amber-600 bg-amber-50 dark:bg-amber-900/20 border-amber-200">Pendente</Badge>
                    }
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-muted-foreground text-xs hidden sm:block">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString("pt-BR") : "—"}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => { setEditUser(u); setEditName(u.name); setEditEmail(u.email); }}>
                      <Pencil className="h-3.5 w-3.5 mr-1" />Editar
                    </Button>
                  </div>
                </div>

                {/* Vehicles */}
                {u.vehicles.length === 0 ? (
                  <div className="px-4 py-3 text-muted-foreground text-sm italic">Nenhum veículo cadastrado</div>
                ) : (
                  <div className="divide-y">
                    {u.vehicles.map((v) => (
                      <div key={v.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/20">
                        <div className="flex items-center gap-3 min-w-0">
                          <Car className="w-4 h-4 text-muted-foreground shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">
                              {v.brand} {v.model}
                              {v.year && <span className="text-muted-foreground font-normal ml-1">· {v.year}</span>}
                              {v.nickname && <span className="text-blue-500 ml-1 text-xs">"{v.nickname}"</span>}
                              {v.isDefault && <span className="ml-1.5 text-[10px] font-bold uppercase text-amber-600 bg-amber-50 dark:bg-amber-900/20 rounded px-1.5 py-0.5">Principal</span>}
                            </p>
                            <div className="flex items-center gap-2">
                              {v.plate && <span className="text-xs font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{v.plate}</span>}
                              {v.color && <span className="text-xs text-muted-foreground">{v.color}</span>}
                            </div>
                          </div>
                        </div>
                        <Button size="sm" variant="ghost" className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 shrink-0"
                          onClick={() => handleDeleteVehicle(v.id, u.name)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-sm text-muted-foreground">{total} usuários · página {page}/{totalPages}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}

      {/* Edit user dialog */}
      <Dialog open={!!editUser} onOpenChange={(open) => !open && setEditUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar usuário</DialogTitle>
            <DialogDescription>Altere os dados do usuário da Garagem.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Nome</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>E-mail</Label>
              <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="mt-1" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>Cancelar</Button>
            <Button onClick={handleSaveUser} disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Salvando...</> : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Charging Stations tab ───────────────────────────────────────────────────────

interface ChargingStationItem {
  id: number;
  name: string;
  description: string | null;
  lat: number;
  lng: number;
  address: string;
  city: string;
  state: string;
  powerKw: number;
  connectorType: string;
  priceType: string;
  pricePerKwh: number | null;
  pricePerHour: number | null;
  status: string;
  hours: string | null;
  isVerified: boolean;
  isPublic: boolean;
  submittedBy: string | null;
  submittedByType: string;
  workshopId: number | null;
  phone: string | null;
  whatsapp: string | null;
  createdAt: string;
  updatedAt: string;
}

function ChargingStationsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [verified, setVerified] = useState("all");
  const [city, setCity] = useState("");
  const [page, setPage] = useState(1);
  const LIMIT = 25;

  const query = useQuery<{ items: ChargingStationItem[]; total: number; cities: string[] }>({
    queryKey: ["/admin/charging-stations", search, status, verified, city, page],
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(LIMIT), offset: String((page - 1) * LIMIT) });
      if (search) params.set("search", search);
      if (status !== "all") params.set("status", status);
      if (verified !== "all") params.set("verified", verified);
      if (city) params.set("city", city);
      return apiFetch(`/admin/charging-stations?${params}`);
    },
    refetchInterval: 30000,
  });

  const statsQuery = useQuery<{ total: number; verified: number; pending: number; public: number; byConnector: { connector: string; count: number }[]; byCity: { city: string; count: number }[] }>({
    queryKey: ["/admin/charging-stations/stats"],
    queryFn: () => apiFetch("/admin/charging-stations/stats"),
    refetchInterval: 60000,
  });

  const verify = useMutation({
    mutationFn: (id: number) => apiFetch(`/admin/charging-stations/${id}/verify`, { method: "PATCH" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/admin/charging-stations"] });
      qc.invalidateQueries({ queryKey: ["/admin/charging-stations/stats"] });
      qc.invalidateQueries({ queryKey: ["/admin/stats"] });
      toast({ title: "Eletroposto verificado" });
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status, isPublic }: { id: number; status?: string; isPublic?: boolean }) =>
      apiFetch(`/admin/charging-stations/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, isPublic }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/admin/charging-stations"] });
      qc.invalidateQueries({ queryKey: ["/admin/charging-stations/stats"] });
    },
  });

  const del = useMutation({
    mutationFn: (id: number) => apiFetch(`/admin/charging-stations/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/admin/charging-stations"] });
      qc.invalidateQueries({ queryKey: ["/admin/charging-stations/stats"] });
      qc.invalidateQueries({ queryKey: ["/admin/stats"] });
      toast({ title: "Eletroposto removido" });
    },
  });

  const items = query.data?.items ?? [];
  const stats = statsQuery.data;
  const cities = query.data?.cities ?? [];

  const connLabels: Record<string, string> = {
    tipo2: "Tipo 2", ccs: "CCS", chademo: "CHAdeMO", tesla: "Tesla", schuko: "Schuko", j1772: "J1772",
  };
  const statusLabels: Record<string, string> = {
    available: "Disponível", occupied: "Ocupado", maintenance: "Manutenção", offline: "Offline",
  };

  return (
    <div className="space-y-4">
      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <StatCard label="Total" value={stats.total} icon={BatteryCharging} />
          <StatCard label="Verificados" value={stats.verified} icon={CheckCircle} color="text-green-500" />
          <StatCard label="Pendentes" value={stats.pending} icon={Clock} color="text-amber-500" />
          <StatCard label="Públicos" value={stats.public} icon={Eye} color="text-blue-500" />
          <StatCard label="Por cidades" value={stats.byCity.length} sub="cidades diferentes" icon={MapPin} />
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-end">
        <div className="relative flex-1 min-w-56">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar nome ou endereço..." className="pl-9 h-9" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Select value={status} onValueChange={v => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            <SelectItem value="available">Disponível</SelectItem>
            <SelectItem value="occupied">Ocupado</SelectItem>
            <SelectItem value="maintenance">Manutenção</SelectItem>
            <SelectItem value="offline">Offline</SelectItem>
          </SelectContent>
        </Select>
        <Select value={verified} onValueChange={v => { setVerified(v); setPage(1); }}>
          <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="true">Verificados</SelectItem>
            <SelectItem value="false">Pendentes</SelectItem>
          </SelectContent>
        </Select>
        <Select value={city || "__all__"} onValueChange={v => { setCity(v === "__all__" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todas cidades</SelectItem>
            {cities.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" className="h-9" onClick={() => query.refetch()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                {["Nome", "Cidade", "Conector", "Potência", "Preço", "Status", "Verificado", "Ações"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {query.isLoading
                ? Array.from({ length: 6 }).map((_, i) => <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td></tr>)
                : items.length === 0
                  ? <tr><td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">Nenhum eletroposto encontrado</td></tr>
                  : items.map(cs => (
                    <tr key={cs.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="font-medium text-sm">{cs.name}</div>
                        <div className="text-xs text-muted-foreground">{cs.address}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">{cs.city}, {cs.state}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs bg-muted px-2 py-0.5 rounded">{connLabels[cs.connectorType] ?? cs.connectorType}</span>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">{cs.powerKw} kW</td>
                      <td className="px-4 py-3">
                        {cs.priceType === "free" ? (
                          <span className="text-xs text-green-600 font-semibold">Gratuito</span>
                        ) : cs.priceType === "per_kwh" ? (
                          <span className="text-xs">R$ {cs.pricePerKwh}/kWh</span>
                        ) : cs.priceType === "per_hour" ? (
                          <span className="text-xs">R$ {cs.pricePerHour}/h</span>
                        ) : (
                          <span className="text-xs">Pago</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex text-xs px-2 py-0.5 rounded-full font-medium ${
                          cs.status === "available" ? "bg-green-100 text-green-700" :
                          cs.status === "occupied" ? "bg-amber-100 text-amber-700" :
                          cs.status === "maintenance" ? "bg-orange-100 text-orange-700" :
                          "bg-red-100 text-red-700"
                        }`}>{statusLabels[cs.status] ?? cs.status}</span>
                      </td>
                      <td className="px-4 py-3">
                        {cs.isVerified ? (
                          <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
                            <Check className="h-3 w-3" />Verificado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">
                            <Clock className="h-3 w-3" />Pendente
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-primary hover:bg-primary/10"
                            onClick={() => verify.mutate(cs.id)} title={cs.isVerified ? "Remover verificação" : "Verificar"}>
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Select value={cs.status} onValueChange={v => statusMut.mutate({ id: cs.id, status: v })}>
                            <SelectTrigger className="h-7 w-7 p-0 border-0 bg-transparent" title="Mudar status">
                              <Power className="h-3.5 w-3.5 text-muted-foreground" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="available">Disponível</SelectItem>
                              <SelectItem value="occupied">Ocupado</SelectItem>
                              <SelectItem value="maintenance">Manutenção</SelectItem>
                              <SelectItem value="offline">Offline</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                            onClick={() => del.mutate(cs.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        {query.data && (
          <div className="px-4 pb-3">
            <Pagination page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />
          </div>
        )}
      </Card>

      {/* By connector */}
      {stats && stats.byConnector.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Distribuição por conector</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.byConnector.map(b => ({ name: connLabels[b.connector] ?? b.connector, count: b.count }))}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Charging Station Reviews (moderation) tab ───────────────────────────

interface CsReview {
  id: number;
  stationId: number;
  stationName: string | null;
  sessionId: string;
  userId: number | null;
  rating: number;
  comment: string | null;
  hasDefect: boolean;
  defectType: string | null;
  status: string;
  createdAt: string;
}

const DEFECT_LABELS: Record<string, string> = {
  broken_connector: "Conector danificado",
  out_of_service: "Fora de serviço",
  wrong_info: "Informação incorreta",
  closed: "Local fechado",
  other: "Outro",
};

function ChargingStationReviewsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("pending");
  const [page, setPage] = useState(1);
  const LIMIT = 25;

  const query = useQuery<{ reviews: CsReview[]; total: number }>({
    queryKey: ["/admin/charging-station-reviews", statusFilter, page],
    queryFn: () => {
      const params = new URLSearchParams({
        status: statusFilter,
        limit: String(LIMIT),
        offset: String((page - 1) * LIMIT),
      });
      return apiFetch(`/admin/charging-station-reviews?${params}`);
    },
  });

  const moderateMutation = useMutation({
    mutationFn: ({ id, action }: { id: number; action: "approve" | "reject" }) =>
      apiFetch(`/admin/charging-station-reviews/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      }),
    onSuccess: (_data: any, variables) => {
      toast({
        title: variables.action === "approve" ? "Avaliação aprovada" : "Avaliação rejeitada",
        description: variables.action === "approve"
          ? _data?.emailStatus === "sent" ? "A nota está no mapa e a confirmação foi enviada ao autor." : _data?.emailStatus === "no_author_email" ? "A nota está no mapa; esta avaliação antiga não identifica o e-mail do autor." : "A nota está no mapa; o autor não recebe e-mails desta conta."
          : "Avaliação removida da fila.",
      });
      qc.invalidateQueries({ queryKey: ["/admin/charging-station-reviews"] });
    },
    onError: (error: Error) => { qc.invalidateQueries({ queryKey: ["/admin/charging-station-reviews"] }); toast({ title: "Atenção", description: error.message, variant: "destructive" }); },
  });

  const reviews = query.data?.reviews ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold">Avaliações de Eletropostos</h2>
          <p className="text-xs text-muted-foreground">Aprove ou rejeite antes de publicar</p>
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Pendentes</SelectItem>
            <SelectItem value="approved">Aprovadas</SelectItem>
            <SelectItem value="rejected">Rejeitadas</SelectItem>
            <SelectItem value="all">Todas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {query.isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : reviews.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          {statusFilter === "pending" ? "Nenhuma avaliação pendente 🎉" : "Nenhuma avaliação encontrada."}
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <Card key={r.id} className={`${r.status === "pending" ? "border-amber-200 bg-amber-50/30" : ""}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{r.stationName ?? `Posto #${r.stationId}`}</span>
                      <Badge variant="outline" className="text-[10px] h-4 px-1">
                        {r.status === "pending" ? "🕐 Pendente" : r.status === "approved" ? "✅ Aprovada" : "❌ Rejeitada"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      {[1,2,3,4,5].map((n) => (
                        <Star key={n} className={`w-3.5 h-3.5 ${n <= r.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/20"}`} />
                      ))}
                      <span className="text-xs font-semibold ml-1">{r.rating}/5</span>
                    </div>
                    {r.comment && (
                      <p className="text-sm text-muted-foreground italic">"{r.comment}"</p>
                    )}
                    {r.hasDefect && (
                      <div className="flex items-center gap-1 text-xs text-red-600">
                        <AlertCircle className="w-3 h-3" />
                        Defeito reportado: {r.defectType ? DEFECT_LABELS[r.defectType] ?? r.defectType : "não especificado"}
                      </div>
                    )}
                    <p className="text-[10px] text-muted-foreground">
                      Enviada em {new Date(r.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                      {r.userId ? ` · Usuário #${r.userId}` : " · Anônimo"}
                    </p>
                  </div>
                  {r.status !== "rejected" && (
                    <div className="flex gap-2 shrink-0">
                      <Button
                        size="sm"
                        className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                        disabled={moderateMutation.isPending}
                        onClick={() => moderateMutation.mutate({ id: r.id, action: "approve" })}
                      >
                        <Check className="w-3.5 h-3.5 mr-1" /> {r.status === "pending" ? "Aprovar" : "Reenviar aviso"}
                      </Button>
                      {r.status === "pending" && <Button
                        size="sm"
                        variant="outline"
                        className="h-8 border-red-300 text-red-600 hover:bg-red-50"
                        disabled={moderateMutation.isPending}
                        onClick={() => moderateMutation.mutate({ id: r.id, action: "reject" })}
                      >
                        <X className="w-3.5 h-3.5 mr-1" /> Rejeitar
                      </Button>}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <Pagination page={page} total={total} limit={LIMIT} onPage={setPage} />
      )}
    </div>
  );
}

// ─── Security tab ───────────────────────────────────────────────────────

function SecurityTab() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSuccess("");
    if (newPassword && newPassword !== confirmPassword) {
      setError("A nova senha e a confirmação não coincidem."); return;
    }
    if (newPassword && newPassword.length < 8) {
      setError("A nova senha deve ter ao menos 8 caracteres."); return;
    }
    setSaving(true);
    try {
      const body: Record<string, string> = { name, email };
      if (newPassword) { body.currentPassword = currentPassword; body.newPassword = newPassword; }
      const r = await fetch(`${BASE}/api/auth/profile`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json() as { error?: string; id?: number; name?: string; email?: string; role?: string; emailVerified?: boolean; workshopId?: number | null; workshop?: unknown };
      if (!r.ok) { setError(data.error ?? "Erro ao salvar"); return; }
      setSuccess("Alterações salvas com sucesso!");
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      if (data.id) setUser(data as Parameters<typeof setUser>[0]);
      toast({ title: "✓ Credenciais atualizadas" });
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            Segurança da Conta Admin
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="sec-name">Nome</Label>
              <Input id="sec-name" value={name} onChange={e => setName(e.target.value)} placeholder="Seu nome" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sec-email">E-mail de login</Label>
              <Input id="sec-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@exemplo.com" />
            </div>

            <div className="border-t pt-5 space-y-4">
              <p className="text-sm font-medium flex items-center gap-1.5 text-muted-foreground">
                <KeyRound className="h-3.5 w-3.5" /> Alterar senha
                <span className="text-xs font-normal">(deixe em branco para manter a atual)</span>
              </p>
              <div className="space-y-2">
                <Label htmlFor="sec-cur">Senha atual</Label>
                <Input id="sec-cur" type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="••••••••" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sec-new">Nova senha</Label>
                <Input id="sec-new" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Mín. 8 caracteres" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sec-confirm">Confirmar nova senha</Label>
                <Input id="sec-confirm" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Repita a nova senha" />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 text-destructive text-sm px-3 py-2">
                <AlertCircle className="h-4 w-4 shrink-0" />{error}
              </div>
            )}
            {success && (
              <div className="flex items-center gap-2 rounded-md bg-green-50 text-green-700 text-sm px-3 py-2">
                <CheckCircle className="h-4 w-4 shrink-0" />{success}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Salvando...</> : "Salvar alterações"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function LeadsTab() {
  const [page, setPage] = useState(1);
  const LIMIT = 30;

  const query = useQuery<{ leads: AdminLead[]; total: number }>({
    queryKey: ["/admin/leads", page],
    queryFn: () => apiFetch(`/admin/leads?limit=${LIMIT}&offset=${(page - 1) * LIMIT}`),
  });

  const STATUS_MAP: Record<string, { label: string; cls: string }> = {
    new: { label: "Novo", cls: "bg-primary/15 text-primary" },
    contacted: { label: "Contatado", cls: "bg-blue-100 text-blue-700" },
    closed: { label: "Fechado", cls: "bg-muted text-muted-foreground" },
  };

  const leads = query.data?.leads ?? [];

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                {["Cliente", "Contato", "Oficina", "Serviço", "Status", "Data"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {query.isLoading
                ? Array.from({ length: 6 }).map((_, i) => <tr key={i}><td colSpan={6} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td></tr>)
                : leads.length === 0
                  ? <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Nenhum lead</td></tr>
                  : leads.map(l => {
                    const s = STATUS_MAP[l.status] ?? STATUS_MAP.new;
                    return (
                      <tr key={l.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium text-sm">{l.name}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1"><Phone className="h-3 w-3" />{l.phone}</div>
                          {l.email && <div className="flex items-center gap-1"><Mail className="h-3 w-3" />{l.email}</div>}
                        </td>
                        <td className="px-4 py-3 text-xs">{l.workshopName ?? "—"}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{l.serviceType ?? "—"}</td>
                        <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.cls}`}>{s.label}</span></td>
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(l.createdAt).toLocaleDateString("pt-BR")}</td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
        {query.data && <div className="px-4 pb-3"><Pagination page={page} total={query.data.total} limit={LIMIT} onPage={setPage} /></div>}
      </Card>
    </div>
  );
}

// ─── New tabs: All Vehicles, Reports, Plans, AI ─────────────────────────────

interface AdminVehicle {
  id: number; userId: number; userName: string | null; userEmail: string | null;
  licensePlate: string | null; nickname: string | null; color: string | null;
  currentKm: number | null; purchaseYear: number | null; isDefault: boolean | null;
  versionName: string | null; versionYear: number | null; modelName: string | null;
  modelType: string | null; brandName: string | null; createdAt: string | null;
}

interface WpClassifiedVehicle {
  id: number;
  nome: string;
  slug: string;
  url: string;
  marca: string | null;
  modelo: string | null;
  ano: string | null;
  preco: number | null;
  quilometragem: number | null;
  cor: string | null;
  thumbnail: string | null;
  vendedor: { id: number; nome: string } | null;
  createdAt: string | null;
  viewCount: number;
}

function AllVehiclesTab() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const PER_PAGE = 20;

  const query = useQuery<{ vehicles: WpClassifiedVehicle[]; total: number }>({
    queryKey: ["/admin/classified-vehicles", search, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
      if (search) params.set("search", search);
      return apiFetch(`/admin/classified-vehicles?${params}`);
    },
  });

  const vehicles = query.data?.vehicles ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Car className="h-5 w-5 text-blue-500" />Classificados VoltiCar</h2>
        <div className="flex gap-2">
          <div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar marca, modelo, nome..." className="pl-9 h-9 w-64" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Button variant="outline" size="sm" onClick={() => query.refetch()}><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b"><tr>
              {["Foto", "Veículo", "Preço", "KM", "Cor", "Vendedor", "Visualizações", "Link"].map(h => (
                <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y">
              {query.isLoading ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td></tr>)
                : vehicles.length === 0 ? <tr><td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">Nenhum veículo encontrado</td></tr>
                : vehicles.map(v => (
                  <tr key={v.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      {v.thumbnail
                        ? <img src={v.thumbnail} alt={v.nome} className="h-10 w-14 object-cover rounded" />
                        : <div className="h-10 w-14 rounded bg-muted flex items-center justify-center"><Car className="h-4 w-4 text-muted-foreground" /></div>
                      }
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-sm max-w-[180px] truncate">{v.nome}</p>
                      <p className="text-xs text-muted-foreground">{v.marca} {v.modelo} {v.ano ? `· ${v.ano}` : ""}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                      {v.preco ? `R$ ${v.preco.toLocaleString("pt-BR")}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {v.quilometragem ? `${v.quilometragem.toLocaleString("pt-BR")} km` : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">{v.cor ?? "—"}</td>
                    <td className="px-4 py-3 text-xs">{v.vendedor?.nome ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${v.viewCount > 0 ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
                        <Eye className="h-3 w-3" />{v.viewCount}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <a href={v.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline">
                        <ExternalLink className="h-3 w-3" />Ver
                      </a>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {query.data && <div className="px-4 pb-3"><Pagination page={page} total={query.data.total} limit={PER_PAGE} onPage={setPage} /></div>}
      </Card>
    </div>
  );
}

interface AdminReport {
  id: number; plate: string; email: string; planType: string; status: string;
  consultarPlacaTipo: string; protocolo: string | null; createdAt: string; userName: string | null; userEmail: string | null;
  emailSentAt?: string | null; errorMessage?: string | null;
}

function ReportsTab() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const LIMIT = 30;
  const qc = useQueryClient();
  const { toast } = useToast();

  const query = useQuery<{ reports: AdminReport[]; total: number }>({
    queryKey: ["/admin/reports", search, status, page],
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(LIMIT), offset: String((page - 1) * LIMIT) });
      if (search) params.set("search", search);
      if (status !== "all") params.set("status", status);
      return apiFetch(`/admin/reports?${params}`);
    },
  });

  const patch = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => apiFetch(`/admin/reports/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/admin/reports"] }); toast({ title: "Status atualizado" }); },
  });

  const [resending, setResending] = useState<number | null>(null);
  async function resendEmail(r: AdminReport) {
    const override = window.prompt(
      `Reenviar relatório da placa ${r.plate} para o cliente.\n\nE-mail atual: ${r.email}\n\nDeixe em branco para reenviar para o mesmo e-mail, ou digite um novo e-mail abaixo:`,
      r.email,
    );
    if (override === null) return; // user cancelou
    const overrideEmail = override.trim().toLowerCase();
    const targetEmail = overrideEmail || r.email;
    setResending(r.id);
    try {
      const res = await apiFetch<{ ok: boolean; message?: string }>(`/admin/reports/${r.id}/resend`, {
        method: "POST",
        body: JSON.stringify(overrideEmail && overrideEmail !== r.email ? { email: overrideEmail } : {}),
      });
      if (res.ok) {
        toast({ title: "✓ Relatório enviado!", description: `Entregue para ${targetEmail}. Confirme com o cliente o recebimento na caixa de entrada (verifique também o spam).` });
        qc.invalidateQueries({ queryKey: ["/admin/reports"] });
      } else {
        toast({ title: "Falha no envio", description: res.message || "Tente novamente em instantes.", variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Erro ao reenviar", description: e?.message, variant: "destructive" });
    } finally {
      setResending(null);
    }
  }

  function exportCsv() {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    window.location.href = `/api/admin/reports/export?${params}`;
  }

  const STATUS_LABELS: Record<string, string> = {
    pending_payment: "Aguardando pagamento", paid: "Pago", processing: "Processando", ready: "Pronto", error: "Erro",
  };
  const STATUS_CLS: Record<string, string> = {
    pending_payment: "bg-amber-100 text-amber-700", paid: "bg-blue-100 text-blue-700", processing: "bg-purple-100 text-purple-700", ready: "bg-green-100 text-green-700", error: "bg-red-100 text-red-700",
  };

  const reports = query.data?.reports ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-semibold flex items-center gap-2"><FileText className="h-5 w-5 text-blue-500" />Consultas Veiculares</h2>
        <div className="flex gap-2">
          <div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar placa ou e-mail..." className="pl-9 h-9 w-56" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-9 px-3 rounded-md border border-input bg-background text-sm">
            <option value="all">Todos</option>
            <option value="pending_payment">Aguardando pagamento</option>
            <option value="paid">Pago</option>
            <option value="processing">Processando</option>
            <option value="ready">Pronto</option>
            <option value="error">Erro</option>
          </select>
          <Button variant="outline" size="sm" onClick={() => query.refetch()}><RefreshCw className="h-4 w-4" /></Button>
          <Button size="sm" className="h-9" onClick={exportCsv}><Download className="h-4 w-4 mr-2" />CSV</Button>
        </div>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b"><tr>
              {["Placa", "Plano", "Status", "Usuario", "Data", "Acoes"].map(h => (
                <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y">
              {query.isLoading ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={6} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td></tr>)
                : reports.length === 0 ? <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Nenhuma consulta encontrada</td></tr>
                : reports.map(r => (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 text-sm font-mono">{r.plate}</td>
                    <td className="px-4 py-3 text-xs"><span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">{r.planType}</span></td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_CLS[r.status] ?? "bg-gray-100 text-gray-700"}`}>{STATUS_LABELS[r.status] ?? r.status}</span></td>
                    <td className="px-4 py-3 text-xs">
                      {r.userName ?? r.email}<br/>
                      <span className="text-muted-foreground">{r.userEmail}</span>
                      {r.emailSentAt && (
                        <div className="mt-1 text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                          ✓ Entregue em {new Date(r.emailSentAt).toLocaleString("pt-BR")}
                        </div>
                      )}
                      {!r.emailSentAt && r.errorMessage && (
                        <div className="mt-1 text-[11px] text-red-600">⚠ {r.errorMessage}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(r.createdAt).toLocaleDateString("pt-BR")}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <select value={r.status} onChange={(e) => patch.mutate({ id: r.id, status: e.target.value })} className="h-8 px-2 rounded-md border border-input bg-background text-xs">
                          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                        {(r.status === "paid" || r.status === "processing" || r.status === "ready" || r.status === "error") && (
                          <Button size="sm" variant="outline" className="h-8 text-xs gap-1 whitespace-nowrap" disabled={resending === r.id} onClick={() => resendEmail(r)}>
                            {resending === r.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mail className="h-3 w-3" />}
                            {r.emailSentAt ? "Reenviar" : "Enviar"}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {query.data && <div className="px-4 pb-3"><Pagination page={page} total={query.data.total} limit={LIMIT} onPage={setPage} /></div>}
      </Card>
    </div>
  );
}

interface AdminPlan {
  key: string; label: string; priceCents: number; description: string; count: number;
}

function PlansTab() {
  const query = useQuery<{ plans: AdminPlan[]; reportPlans?: AdminPlan[] }>({
    queryKey: ["/admin/plans"],
    queryFn: () => apiFetch("/admin/plans"),
  });

  const plans = query.data?.plans ?? [];
  const reportPlans = query.data?.reportPlans ?? [];

  const workshopPlanCls: Record<string, string> = {
    sponsored: "border-amber-300 bg-amber-50/50",
    premium: "border-blue-300 bg-blue-50/50",
    free: "border-gray-200",
  };
  const workshopBadgeCls: Record<string, string> = {
    sponsored: "bg-amber-100 text-amber-700",
    premium: "bg-blue-100 text-blue-700",
    free: "bg-gray-100 text-gray-700",
  };
  const reportPlanCls: Record<string, string> = {
    diamante: "border-sky-300 bg-sky-50/50",
    ouro: "border-amber-300 bg-amber-50/50",
    prata: "border-zinc-300 bg-zinc-50/50",
    bronze: "border-orange-300 bg-orange-50/50",
  };
  const reportBadgeCls: Record<string, string> = {
    diamante: "bg-sky-100 text-sky-700",
    ouro: "bg-amber-100 text-amber-700",
    prata: "bg-zinc-100 text-zinc-700",
    bronze: "bg-orange-100 text-orange-700",
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Crown className="h-5 w-5 text-amber-500" />Planos de Oficinas</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {query.isLoading ? Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="h-40"><div className="p-6 space-y-3"><div className="h-4 bg-muted animate-pulse rounded w-1/2" /><div className="h-8 bg-muted animate-pulse rounded w-1/3" /><div className="h-4 bg-muted animate-pulse rounded w-3/4" /></div></Card>
          )) : plans.map(p => (
            <Card key={p.key} className={workshopPlanCls[p.key] ?? "border-gray-200"}>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold">{p.label}</p>
                  <Badge className={workshopBadgeCls[p.key] ?? "bg-gray-100 text-gray-700"}>{p.count} oficinas</Badge>
                </div>
                <p className="text-3xl font-bold">{p.priceCents > 0 ? `R$ ${(p.priceCents / 100).toFixed(2).replace(".", ",")}` : "Gratuito"}</p>
                <p className="text-xs text-muted-foreground mt-1">{p.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Search className="h-5 w-5 text-sky-500" />Planos de Consulta de Placa</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {query.isLoading ? Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="h-40"><div className="p-6 space-y-3"><div className="h-4 bg-muted animate-pulse rounded w-1/2" /><div className="h-8 bg-muted animate-pulse rounded w-1/3" /><div className="h-4 bg-muted animate-pulse rounded w-3/4" /></div></Card>
          )) : reportPlans.map(p => (
            <Card key={p.key} className={reportPlanCls[p.key] ?? "border-gray-200"}>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold">{p.label}</p>
                  <Badge className={reportBadgeCls[p.key] ?? "bg-gray-100 text-gray-700"}>{p.count} consultas</Badge>
                </div>
                <p className="text-3xl font-bold">R$ {(p.priceCents / 100).toFixed(2).replace(".", ",")}</p>
                <p className="text-xs text-muted-foreground mt-1">{p.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

interface AiStats {
  conversations: number; messages: number; messagesToday: number;
  topVehicles: { name: string; count: number }[];
}

function AiTab() {
  const query = useQuery<AiStats>({
    queryKey: ["/admin/ai/stats"],
    queryFn: () => apiFetch("/admin/ai/stats"),
    refetchInterval: 30000,
  });

  const stats = query.data;

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold flex items-center gap-2"><Brain className="h-5 w-5 text-violet-500" />IA VoltiCar</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-violet-50 border-violet-200">
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-violet-700 uppercase tracking-wide">Conversas</p>
              <MessageCircle className="h-4 w-4 text-violet-600" />
            </div>
            <p className="text-3xl font-bold text-violet-700">{stats?.conversations ?? 0}</p>
            <p className="text-xs text-violet-600 mt-1">Total no sistema</p>
          </CardContent>
        </Card>
        <Card className="bg-indigo-50 border-indigo-200">
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">Mensagens</p>
              <MessageSquare className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="text-3xl font-bold text-indigo-700">{stats?.messages ?? 0}</p>
            <p className="text-xs text-indigo-600 mt-1">{stats?.messagesToday ?? 0} hoje</p>
          </CardContent>
        </Card>
        <Card className="bg-emerald-50 border-emerald-200">
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">Veiculos + Consultados</p>
              <Car className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-emerald-700">{stats?.topVehicles?.[0]?.count ?? 0}</p>
            <p className="text-xs text-emerald-600 mt-1">{stats?.topVehicles?.[0]?.name ?? "Nenhum"}</p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-sm">Veiculos mais consultados na IA</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {(stats?.topVehicles ?? []).map((v, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center text-xs font-bold">{i + 1}</span>
                  <p className="text-sm font-medium">{v.name}</p>
                </div>
                <Badge variant="secondary">{v.count} consultas</Badge>
              </div>
            ))}
            {(stats?.topVehicles ?? []).length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Nenhum dado ainda</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface AdminNotification {
  id: number; title: string; body: string; channel: string;
  targetType: string; targetValue: string | null; status: string;
  sentCount: number; failedCount: number; createdAt: string; sentAt: string | null;
}

function NotificationsTab() {
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const LIMIT = 20;
  const qc = useQueryClient();
  const { toast } = useToast();

  const query = useQuery<{ notifications: AdminNotification[]; total: number }>({
    queryKey: ["/admin/notifications", page],
    queryFn: () => apiFetch(`/admin/notifications?limit=${LIMIT}&offset=${(page - 1) * LIMIT}`),
  });

  const create = useMutation({
    mutationFn: (body: { title: string; body: string; channel: string; targetType: string; targetValue: string }) =>
      apiFetch("/admin/notifications", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/admin/notifications"] }); setShowCreate(false); toast({ title: "Notificação criada" }); },
  });

  const send = useMutation({
    mutationFn: (id: number) => apiFetch(`/admin/notifications/${id}/send`, { method: "POST" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/admin/notifications"] }); toast({ title: "Notificação enviada" }); },
  });

  const logsQuery = useQuery<{ logs: { id: number; userName: string; userEmail: string; channel: string; status: string; error: string | null; createdAt: string }[] }>({
    queryKey: ["/admin/notifications", detailId, "logs"],
    queryFn: () => apiFetch(`/admin/notifications/${detailId}/logs`),
    enabled: !!detailId,
  });

  const [form, setForm] = useState({ title: "", body: "", channel: "email", targetType: "all", targetValue: "" });

  const notifs = query.data?.notifications ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Bell className="h-5 w-5 text-blue-500" />Notificações</h2>
        <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />Nova</Button>
      </div>

      {showCreate && (
        <Card className="border-blue-200">
          <CardContent className="pt-5 space-y-3">
            <h3 className="text-sm font-semibold">Nova notificação</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input placeholder="Título" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
              <select value={form.channel} onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value }))} className="h-9 px-3 rounded-md border border-input bg-background text-sm">
                <option value="email">E-mail</option>
                <option value="push">Push</option>
                <option value="in_app">In-app</option>
              </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <select value={form.targetType} onChange={(e) => setForm((f) => ({ ...f, targetType: e.target.value, targetValue: "" }))} className="h-9 px-3 rounded-md border border-input bg-background text-sm">
                <option value="all">Todos os usuários</option>
                <option value="role">Por papel</option>
                <option value="user">Usuário específico</option>
              </select>
              {form.targetType !== "all" && (
                <Input placeholder={form.targetType === "role" ? "admin, financeiro, suporte..." : "ID do usuário"} value={form.targetValue} onChange={(e) => setForm((f) => ({ ...f, targetValue: e.target.value }))} />
              )}
            </div>
            <textarea placeholder="Mensagem" value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} className="w-full min-h-[80px] px-3 py-2 rounded-md border border-input bg-background text-sm" />
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowCreate(false)}>Cancelar</Button>
              <Button size="sm" onClick={() => create.mutate(form)} disabled={create.isPending || !form.title || !form.body}>
                {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}Criar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b"><tr>
              {["Título", "Canal", "Alvo", "Status", "Enviados", "Falhas", "Data", "Ações"].map(h => (
                <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y">
              {query.isLoading ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td></tr>)
                : notifs.length === 0 ? <tr><td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">Nenhuma notificação</td></tr>
                : notifs.map((n) => (
                  <tr key={n.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 text-sm font-medium">{n.title}</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">{n.channel}</span></td>
                    <td className="px-4 py-3 text-xs">{n.targetType}{n.targetValue ? `: ${n.targetValue}` : ""}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${n.status === "sent" ? "bg-green-100 text-green-700" : n.status === "failed" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}>{n.status}</span></td>
                    <td className="px-4 py-3 text-sm">{n.sentCount}</td>
                    <td className="px-4 py-3 text-sm">{n.failedCount}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(n.createdAt).toLocaleDateString("pt-BR")}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        {n.status === "pending" && (
                          <Button variant="outline" size="sm" onClick={() => send.mutate(n.id)} disabled={send.isPending}>
                            <Send className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => setDetailId(n.id)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {query.data && <div className="px-4 pb-3"><Pagination page={page} total={query.data.total} limit={LIMIT} onPage={setPage} /></div>}
      </Card>

      {/* Detail modal */}
      <Dialog open={!!detailId} onOpenChange={(v) => !v && setDetailId(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Logs de entrega</DialogTitle></DialogHeader>
          <div className="space-y-2">
            {logsQuery.isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p>
              : (logsQuery.data?.logs ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Sem logs</p>
              : (logsQuery.data?.logs ?? []).map((l) => (
                <div key={l.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div className="text-sm">
                    <p className="font-medium">{l.userName ?? `Usuário ${l.id}`}</p>
                    <p className="text-xs text-muted-foreground">{l.userEmail}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{l.channel}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${l.status === "sent" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{l.status}</span>
                    {l.error && <span className="text-xs text-red-500">{l.error}</span>}
                  </div>
                </div>
              ))}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDetailId(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Main Admin page ──────────────────────────────────────────────────────────

export default function Admin() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();
  const [tab, setTab] = useState("dashboard");

  const { data: permData } = useQuery<{ role: string; permissions: Record<string, boolean> }>({
    queryKey: ["/admin/permissions"],
    queryFn: () => apiFetch("/admin/permissions"),
    enabled: !!user && user.role !== "owner",
  });
  const perms = permData?.permissions ?? {};
  const { data: pendingCount = 0 } = usePendingCount();

  const ADMIN_ROLES = new Set(["admin", "financeiro", "operacional", "suporte", "marketplace"]);

  async function handleLogout() {
    await logout();
    navigate("/entrar");
  }

  // Show nothing until user is loaded; only allow admin-like roles
  if (!user || !ADMIN_ROLES.has(user.role)) return null;

  const tabs: { value: string; label: string; icon: any; perm: string }[] = [
    { value: "pending", label: "Pendências", icon: AlertTriangle, perm: "workshops" },
    { value: "dashboard", label: "Dashboard", icon: BarChart3, perm: "dashboard" },
    { value: "workshops", label: "Oficinas", icon: Store, perm: "workshops" },
    { value: "charging-stations", label: "Eletropostos", icon: BatteryCharging, perm: "workshops" },
    { value: "cs-reviews", label: "Avaliações Postos", icon: Star, perm: "reviews" },
    { value: "payments", label: "Pagamentos", icon: CreditCard, perm: "payments" },
    { value: "financial", label: "Financeiro", icon: DollarSign, perm: "financial" },
    { value: "users", label: "Usuários", icon: Users, perm: "users" },
    { value: "reviews", label: "Avaliações", icon: Star, perm: "reviews" },
    { value: "leads", label: "Leads", icon: MessageSquare, perm: "leads" },
    { value: "garagem", label: "Garagem", icon: Car, perm: "users" },
    { value: "vehicles", label: "Veículos", icon: Car, perm: "vehicles" },
    { value: "reports", label: "Consultas", icon: FileText, perm: "reports" },
    { value: "plans", label: "Planos", icon: Crown, perm: "plans" },
    { value: "ai", label: "IA", icon: Zap, perm: "ai" },
    { value: "notifications", label: "Notificações", icon: Bell, perm: "notifications" },
    { value: "push-center", label: "Central de Push", icon: Megaphone, perm: "notifications" },
    { value: "signups", label: "Cadastros", icon: Users, perm: "users" },
    { value: "qr-tracking", label: "QR Code", icon: QrCode, perm: "notifications" },
    { value: "obd-interest", label: "OBD — Interessados", icon: Activity, perm: "notifications" },
    { value: "obd-access", label: "OBD — Acessos", icon: ShieldCheck, perm: "notifications" },
    { value: "support", label: "Apoio / PIX", icon: Heart, perm: "financial" },
    { value: "emails", label: "E-mails", icon: Mail, perm: "security" },

    { value: "security", label: "Segurança", icon: KeyRound, perm: "security" },
    { value: "integrations", label: "Integrações", icon: Zap, perm: "integrations" },
    { value: "crm-integrations", label: "Integrações CRM", icon: Mail, perm: "integrations" },
    { value: "listing-stats", label: "Estatísticas Classificados", icon: BarChart3, perm: "reports" },
  ];

  const visibleTabs = tabs.filter((t) => user.role === "admin" || perms[t.perm]);

  // If current tab is not visible, switch to first visible
  if (!visibleTabs.find((t) => t.value === tab) && visibleTabs.length > 0) {
    setTab(visibleTabs[0].value);
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-6 max-w-7xl">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg">
              <ShieldAlert className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold">VoltiCar Admin</h1>
              <p className="text-xs text-muted-foreground">Painel de controle da plataforma</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">
                {permData?.role ?? user.role}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/painel")}>
              <Eye className="h-4 w-4 mr-2" />Meu Painel
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout} className="text-muted-foreground">
              <LogOut className="h-4 w-4 mr-2" />Sair
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-6 flex-wrap h-auto gap-1">
            {visibleTabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="flex items-center gap-1.5">
                <t.icon className={`h-4 w-4 ${t.value === "pending" && pendingCount > 0 ? "text-red-600" : ""}`} />
                {t.label}
                {t.value === "pending" && pendingCount > 0 && (
                  <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
                    {pendingCount}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="pending"><PendingTab /></TabsContent>
          <TabsContent value="dashboard"><DashboardTab /></TabsContent>
          <TabsContent value="workshops"><WorkshopsTab /></TabsContent>
          <TabsContent value="charging-stations"><ChargingStationsTab /></TabsContent>

          <TabsContent value="cs-reviews"><ChargingStationReviewsTab /></TabsContent>
          <TabsContent value="payments"><PaymentsTab /></TabsContent>
          <TabsContent value="financial"><FinancialTab /></TabsContent>
          <TabsContent value="users"><UsersTab /></TabsContent>
          <TabsContent value="reviews"><ReviewsTab /></TabsContent>
          <TabsContent value="leads"><LeadsTab /></TabsContent>
          <TabsContent value="garagem"><GarageUsersTab /></TabsContent>
          <TabsContent value="vehicles"><AllVehiclesTab /></TabsContent>
          <TabsContent value="reports"><ReportsTab /></TabsContent>
          <TabsContent value="plans"><PlansTab /></TabsContent>
          <TabsContent value="ai"><AiTab /></TabsContent>
          <TabsContent value="notifications"><NotificationsTab /></TabsContent>
          <TabsContent value="push-center"><PushCenterTab /></TabsContent>
          <TabsContent value="signups"><SignupsTab /></TabsContent>
          <TabsContent value="qr-tracking"><QrTrackingTab /></TabsContent>
          <TabsContent value="obd-interest"><ObdInterestTab /></TabsContent>
          <TabsContent value="obd-access"><ObdAccessTab /></TabsContent>
          <TabsContent value="support"><SupportTab /></TabsContent>

          <TabsContent value="security"><SecurityTab /></TabsContent>
          <TabsContent value="integrations"><IntegrationsTab /></TabsContent>
          <TabsContent value="crm-integrations"><AdminCrmIntegrationsTab /></TabsContent>
          <TabsContent value="listing-stats"><AdminListingStatsTab /></TabsContent>
          <TabsContent value="emails"><EmailsTab /></TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
