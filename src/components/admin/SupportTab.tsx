import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Check, Trash2, Plus, Save } from "lucide-react";

interface Goal {
  id: string;
  title: string;
  description: string | null;
  target_amount: number;
  current_amount: number;
  sort_order: number;
  active: boolean;
}
interface Supporter {
  id: string;
  display_name: string;
  message: string | null;
  amount: number | null;
  anonymous: boolean;
  approved: boolean;
  contact: string | null;
  created_at: string;
}

function brl(n: number) {
  return Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function SupportTab() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [supps, setSupps] = useState<Supporter[]>([]);
  const [newGoal, setNewGoal] = useState({ title: "", description: "", target_amount: "" });

  async function load() {
    const { data: g } = await (supabase as any).from("funding_goals").select("*").order("sort_order");
    const { data: s } = await (supabase as any).from("supporters").select("*").order("created_at", { ascending: false });
    setGoals((g ?? []).map((x: any) => ({ ...x, target_amount: Number(x.target_amount), current_amount: Number(x.current_amount) })));
    setSupps(s ?? []);
  }
  useEffect(() => { load(); }, []);

  async function updateGoal(id: string, patch: Partial<Goal>) {
    const { error } = await (supabase as any).from("funding_goals").update(patch).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Salvo"); load(); }
  }
  async function deleteGoal(id: string) {
    if (!confirm("Excluir meta?")) return;
    await (supabase as any).from("funding_goals").delete().eq("id", id);
    load();
  }
  async function addGoal() {
    const target = parseFloat(newGoal.target_amount);
    if (!newGoal.title.trim() || !Number.isFinite(target) || target <= 0) {
      toast.error("Título e valor são obrigatórios");
      return;
    }
    await (supabase as any).from("funding_goals").insert({
      title: newGoal.title.trim(),
      description: newGoal.description.trim() || null,
      target_amount: target,
      sort_order: goals.length + 1,
    });
    setNewGoal({ title: "", description: "", target_amount: "" });
    load();
  }

  async function approve(id: string) {
    await (supabase as any).from("supporters").update({ approved: true }).eq("id", id);
    load();
  }
  async function delSupp(id: string) {
    if (!confirm("Excluir apoiador?")) return;
    await (supabase as any).from("supporters").delete().eq("id", id);
    load();
  }

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-lg font-bold mb-3">Metas de financiamento</h2>
        <div className="space-y-3">
          {goals.map((g) => {
            const pct = Math.min(100, Math.round((g.current_amount / g.target_amount) * 100));
            return (
            <Card key={g.id} className="p-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <input className="px-3 py-2 rounded-md border text-sm" defaultValue={g.title}
                  onBlur={(e) => e.target.value !== g.title && updateGoal(g.id, { title: e.target.value })} />
                <div className="flex gap-2 items-center">
                  <input type="number" step="0.01" className="flex-1 px-3 py-2 rounded-md border text-sm"
                    defaultValue={g.current_amount}
                    onBlur={(e) => Number(e.target.value) !== g.current_amount && updateGoal(g.id, { current_amount: Number(e.target.value) as any })} />
                  <span className="text-xs text-muted-foreground self-center whitespace-nowrap">/ {brl(g.target_amount)}</span>
                </div>
                <input className="px-3 py-2 rounded-md border text-sm sm:col-span-2" defaultValue={g.description ?? ""}
                  placeholder="Descrição"
                  onBlur={(e) => e.target.value !== (g.description ?? "") && updateGoal(g.id, { description: e.target.value || null })} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono text-muted-foreground mr-1">{pct}%</span>
                <Button variant="outline" size="sm" onClick={() => updateGoal(g.id, { current_amount: (g.current_amount + 10) as any })}>+ R$ 10</Button>
                <Button variant="outline" size="sm" onClick={() => updateGoal(g.id, { current_amount: (g.current_amount + 50) as any })}>+ R$ 50</Button>
                <Button variant="outline" size="sm" onClick={() => updateGoal(g.id, { current_amount: (g.current_amount + 100) as any })}>+ R$ 100</Button>
                <Button variant="ghost" size="sm" onClick={() => {
                  const v = prompt("Definir valor exato (R$):", String(g.current_amount));
                  if (v === null) return;
                  const n = Number(v.replace(",", "."));
                  if (Number.isFinite(n) && n >= 0) updateGoal(g.id, { current_amount: n as any });
                }}>Definir valor…</Button>
                <div className="flex-1" />
                <label className="text-xs flex items-center gap-2">
                  <input type="checkbox" defaultChecked={g.active} onChange={(e) => updateGoal(g.id, { active: e.target.checked })} />
                  Ativa
                </label>
                <Button variant="ghost" size="sm" onClick={() => deleteGoal(g.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground mt-2">
                💡 Pagamentos PIX aprovados somam automaticamente. Use os botões acima para ajustes manuais (ex.: apoios externos).
              </p>
            </Card>
            );
          })}

          <Card className="p-4 bg-muted/30">
            <div className="grid sm:grid-cols-3 gap-2">
              <input className="px-3 py-2 rounded-md border text-sm" placeholder="Nova meta (título)"
                value={newGoal.title} onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })} />
              <input className="px-3 py-2 rounded-md border text-sm" placeholder="Descrição"
                value={newGoal.description} onChange={(e) => setNewGoal({ ...newGoal, description: e.target.value })} />
              <input type="number" className="px-3 py-2 rounded-md border text-sm" placeholder="Valor alvo (R$)"
                value={newGoal.target_amount} onChange={(e) => setNewGoal({ ...newGoal, target_amount: e.target.value })} />
            </div>
            <Button size="sm" className="mt-2" onClick={addGoal}><Plus className="w-4 h-4 mr-1" />Adicionar meta</Button>
          </Card>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-3">Apoiadores ({supps.filter(s => !s.approved).length} pendentes)</h2>
        <div className="space-y-2">
          {supps.length === 0 && <p className="text-sm text-muted-foreground">Nenhum apoiador ainda.</p>}
          {supps.map((s) => (
            <Card key={s.id} className={`p-3 ${s.approved ? "" : "border-amber-400 bg-amber-50/40"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{s.display_name} {s.anonymous && <span className="text-xs text-muted-foreground">(anônimo)</span>}</div>
                  {s.message && <div className="text-xs italic text-muted-foreground">"{s.message}"</div>}
                  {s.contact && <div className="text-xs text-muted-foreground">📩 {s.contact}</div>}
                  <div className="text-[11px] text-muted-foreground mt-0.5">{new Date(s.created_at).toLocaleString("pt-BR")}</div>
                </div>
                <div className="flex gap-1 shrink-0">
                  {!s.approved && (
                    <Button size="sm" variant="outline" onClick={() => approve(s.id)}>
                      <Check className="w-4 h-4" />
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => delSupp(s.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
