// Stub do "@workspace/api-client-react" do monorepo Replit.
// Fase 1: retorna dados MOCK para o app rodar visualmente.
// Tipos permissivos (todos os campos opcionais) para casar com o uso real no código.

import { useQuery, useMutation } from "@tanstack/react-query";

// =================== Tipos (permissivos) ===================

export type Workshop = {
  id: number;
  slug: string;
  name: string;
  description?: string | null;
  city: string;
  state: string;
  address?: string;
  neighborhood?: string | null;
  zipCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  lat?: number | null;
  lng?: number | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  bannerUrl?: string | null;
  images?: string[];
  services?: string[];
  serviceTypes?: string[];
  brands?: string[];
  hours?: string | null;
  openingHours?: string | null;
  verified?: boolean;
  plan?: "free" | "premium" | "sponsored";
  subscriptionStatus?: "active" | "inactive" | "trial" | null;
  rating?: number;
  avgRating?: number;
  reviewCount?: number;
  viewCount?: number;
  leadCount?: number;
  ownerId?: number | null;
  createdAt?: string;
  updatedAt?: string;
  distance?: number | null;
};

export type Review = {
  id: number;
  workshopId: number;
  userId?: number | null;
  authorName?: string;
  rating: number;
  comment?: string;
  ownerReply?: string | null;
  createdAt?: string;
};

export type Lead = {
  id: number;
  workshopId: number;
  name?: string;
  email?: string;
  phone?: string | null;
  message?: string;
  serviceType?: string | null;
  status?: "new" | "contacted" | "closed";
  createdAt?: string;
};

export type MarketplaceStats = {
  totalWorkshops: number;
  verifiedWorkshops?: number;
  totalReviews?: number;
  citiesCount?: number;
  avgRating?: number;
};

// =================== Mocks ===================

const MOCK_WORKSHOPS: Workshop[] = [
  {
    id: 1, slug: "evtech-sp", name: "EVTech Oficina SP",
    description: "Especialista em manutenção de veículos elétricos e híbridos em São Paulo.",
    city: "São Paulo", state: "SP", address: "Av. Paulista, 1000", neighborhood: "Bela Vista", zipCode: "01310-100",
    latitude: -23.5614, longitude: -46.6559, lat: -23.5614, lng: -46.6559,
    phone: "(11) 4002-8922", whatsapp: "(11) 99999-0001",
    email: "contato@evtech.com.br", website: "https://evtech.com.br",
    logoUrl: null, coverUrl: null, bannerUrl: null, images: [],
    services: ["mecanica-ev", "bateria-hv", "diagnostico"],
    serviceTypes: ["mecanica-ev", "bateria-hv", "diagnostico"],
    brands: ["Tesla", "BYD", "GWM"],
    hours: "Seg-Sex 8h-18h", openingHours: "Seg-Sex 8h-18h, Sáb 9h-13h",
    verified: true, plan: "premium", subscriptionStatus: "active",
    rating: 4.8, avgRating: 4.8, reviewCount: 124, viewCount: 3500, leadCount: 87,
    ownerId: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  },
  {
    id: 2, slug: "voltcar-rj", name: "VoltiCar Rio",
    description: "Atendimento dedicado para Tesla, BYD, GWM e outras marcas elétricas.",
    city: "Rio de Janeiro", state: "RJ", address: "R. das Laranjeiras, 250", neighborhood: "Laranjeiras", zipCode: "22240-003",
    latitude: -22.9351, longitude: -43.1838, lat: -22.9351, lng: -43.1838,
    phone: "(21) 3030-4040", whatsapp: "(21) 98888-0002",
    email: "rj@voltcar.com.br", website: null,
    logoUrl: null, coverUrl: null, bannerUrl: null, images: [],
    services: ["eletrica", "carregadores", "instalacoes"],
    serviceTypes: ["eletrica", "carregadores", "instalacoes"],
    brands: ["Tesla", "Volvo"],
    hours: "Seg-Sáb 8h-19h", openingHours: "Seg-Sáb 8h-19h",
    verified: true, plan: "sponsored", subscriptionStatus: "active",
    rating: 4.6, avgRating: 4.6, reviewCount: 58, viewCount: 1820, leadCount: 41,
    ownerId: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  },
  {
    id: 3, slug: "ecocarga-bh", name: "EcoCarga BH",
    description: "Instalação de carregadores residenciais e comerciais.",
    city: "Belo Horizonte", state: "MG", address: "Av. Afonso Pena, 500", neighborhood: "Centro", zipCode: "30130-001",
    latitude: -19.9245, longitude: -43.9352, lat: -19.9245, lng: -43.9352,
    phone: null, whatsapp: "(31) 97777-0003",
    email: null, website: null, logoUrl: null, coverUrl: null, bannerUrl: null, images: [],
    services: ["carregadores", "instalacoes"],
    serviceTypes: ["carregadores", "instalacoes"],
    brands: [],
    hours: "Seg-Sex 9h-18h", openingHours: "Seg-Sex 9h-18h",
    verified: false, plan: "free", subscriptionStatus: null,
    rating: 4.2, avgRating: 4.2, reviewCount: 12, viewCount: 420, leadCount: 8,
    ownerId: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  },
  {
    id: 4, slug: "hibridos-curitiba", name: "Híbridos Curitiba",
    description: "Manutenção especializada em veículos híbridos Toyota e Honda.",
    city: "Curitiba", state: "PR", address: "R. XV de Novembro, 800", neighborhood: "Centro", zipCode: "80020-310",
    latitude: -25.4296, longitude: -49.2719, lat: -25.4296, lng: -49.2719,
    phone: "(41) 3232-1010", whatsapp: "(41) 96666-0004",
    email: "contato@hibridoscwb.com.br", website: null,
    logoUrl: null, coverUrl: null, bannerUrl: null, images: [],
    services: ["hibridos", "mecanica-ev", "diagnostico"],
    serviceTypes: ["hibridos", "mecanica-ev", "diagnostico"],
    brands: ["Toyota", "Honda"],
    hours: "Seg-Sex 8h-18h", openingHours: "Seg-Sex 8h-18h",
    verified: true, plan: "free", subscriptionStatus: null,
    rating: 4.9, avgRating: 4.9, reviewCount: 89, viewCount: 2100, leadCount: 55,
    ownerId: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  },
];

const MOCK_REVIEWS: Review[] = [
  { id: 1, workshopId: 1, authorName: "Carlos M.", rating: 5, comment: "Atendimento excelente, profissionais muito capacitados.", ownerReply: null, createdAt: new Date().toISOString() },
  { id: 2, workshopId: 1, authorName: "Ana P.", rating: 4, comment: "Boa experiência, recomendo.", ownerReply: null, createdAt: new Date().toISOString() },
];

const MOCK_LEADS: Lead[] = [];

const MOCK_STATS: MarketplaceStats = {
  totalWorkshops: MOCK_WORKSHOPS.length,
  verifiedWorkshops: MOCK_WORKSHOPS.filter(w => w.verified).length,
  totalReviews: 283,
  citiesCount: 4,
  avgRating: 4.7,
};

// =================== Helpers ===================

export function getListWorkshopsQueryKey(params?: Record<string, unknown>) {
  return ["/api/workshops", params] as const;
}

// Tipos permissivos para evitar fricção com o uso variado nos componentes
type AnyOpts = { query?: Record<string, unknown> } & Record<string, unknown>;
type AnyMutOpts = { mutation?: Record<string, unknown> } & Record<string, unknown>;

// =================== Hooks (mock, permissivos) ===================

export function useListWorkshops(params: Record<string, unknown> = {}, opts?: AnyOpts) {
  return useQuery({
    queryKey: getListWorkshopsQueryKey(params),
    queryFn: async () => {
      let items = [...MOCK_WORKSHOPS];
      const p = params as Record<string, unknown>;
      if (p.search) {
        const q = String(p.search).toLowerCase();
        items = items.filter(w => w.name.toLowerCase().includes(q) || (w.description ?? "").toLowerCase().includes(q));
      }
      if (p.city) {
        const q = String(p.city).toLowerCase();
        items = items.filter(w => w.city.toLowerCase().includes(q));
      }
      if (p.serviceType) items = items.filter(w => (w.services ?? []).includes(String(p.serviceType)));
      if (p.verified) items = items.filter(w => w.verified);
      if (p.limit) items = items.slice(0, Number(p.limit));
      return { workshops: items, total: items.length };
    },
    ...(opts?.query as object | undefined),
  });
}

export function useListFeaturedWorkshops(params: { limit?: number } = {}, _opts?: AnyOpts) {
  return useQuery({
    queryKey: ["/api/workshops/featured", params],
    queryFn: async () => {
      const items = MOCK_WORKSHOPS.filter(w => w.plan !== "free");
      return params.limit ? items.slice(0, params.limit) : items;
    },
  });
}

export function useGetWorkshop(id?: number, opts?: AnyOpts) {
  return useQuery({
    queryKey: ["/api/workshops", id],
    queryFn: async () => MOCK_WORKSHOPS.find(w => w.id === id) ?? null,
    enabled: !!id,
    ...(opts?.query as object | undefined),
  });
}

export function useGetWorkshopBySlug(slug?: string, _opts?: AnyOpts) {
  return useQuery({
    queryKey: ["/api/workshops/slug", slug],
    queryFn: async () => MOCK_WORKSHOPS.find(w => w.slug === slug) ?? null,
    enabled: !!slug,
  });
}

export function useGetMarketplaceStats(_opts?: AnyOpts) {
  return useQuery({
    queryKey: ["/api/stats"],
    queryFn: async () => MOCK_STATS,
  });
}

export function useListReviews(params: Record<string, unknown> = {}, opts?: AnyOpts) {
  return useQuery({
    queryKey: ["/api/reviews", params],
    queryFn: async () => MOCK_REVIEWS.filter(r => !params.workshopId || r.workshopId === Number(params.workshopId)),
    ...(opts?.query as object | undefined),
  });
}

export function useCreateReview(_opts?: AnyMutOpts) {
  return useMutation({
    mutationFn: async (vars: any): Promise<Review> => ({
      id: Date.now(),
      workshopId: vars?.data?.workshopId ?? vars?.workshopId ?? 0,
      rating: vars?.data?.rating ?? vars?.rating ?? 5,
      comment: vars?.data?.comment ?? vars?.comment ?? "",
      authorName: vars?.data?.authorName ?? vars?.authorName ?? "Anônimo",
      createdAt: new Date().toISOString(),
    }),
  });
}

export function useListLeads(params: Record<string, unknown> = {}, opts?: AnyOpts) {
  return useQuery({
    queryKey: ["/api/leads", params],
    queryFn: async () => MOCK_LEADS.filter(l => !params.workshopId || l.workshopId === Number(params.workshopId)),
    ...(opts?.query as object | undefined),
  });
}

export function useCreateWorkshop(_opts?: AnyMutOpts) {
  return useMutation({
    mutationFn: async (vars: any): Promise<Workshop> => {
      const data = vars?.data ?? vars ?? {};
      return {
        ...MOCK_WORKSHOPS[0],
        ...data,
        id: Date.now(),
        slug: data.slug ?? `oficina-${Date.now()}`,
      } as Workshop;
    },
  });
}
