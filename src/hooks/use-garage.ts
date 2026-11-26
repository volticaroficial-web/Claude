import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { normalizePlateForLookup } from "@/lib/plate-utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch(path: string, options?: RequestInit) {
  const { data: sess } = await supabase.auth.getSession();
  const token = sess.session?.access_token;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`${BASE}/api${path}`, {
    credentials: "include",
    ...options,
    headers,
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error ?? "Erro na requisição");
  }
  if (r.status === 204) return null;
  return r.json();
}

// ─── Catalog ────────────────────────────────────────────────────────────────

export type VehicleBrand = { id: number; name: string; slug: string; logoUrl: string | null };
export type VehicleModel = { id: number; brandId: number; name: string; slug: string; type: string; imageUrl: string | null };
export type VehicleVersion = {
  id: number; modelId: number; year: number; name: string;
  batteryKwh: number | null; rangeKm: number | null;
  motorKw: number | null; motorHp: number | null; torqueNm: number | null;
  acChargingKw: number | null; dcChargingKw: number | null;
  chargingConnector: string | null; chargingTimeH: number | null;
  zeroTo100: number | null; topSpeedKmh: number | null; weightKg: number | null;
  warrantyBatteryYears: number | null; warrantyBatteryKm: number | null;
};
export type MaintenanceTemplate = {
  id: number; type: string; title: string; description: string;
  intervalKm: number | null; intervalMonths: number | null; priority: string;
};
export type VersionDetail = { version: VehicleVersion; model: VehicleModel; brand: VehicleBrand };

export function useBrands() {
  return useQuery<VehicleBrand[]>({
    queryKey: ["garage", "brands"],
    queryFn: () => apiFetch("/garage/catalog/brands"),
  });
}

export function useModelsByBrand(brandId: number | null) {
  return useQuery<VehicleModel[]>({
    queryKey: ["garage", "models", brandId],
    queryFn: () => apiFetch(`/garage/catalog/brands/${brandId}/models`),
    enabled: brandId !== null,
  });
}

export function useVersionsByModel(modelId: number | null) {
  return useQuery<VehicleVersion[]>({
    queryKey: ["garage", "versions", modelId],
    queryFn: () => apiFetch(`/garage/catalog/models/${modelId}/versions`),
    enabled: modelId !== null,
  });
}

export function useVersionDetail(versionId: number | null) {
  return useQuery<VersionDetail>({
    queryKey: ["garage", "version-detail", versionId],
    queryFn: () => apiFetch(`/garage/catalog/versions/${versionId}`),
    enabled: versionId !== null,
  });
}

export function useMaintenanceTemplates(modelId: number | null) {
  return useQuery<MaintenanceTemplate[]>({
    queryKey: ["garage", "maintenance", modelId],
    queryFn: () => apiFetch(`/garage/catalog/models/${modelId}/maintenance`),
    enabled: modelId !== null,
  });
}

export type VehicleNewsItem = {
  title: string; link: string; source: string; pubDate: string; description: string;
};
export function useVehicleNews(vehicleId: number | null) {
  return useQuery<{ items: VehicleNewsItem[]; query?: string; error?: string }>({
    queryKey: ["garage", "news", vehicleId],
    queryFn: () => apiFetch(`/garage/vehicles/${vehicleId}/news`),
    enabled: vehicleId !== null,
    staleTime: 1000 * 60 * 30,
  });
}

// ─── Garage Stats ────────────────────────────────────────────────────────────

export type GarageStats = {
  totalVehicles: number;
  totalServices: number;
  monthlyCosts: { month: string; total: number }[];
  vehicleYearlyTotals: Record<number, number>;
};

export function useGarageStats(enabled = true) {
  return useQuery<GarageStats>({
    queryKey: ["garage", "stats"],
    queryFn: () => apiFetch("/garage/stats"),
    enabled,
  });
}

// ─── User Vehicles ───────────────────────────────────────────────────────────

export type UserVehicle = {
  id: number; userId: number; versionId: number | null;
  brandText: string | null; modelText: string | null;
  nickname: string | null; color: string | null; licensePlate: string | null;
  currentKm: number; purchaseYear: number | null; isDefault: boolean;
  shareToken: string | null;
  fipeBrandCode: string | null; fipeModelCode: string | null;
  fipeYearCode: string | null; fipeCode: string | null;
  createdAt: string; updatedAt: string;
};
export type UserVehicleWithDetails = {
  vehicle: UserVehicle;
  version: VehicleVersion | null;
  model: VehicleModel | null;
  brand: VehicleBrand | null;
};

export function useUserVehicles(enabled = true) {
  return useQuery<UserVehicleWithDetails[]>({
    queryKey: ["garage", "user-vehicles"],
    queryFn: () => apiFetch("/garage/vehicles"),
    enabled,
  });
}

export function useAddVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { versionId: number; nickname?: string; color?: string; licensePlate?: string; currentKm?: number; purchaseYear?: number }) =>
      apiFetch("/garage/vehicles", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: (created: any) => {
      qc.invalidateQueries({ queryKey: ["garage", "user-vehicles"] });
      qc.invalidateQueries({ queryKey: ["garage", "stats"] });
      import("@/lib/qr-tracker").then((m) =>
        m.trackQrConversion({
          kind: "garage_vehicle",
          ref_id: created?.id ? String(created.id) : undefined,
          metadata: { source: "manual" },
        }),
      ).catch(() => {});
      import("@/lib/rate-nudge").then((m) => m.maybeRequestReview("vehicle_added")).catch(() => {});
    },
  });
}

export function useAddVehicleFromPlate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { licensePlate?: string; brandText?: string; modelText?: string; yearText?: string; color?: string; currentKm?: number; purchaseYear?: number; nickname?: string }) =>
      apiFetch("/garage/vehicles/from-plate", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: (created: any) => {
      qc.invalidateQueries({ queryKey: ["garage", "user-vehicles"] });
      qc.invalidateQueries({ queryKey: ["garage", "stats"] });
      import("@/lib/qr-tracker").then((m) =>
        m.trackQrConversion({
          kind: "garage_vehicle",
          ref_id: created?.id ? String(created.id) : undefined,
          metadata: { source: "plate", plate: (created?.licensePlate ?? null) },
        }),
      ).catch(() => {});
      import("@/lib/rate-nudge").then((m) => m.maybeRequestReview("vehicle_added")).catch(() => {});
    },
  });
}

export function useUpdateVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; nickname?: string; color?: string; licensePlate?: string; currentKm?: number; purchaseYear?: number; isDefault?: boolean; fipeBrandCode?: string | null; fipeModelCode?: string | null; fipeYearCode?: string | null; fipeCode?: string | null }) =>
      apiFetch(`/garage/vehicles/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["garage", "user-vehicles"] });
      qc.invalidateQueries({ queryKey: ["garage", "stats"] });
    },
  });
}

export function useDeleteVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiFetch(`/garage/vehicles/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["garage", "user-vehicles"] }),
  });
}

export function useGeneratePassport() {
  const qc = useQueryClient();
  return useMutation<{ shareToken: string }, Error, number>({
    mutationFn: (vehicleId: number) =>
      apiFetch(`/garage/vehicles/${vehicleId}/generate-passport`, { method: "POST", body: "{}" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["garage", "user-vehicles"] }),
  });
}

export function useRevokePassport() {
  const qc = useQueryClient();
  return useMutation<null, Error, number>({
    mutationFn: (vehicleId: number) =>
      apiFetch(`/garage/vehicles/${vehicleId}/revoke-passport`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["garage", "user-vehicles"] }),
  });
}

// ─── Service Records ─────────────────────────────────────────────────────────

export type ServiceRecord = {
  id: number; userVehicleId: number; title: string; description: string | null;
  kmAtService: number | null; servicedAt: string; workshopName: string | null; cost: string | null;
  createdAt: string;
};

export function useServiceRecords(vehicleId: number | null) {
  return useQuery<ServiceRecord[]>({
    queryKey: ["garage", "service-records", vehicleId],
    queryFn: () => apiFetch(`/garage/vehicles/${vehicleId}/service-records`),
    enabled: vehicleId !== null,
  });
}

export function useAddServiceRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ vehicleId, ...data }: { vehicleId: number; title: string; description?: string; kmAtService?: number; servicedAt?: string; workshopName?: string; cost?: string }) =>
      apiFetch(`/garage/vehicles/${vehicleId}/service-records`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["garage", "service-records", vars.vehicleId] });
      qc.invalidateQueries({ queryKey: ["garage", "vehicles"] });
      import("@/lib/rate-nudge").then((m) => m.maybeRequestReview("service_saved")).catch(() => {});
    },
  });
}

export function useDeleteServiceRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ vehicleId, recordId }: { vehicleId: number; recordId: number }) =>
      apiFetch(`/garage/vehicles/${vehicleId}/service-records/${recordId}`, { method: "DELETE" }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["garage", "service-records", vars.vehicleId] });
      qc.invalidateQueries({ queryKey: ["garage", "vehicles"] });
    },
  });
}

// ─── Vehicle Expenses ─────────────────────────────────────────────────────────

export type VehicleExpenseCategory = "ipva" | "licenciamento" | "seguro" | "multa" | "recarga" | "acessorio" | "manutencao" | "outro";

export type VehicleExpense = {
  id: number;
  userVehicleId: number;
  category: VehicleExpenseCategory;
  description: string;
  amount: string;
  expenseDate: string;
  notes: string | null;
  createdAt: string;
};

export function useVehicleExpenses(vehicleId: number | null, year?: number, category?: string) {
  return useQuery<VehicleExpense[]>({
    queryKey: ["garage", "expenses", vehicleId, year, category],
    queryFn: () => {
      const params = new URLSearchParams();
      if (year) params.set("year", String(year));
      if (category) params.set("category", category);
      const qs = params.toString();
      return apiFetch(`/garage/vehicles/${vehicleId}/expenses${qs ? `?${qs}` : ""}`);
    },
    enabled: vehicleId !== null,
  });
}

export function useAddExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ vehicleId, ...data }: { vehicleId: number; category: VehicleExpenseCategory; description: string; amount: string; expenseDate: string; notes?: string }) =>
      apiFetch(`/garage/vehicles/${vehicleId}/expenses`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["garage", "expenses", vars.vehicleId] });
      qc.invalidateQueries({ queryKey: ["garage", "stats"] });
    },
  });
}

export function useUpdateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ vehicleId, expenseId, ...data }: { vehicleId: number; expenseId: number; category: VehicleExpenseCategory; description: string; amount: string; expenseDate: string; notes?: string }) =>
      apiFetch(`/garage/vehicles/${vehicleId}/expenses/${expenseId}`, { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["garage", "expenses", vars.vehicleId] });
      qc.invalidateQueries({ queryKey: ["garage", "stats"] });
    },
  });
}

export function useDeleteExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ vehicleId, expenseId }: { vehicleId: number; expenseId: number }) =>
      apiFetch(`/garage/vehicles/${vehicleId}/expenses/${expenseId}`, { method: "DELETE" }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["garage", "expenses", vars.vehicleId] });
      qc.invalidateQueries({ queryKey: ["garage", "stats"] });
    },
  });
}

// ─── FIPE ─────────────────────────────────────────────────────────────────────

export type FipeYearPrice = { year: number; label: string; price: number; fipeCode: string };
export type FipeData = {
  brandName?: string;
  modelName?: string;
  source?: "fipe" | "none" | "error";
  brandCode?: string;
  modelCode?: string;
  yearCode?: string;
  reference?: string;
  error?: string;
  prices: FipeYearPrice[];
};

const FIPE_EXTERNAL_BASE = "https://parallelum.com.br/fipe/api/v1/carros";

type FipeBrandApi = { codigo: string; nome: string };
type FipeModelApi = { codigo: number; nome: string };
type FipeYearApi = { codigo: string; nome: string };
type FipeValueApi = {
  Valor: string;
  Marca: string;
  Modelo: string;
  AnoModelo: number;
  CodigoFipe: string;
  MesReferencia: string;
};

async function fipeDirectFetch<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), 25000);
  try {
    const r = await fetch(`${FIPE_EXTERNAL_BASE}${path}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!r.ok) throw new Error(`FIPE ${path} → ${r.status}`);
    return (await r.json()) as T;
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

function fipeNorm(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fipeBestMatch<T extends { nome: string }>(items: T[], query: string, prefer?: string[]): T | null {
  const q = fipeNorm(query);
  if (!q || !items.length) return null;
  let best: { item: T; score: number } | null = null;
  for (const item of items) {
    const n = fipeNorm(item.nome);
    let score = 0;
    if (n === q) score = 1000;
    else if (n.startsWith(q)) score = 500 + q.length;
    else if (n.includes(q)) score = 300 + q.length;
    else {
      const qTokens = q.split(" ");
      const matched = qTokens.filter((t) => t && n.includes(t)).length;
      if (matched > 0) score = matched * 50;
    }
    score -= Math.min(20, Math.max(0, n.length - q.length) / 2);
    for (const p of prefer ?? []) if (n.includes(p)) score += 200;
    if (!best || score > best.score) best = { item, score };
  }
  return best && best.score > 0 ? best.item : null;
}

function fipePriceFromValor(valor: string): number {
  const n = Number(valor.replace(/[^\d,]/g, "").replace(",", "."));
  return Math.round(n);
}

function fipeNormalizeType(type: string | null | undefined): "eletrico" | "hibrido" | "phev" | "gasolina" | "desconhecido" {
  const t = (type || "").toLowerCase().trim();
  if (!t) return "desconhecido";
  if (t === "bev" || t === "eletrico" || t === "elétrico" || t === "ev") return "eletrico";
  if (t === "phev" || t.includes("plug")) return "phev";
  if (t === "hev" || t === "mhev" || t.includes("hibr") || t.includes("hybrid")) return "hibrido";
  return "gasolina";
}

function fipeFuelSuffixesFor(type: string | null | undefined): number[] {
  const t = fipeNormalizeType(type);
  if (t === "eletrico") return [4];
  if (t === "phev") return [6, 4];
  if (t === "hibrido") return [6];
  if (t === "gasolina") return [1];
  return [1, 2, 3, 4, 5, 6];
}

function fipeStripBrandFromModel(model: string, brand: string): string {
  const b = fipeNorm(brand);
  const m = fipeNorm(model);
  if (b && m.startsWith(`${b} `)) return model.slice(model.toLowerCase().indexOf(" ") + 1).trim();
  return model;
}

function fipeModelSynonyms(model: string): string[] {
  const out = [model];
  const m = model.trim();
  const mEv = m.match(/^(\d+)\s*EV\b/i);
  if (mEv) out.push(`E${mEv[1]}`);
  const mE = m.match(/^E(\d+)\b/i);
  if (mE) out.push(`${mE[1]} EV`);
  return out;
}

async function fetchFipePriceDirect(args: {
  brand: string | null;
  model: string | null;
  year: number | null;
  type: string | null;
  version?: string | null;
  codes?: { brandCode?: string | null; modelCode?: string | null; yearCode?: string | null } | null;
}): Promise<FipeData> {
  const strict = !!(args.codes?.brandCode && args.codes?.modelCode && args.codes?.yearCode);
  if (strict) {
    const v = await fipeDirectFetch<FipeValueApi>(`/marcas/${args.codes!.brandCode}/modelos/${args.codes!.modelCode}/anos/${args.codes!.yearCode}`);
    const p = fipePriceFromValor(v.Valor);
    return {
      brandName: v.Marca,
      modelName: v.Modelo,
      source: "fipe",
      reference: v.MesReferencia,
      prices: [{
        year: v.AnoModelo,
        label: p.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        price: p,
        fipeCode: v.CodigoFipe,
      }],
    };
  }

  if (!args.brand || !args.model || !args.year) return { source: "none", prices: [] };

  const brands = await fipeDirectFetch<FipeBrandApi[]>("/marcas");
  const brand = fipeBestMatch(brands, args.brand);
  if (!brand) return { source: "none", error: "brand", prices: [] };

  const models = await fipeDirectFetch<{ modelos: FipeModelApi[]; anos: FipeYearApi[] }>(`/marcas/${brand.codigo}/modelos`);
  const modelName = fipeStripBrandFromModel(args.model, brand.nome);
  const candidates = [
    ...fipeModelSynonyms(modelName).map((m) => [m, args.version].filter(Boolean).join(" ")),
    ...fipeModelSynonyms(modelName),
  ];
  const normalizedType = fipeNormalizeType(args.type);
  const prefer =
    normalizedType === "hibrido" || normalizedType === "phev" ? ["hibr", "hybrid"]
    : normalizedType === "eletrico" ? ["eletr", "eletric", "ev "]
    : [];
  let model: FipeModelApi | null = null;
  for (const q of candidates) {
    model = fipeBestMatch(models.modelos, q, prefer);
    if (model) break;
  }
  if (!model) return { source: "none", error: "model", prices: [] };

  const years = await fipeDirectFetch<FipeYearApi[]>(`/marcas/${brand.codigo}/modelos/${model.codigo}/anos`);
  const withSuffix = years
    .map((y) => {
      const parts = String(y.codigo).split("-");
      return { y, n: Number(parts[0]) || 0, suf: Number(parts[1]) || 0 };
    })
    .filter((x) => x.n >= 1990 && x.n <= 2100);

  let filtered = withSuffix.filter((x) => fipeFuelSuffixesFor(normalizedType).includes(x.suf));
  const isElectricOrHybrid = normalizedType === "eletrico" || normalizedType === "phev" || normalizedType === "hibrido";
  if (!filtered.length && !isElectricOrHybrid) filtered = withSuffix;
  filtered.sort((a, b) => Math.abs(a.n - args.year!) - Math.abs(b.n - args.year!) || b.n - a.n);
  const pick = filtered.slice(0, 2);
  if (!pick.length) return { source: "none", error: "year", prices: [] };

  const values = await Promise.all(
    pick.map(async ({ y, n }) => {
      try {
        const v = await fipeDirectFetch<FipeValueApi>(`/marcas/${brand.codigo}/modelos/${model!.codigo}/anos/${y.codigo}`);
        const p = fipePriceFromValor(v.Valor);
        return {
          year: n,
          label: p.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          price: p,
          fipeCode: v.CodigoFipe,
        };
      } catch {
        return null;
      }
    }),
  );
  const prices = values.filter(Boolean) as FipeYearPrice[];
  if (!prices.length) return { source: "none", error: "values", prices: [] };

  return {
    brandName: brand.nome,
    modelName: model.nome,
    brandCode: brand.codigo,
    modelCode: String(model.codigo),
    yearCode: pick[0].y.codigo,
    source: "fipe",
    reference: "FIPE",
    prices,
  };
}

export type PlateLookupResult = {
  plate: string;
  brand: string;
  model: string;
  version?: string | null;
  year: string | null;
  yearManufacture: string | null;
  color: string | null;
  vehicleType: string | null;
  subSegment?: string | null;
  fuel?: string | null;
  origin?: string | null;
  chassi?: string | null;
  engineNumber?: string | null;
  power?: string | null;
  displacement?: string | null;
  passengerCapacity?: string | null;
  renavam?: string | null;
  municipality?: string | null;
  city: string | null;
  state: string | null;
  situation: string | null;
  isElectricOrHybrid?: boolean;
  tipoConsulta?: string;
};

export function usePlateLookup() {
  return useMutation<PlateLookupResult, Error, string | { plate: string; tipo?: "bronze" | "prata" | "ouro" | "diamante" }>({
    mutationFn: async (input) => {
      const plateRaw = typeof input === "string" ? input : input.plate;
      const tipo = typeof input === "string" ? "bronze" : (input.tipo || "bronze");
      const clean = normalizePlateForLookup(plateRaw);
      const r = await fetch(`${BASE}/api/garage/plate/${clean}?tipo=${tipo}`, { credentials: "include" });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Placa não encontrada");
      if (!data?.brand || !data?.model) throw new Error("A consulta não retornou marca/modelo do veículo.");
      return data as PlateLookupResult;
    },
  });
}

export function useUserReports(enabled = true) {
  return useQuery<{ id: number; plate: string; planType: string; status: string; createdAt: string }[]>({
    queryKey: ["garage", "reports"],
    queryFn: () => apiFetch("/garage/reports"),
    enabled,
  });
}

export function useFipePrice(
  brand: string | null,
  model: string | null,
  year: number | null,
  type: string | null,
  version?: string | null,
  codes?: { brandCode?: string | null; modelCode?: string | null; yearCode?: string | null } | null,
) {
  const strict = !!(codes?.brandCode && codes?.modelCode && codes?.yearCode);
  return useQuery<FipeData>({
    queryKey: ["garage", "fipe", strict ? "strict" : "auto", strict ? codes : { brand, model, year, type, version: version ?? null }],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (strict) {
        qs.set("brandCode", codes!.brandCode!);
        qs.set("modelCode", codes!.modelCode!);
        qs.set("yearCode", codes!.yearCode!);
      } else {
        qs.set("brand", brand!);
        qs.set("model", model!);
        qs.set("year", String(year));
        if (type) qs.set("type", type);
        if (version) qs.set("version", version);
      }
      try {
        const serverResult = await apiFetch(`/garage/fipe?${qs.toString()}`) as FipeData;
        if (serverResult?.source === "fipe" && serverResult.prices?.length) return serverResult;
        // Em produção a API pública da FIPE pode limitar o IP do servidor (429).
        // Se isso acontecer, tentamos a mesma consulta direto do aparelho/navegador.
        return await fetchFipePriceDirect({ brand, model, year, type, version, codes });
      } catch {
        return await fetchFipePriceDirect({ brand, model, year, type, version, codes });
      }
    },
    enabled: strict || (!!brand && !!model && !!year),
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

// FIPE catalog browsing (for manual selector).
export type FipeBrandItem = { codigo: string; nome: string };
export type FipeModelItem = { codigo: number; nome: string };
export type FipeYearItem = { codigo: string; nome: string };

export function useFipeBrands(enabled = true) {
  return useQuery<FipeBrandItem[]>({
    queryKey: ["garage", "fipe-catalog", "brands"],
    queryFn: async () => {
      try {
        return await apiFetch("/garage/fipe-catalog?step=brands");
      } catch {
        return await fipeDirectFetch<FipeBrandItem[]>("/marcas");
      }
    },
    enabled,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
export function useFipeModels(brandCode: string | null) {
  return useQuery<FipeModelItem[]>({
    queryKey: ["garage", "fipe-catalog", "models", brandCode],
    queryFn: async () => {
      try {
        return await apiFetch(`/garage/fipe-catalog?step=models&brand=${brandCode}`);
      } catch {
        const data = await fipeDirectFetch<{ modelos: FipeModelItem[] }>(`/marcas/${brandCode}/modelos`);
        return data.modelos;
      }
    },
    enabled: !!brandCode,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
export function useFipeYears(brandCode: string | null, modelCode: string | null) {
  return useQuery<FipeYearItem[]>({
    queryKey: ["garage", "fipe-catalog", "years", brandCode, modelCode],
    queryFn: async () => {
      try {
        return await apiFetch(`/garage/fipe-catalog?step=years&brand=${brandCode}&model=${modelCode}`);
      } catch {
        return await fipeDirectFetch<FipeYearItem[]>(`/marcas/${brandCode}/modelos/${modelCode}/anos`);
      }
    },
    enabled: !!brandCode && !!modelCode,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
