/**
 * Cartão de downloads do app: medição interna de primeiras aberturas por
 * aparelho (Android e iOS). Complementa os números oficiais das lojas.
 */
import { useQuery } from "@tanstack/react-query";
import { Smartphone, Apple, Bot, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import { getAppInstallStats } from "@/lib/app-install.functions";

export default function AppInstallsCard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "app-installs"],
    queryFn: () => getAppInstallStats(),
    refetchInterval: 120000,
  });

  if (error) return null;

  const stat = (label: string, value: number | string, Icon: React.ComponentType<{ className?: string }>, cls = "text-primary") => (
    <div className="rounded-lg border bg-card p-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${cls}`} />
      </div>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Smartphone className="h-4 w-4 text-primary" />
          Downloads do app (medição própria)
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Conta a primeira abertura de cada aparelho. Os números oficiais ficam no Google Play Console
          e no App Store Connect — aqui você acompanha em tempo real.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {stat("Total", isLoading ? "…" : (data?.total ?? 0), Smartphone)}
          {stat("Android", isLoading ? "…" : (data?.android ?? 0), Bot, "text-green-600")}
          {stat("iPhone", isLoading ? "…" : (data?.ios ?? 0), Apple, "text-slate-600")}
          {stat("Últimos 7 dias", isLoading ? "…" : (data?.last7 ?? 0), TrendingUp, "text-blue-600")}
          {stat("Ativos em 30 dias", isLoading ? "…" : (data?.activeLast30 ?? 0), TrendingUp, "text-emerald-600")}
        </div>
        {!!data?.daily?.length && (
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} tickFormatter={(d: string) => d.slice(5)} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={28} />
                <Tooltip labelFormatter={(d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR")} />
                <Area type="monotone" dataKey="installs" name="Instalações" stroke="#22c55e" fill="#22c55e33" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
