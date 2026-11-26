// Supabase-backed replacement for the old Replit REST api-client.
// Preserves the public API used across the app (hook names, types,
// `getListWorkshopsQueryKey`) but routes everything through TanStack Start
// server functions reading from Lovable Cloud.

import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
  type UseMutationOptions,
} from "@tanstack/react-query";

import {
  listWorkshops,
  listFeaturedWorkshops,
  getWorkshop,
  getWorkshopBySlug,
  getMarketplaceStats,
  listReviews,
  createReview,
  listLeads,
  createWorkshop,
  getAccelerationRanking,
  listMyAccelerationTests,
  createAccelerationTest,
} from "@/lib/workshops.functions";

// ------- Types (re-exported for legacy imports) -------

export type Workshop = {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  city: string;
  state: string;
  neighborhood?: string | null;
  address: string;
  zipCode?: string | null;
  lat: number;
  lng: number;
  phone?: string | null;
  whatsapp?: string | null;
  instagram?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  verified: boolean;
  plan: string;
  avgRating: number;
  reviewCount: number;
  viewCount?: number;
  whatsappClickCount?: number;
  pendingReview?: boolean;
  serviceTypes?: string[];
  brands?: string[];
  openingHours?: string | null;
  providerType?: string | null;
  distance?: number | null;
  createdAt: string;
};

export type WorkshopImage = {
  id: number;
  workshopId: number;
  url: string;
  caption?: string | null;
  createdAt: string;
};

export type Review = {
  id: number;
  workshopId: number;
  authorName?: string | null;
  authorEmail?: string | null;
  rating: number;
  comment?: string | null;
  ownerReply?: string | null;
  createdAt: string;
};

export type WorkshopDetail = Workshop & {
  images?: WorkshopImage[];
  reviews?: Review[];
  leadCount?: number;
};

export type WorkshopListResponse = { workshops: Workshop[]; total: number };

export type Lead = {
  id: number;
  workshopId: number;
  name: string;
  phone: string;
  email?: string | null;
  message?: string | null;
  serviceType?: string | null;
  status: string;
  createdAt: string;
};

export type MarketplaceStats = {
  totalWorkshops: number;
  verifiedWorkshops: number;
  totalReviews: number;
  totalLeads: number;
  citiesCount: number;
  avgRating: number;
};

export type ListWorkshopsParams = {
  city?: string;
  state?: string;
  neighborhood?: string;
  serviceType?: string;
  brand?: string;
  verified?: boolean;
  minRating?: number;
  lat?: number;
  lng?: number;
  radius?: number;
  plan?: string;
  limit?: number;
  offset?: number;
  search?: string;
  providerType?: string;
};

// ------- Query keys -------

export const getListWorkshopsQueryKey = (params?: ListWorkshopsParams) =>
  ["workshops", "list", params ?? {}] as const;

// ------- Hooks (mirror the old surface) -------

type AnyOpts<TData> = { query?: Partial<UseQueryOptions<TData, Error, TData, any>> };
type AnyMutOpts<TData, TVars> = { mutation?: Partial<UseMutationOptions<TData, Error, TVars>> };

export function useListWorkshops(
  params: ListWorkshopsParams = {},
  opts?: AnyOpts<WorkshopListResponse>,
) {
  return useQuery<WorkshopListResponse>({
    queryKey: getListWorkshopsQueryKey(params),
    queryFn: () => listWorkshops({ data: params }) as Promise<WorkshopListResponse>,
    staleTime: 30_000,
    ...(opts?.query as object | undefined),
  });
}

export function useListFeaturedWorkshops(
  params: { limit?: number } = {},
  opts?: AnyOpts<Workshop[]>,
) {
  return useQuery<Workshop[]>({
    queryKey: ["workshops", "featured", params],
    queryFn: () => listFeaturedWorkshops({ data: params }) as Promise<Workshop[]>,
    staleTime: 60_000,
    ...(opts?.query as object | undefined),
  });
}

export function useGetWorkshop(id?: number, opts?: AnyOpts<WorkshopDetail | null>) {
  return useQuery<WorkshopDetail | null>({
    queryKey: ["workshops", "byId", id],
    queryFn: () => getWorkshop({ data: { id: id! } }) as Promise<WorkshopDetail | null>,
    enabled: !!id,
    ...(opts?.query as object | undefined),
  });
}

export function useGetWorkshopBySlug(
  slug?: string,
  opts?: AnyOpts<WorkshopDetail | null>,
) {
  return useQuery<WorkshopDetail | null>({
    queryKey: ["workshops", "bySlug", slug],
    queryFn: () => getWorkshopBySlug({ data: { slug: slug! } }) as Promise<WorkshopDetail | null>,
    enabled: !!slug,
    ...(opts?.query as object | undefined),
  });
}

export function useGetMarketplaceStats(opts?: AnyOpts<MarketplaceStats>) {
  return useQuery<MarketplaceStats>({
    queryKey: ["marketplace", "stats"],
    queryFn: () => getMarketplaceStats() as Promise<MarketplaceStats>,
    staleTime: 60_000,
    ...(opts?.query as object | undefined),
  });
}

export function useListReviews(
  params: { workshopId: number; limit?: number; offset?: number },
  opts?: AnyOpts<Review[]>,
) {
  return useQuery<Review[]>({
    queryKey: ["reviews", params],
    queryFn: () => listReviews({ data: params }) as Promise<Review[]>,
    enabled: !!params.workshopId,
    ...(opts?.query as object | undefined),
  });
}

export function useCreateReview(opts?: AnyMutOpts<Review, { data: any } | any>) {
  const qc = useQueryClient();
  return useMutation<Review, Error, any>({
    mutationFn: async (vars: any) => {
      const payload = vars?.data ?? vars;
      return (await createReview({ data: payload })) as Review;
    },
    onSuccess: (_d, vars) => {
      const wid = (vars?.data?.workshopId ?? vars?.workshopId) as number | undefined;
      if (wid) qc.invalidateQueries({ queryKey: ["reviews", { workshopId: wid }] });
    },
    ...(opts?.mutation as object | undefined),
  });
}

export function useListLeads(
  params: { workshopId?: number; status?: string } = {},
  opts?: AnyOpts<Lead[]>,
) {
  return useQuery<Lead[]>({
    queryKey: ["leads", params],
    queryFn: () => listLeads({ data: params }) as Promise<Lead[]>,
    ...(opts?.query as object | undefined),
  });
}

export function useCreateWorkshop(opts?: AnyMutOpts<Workshop, any>) {
  const qc = useQueryClient();
  return useMutation<Workshop, Error, any>({
    mutationFn: async (vars: any) => {
      const payload = vars?.data ?? vars;
      return (await createWorkshop({ data: payload })) as Workshop;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workshops"] });
    },
    ...(opts?.mutation as object | undefined),
  });
}

// ------- Legacy stubs kept for backwards compatibility -------

export function setBaseUrl(_url: string | null) {}
export function setAuthTokenGetter(_g: any) {}
export type AuthTokenGetter = () => Promise<string | null> | string | null;

// ------- Acceleration -------

export type AccelerationTest = {
  id: number;
  vehicleId?: number | null;
  vehicleDisplay: string;
  timeSeconds: number;
  gpsAccuracy?: number | null;
  createdAt: string;
};

export type AccelerationRankingEntry = AccelerationTest & { position: number };

export function useGetAccelerationRanking(opts?: AnyOpts<AccelerationRankingEntry[]>) {
  return useQuery<AccelerationRankingEntry[]>({
    queryKey: ["acceleration", "ranking"],
    queryFn: () => getAccelerationRanking() as Promise<AccelerationRankingEntry[]>,
    staleTime: 30_000,
    ...(opts?.query as object | undefined),
  });
}

export function useListMyAccelerationTests(opts?: AnyOpts<AccelerationTest[]>) {
  return useQuery<AccelerationTest[]>({
    queryKey: ["acceleration", "mine"],
    queryFn: () => listMyAccelerationTests() as Promise<AccelerationTest[]>,
    ...(opts?.query as object | undefined),
  });
}

export function useCreateAccelerationTest(opts?: AnyMutOpts<AccelerationTest, any>) {
  const qc = useQueryClient();
  return useMutation<AccelerationTest, Error, any>({
    mutationFn: async (vars: any) => {
      const payload = vars?.data ?? vars;
      return (await createAccelerationTest({ data: payload })) as AccelerationTest;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["acceleration"] });
    },
    ...(opts?.mutation as object | undefined),
  });
}
