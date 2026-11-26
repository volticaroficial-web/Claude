import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { Target, CheckCircle2 } from "lucide-react";

interface Goal {
  id: string;
  title: string;
  description: string | null;
  target_amount: number;
  current_amount: number;
}

function brl(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function FundingGoalsList() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    (supabase as any)
      .from("funding_goals")
      .select("id,title,description,target_amount,current_amount")
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .then(({ data }: any) => {
        setGoals(
          (data ?? []).map((g: any) => ({
            ...g,
            target_amount: Number(g.target_amount),
            current_amount: Number(g.current_amount),
          })),
        );
        setLoading(false);
      });
  }

  useEffect(() => {
    load();
    window.addEventListener("volticar:donation-confirmed", load);
    return () => window.removeEventListener("volticar:donation-confirmed", load);
  }, []);

  if (loading) return <div className="h-32 rounded-2xl bg-muted animate-pulse" />;
  if (goals.length === 0) return null;

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-1">
        <Target className="w-4 h-4 text-emerald-600" />
        <h3 className="font-bold text-base">Metas atuais</h3>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Cada contribuição nos aproxima de entregar funcionalidades concretas.
      </p>
      <div className="space-y-4">
        {goals.map((g) => {
          const pct = Math.min(100, Math.round((g.current_amount / g.target_amount) * 100));
          const done = pct >= 100;
          return (
            <div key={g.id}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  {done && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  <span className="font-medium text-sm truncate">{g.title}</span>
                </div>
                <span className="text-xs font-mono text-muted-foreground shrink-0">
                  {brl(g.current_amount)} / {brl(g.target_amount)}
                </span>
              </div>
              <Progress value={pct} className="h-2" />
              {g.description && (
                <p className="text-xs text-muted-foreground mt-1.5">{g.description}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
