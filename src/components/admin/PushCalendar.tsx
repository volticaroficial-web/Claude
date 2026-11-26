/**
 * Calendário da Central de Push: mostra mensagens por dia com cores por
 * situação e permite criar/editar rascunhos e agendamentos num dia escolhido.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  listPushCampaigns, upsertPushCalendarCampaign, cancelPushCampaign, deletePushDraft,
} from "@/lib/push-campaigns.functions";

type Camp = {
  id: number; title: string; body: string; url: string | null; image_url: string | null;
  target_filter: any; status: string; scheduled_at: string | null; created_at: string; sent_at: string | null;
  sent_count: number; audience_count: number; click_count: number;
};

const STYLE: Record<string, { label: string; cls: string }> = {
  sent: { label: "Disparada", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40" },
  sending: { label: "Disparando", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40" },
  scheduled: { label: "Na fila", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40" },
  draft: { label: "Rascunho", cls: "bg-muted text-muted-foreground border-border" },
  failed: { label: "Falhou", cls: "bg-destructive/15 text-destructive border-destructive/40" },
  cancelled: { label: "Cancelada", cls: "bg-destructive/10 text-destructive border-destructive/30 line-through" },
};
const LEGEND = ["sent", "scheduled", "draft", "failed"];
const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const campDate = (c: Camp) => new Date(c.status === "sent" || c.status === "sending" ? c.sent_at ?? c.scheduled_at ?? c.created_at : c.scheduled_at ?? c.created_at);
const toLocalInput = (d: Date) => `${dayKey(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

type Form = { id?: number; title: string; body: string; url: string; image_url: string; audience: string; when: string };

export function PushCalendar() {
  const qc = useQueryClient();
  const fnList = useServerFn(listPushCampaigns);
  const fnUpsert = useServerFn(upsertPushCalendarCampaign);
  const fnCancel = useServerFn(cancelPushCampaign);
  const fnDelete = useServerFn(deletePushDraft);
  const q = useQuery({ queryKey: ["push-campaigns"], queryFn: () => fnList() as Promise<Camp[]> });

  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [day, setDay] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [view, setView] = useState<Camp | null>(null);

  const byDay = useMemo(() => {
    const m = new Map<string, Camp[]>();
    for (const c of q.data ?? []) {
      const k = dayKey(campDate(c));
      m.set(k, [...(m.get(k) ?? []), c]);
    }
    for (const v of m.values()) v.sort((a, b) => campDate(a).getTime() - campDate(b).getTime());
    return m;
  }, [q.data]);

  const cells = useMemo(() => {
    const start = new Date(month); start.setDate(1 - month.getDay());
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [month]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["push-campaigns"] });
  const save = useMutation({
    mutationFn: (mode: "draft" | "scheduled") => {
      const f = form!;
      const target_filter = f.audience === "all" ? { audience: "all" } : { audience: "profile_type", types: [f.audience] };
      return fnUpsert({ data: { id: f.id, mode, title: f.title, body: f.body, url: f.url || null, image_url: f.image_url || null, target_filter: target_filter as any, scheduled_at: new Date(f.when).toISOString() } });
    },
    onSuccess: (_r, mode) => { toast.success(mode === "draft" ? "Rascunho salvo" : "Mensagem na fila"); setForm(null); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar"),
  });
  const cancel = useMutation({ mutationFn: (id: number) => fnCancel({ data: { id } }), onSuccess: () => { toast.success("Agendamento cancelado"); setView(null); invalidate(); } });
  const del = useMutation({ mutationFn: (id: number) => fnDelete({ data: { id } }), onSuccess: () => { toast.success("Rascunho excluído"); setView(null); invalidate(); } });

  function newOn(k: string) {
    const d = new Date(`${k}T10:00`);
    if (d.getTime() < Date.now()) { const n = new Date(Date.now() + 15 * 60_000); d.setHours(n.getHours(), n.getMinutes()); }
    setForm({ title: "", body: "", url: "", image_url: "", audience: "all", when: toLocalInput(d) });
  }
  function edit(c: Camp) {
    const tf = c.target_filter ?? {};
    setView(null);
    setForm({ id: c.id, title: c.title, body: c.body, url: c.url ?? "", image_url: c.image_url ?? "", audience: tf.audience === "profile_type" && tf.types?.[0] ? tf.types[0] : "all", when: toLocalInput(campDate(c)) });
  }

  const today = dayKey(new Date());
  const monthLabel = month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const dayItems = day ? byDay.get(day) ?? [] : [];
  const monthDays = cells.filter((d) => d.getMonth() === month.getMonth());

  const Chip = ({ c }: { c: Camp }) => (
    <button type="button" onClick={(e) => { e.stopPropagation(); setView(c); }}
      className={cn("w-full truncate rounded border px-1.5 py-0.5 text-left text-[11px]", (STYLE[c.status] ?? STYLE.draft).cls)}>
      {campDate(c).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} {c.title}
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" aria-label="Mês anterior" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></Button>
          <Button size="icon" variant="outline" aria-label="Próximo mês" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}>Hoje</Button>
          <h3 className="ml-2 text-base font-semibold capitalize">{monthLabel}</h3>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {LEGEND.map((s) => <span key={s} className={cn("rounded border px-2 py-0.5", STYLE[s].cls)}>{STYLE[s].label}</span>)}
        </div>
      </div>

      {q.isLoading ? <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div> : (
        <>
          {/* Computador/tablet: grade mensal */}
          <div className="hidden md:grid grid-cols-7 overflow-hidden rounded-lg border">
            {WEEK.map((w) => <div key={w} className="border-b bg-muted/50 py-1.5 text-center text-xs font-medium">{w}</div>)}
            {cells.map((d) => {
              const k = dayKey(d); const items = byDay.get(k) ?? [];
              return (
                <div key={k} role="button" tabIndex={0} onClick={() => setDay(k)} onKeyDown={(e) => e.key === "Enter" && setDay(k)}
                  className={cn("min-h-24 cursor-pointer border-b border-r p-1 space-y-1 hover:bg-accent/40", d.getMonth() !== month.getMonth() && "opacity-40")}>
                  <div className={cn("text-xs font-medium", k === today && "inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground")}>{d.getDate()}</div>
                  {items.slice(0, 3).map((c) => <Chip key={c.id} c={c} />)}
                  {items.length > 3 && <div className="text-[11px] text-muted-foreground">+{items.length - 3} mais</div>}
                </div>
              );
            })}
          </div>
          {/* Celular: lista por dia */}
          <div className="md:hidden space-y-2">
            {monthDays.map((d) => {
              const k = dayKey(d); const items = byDay.get(k) ?? [];
              return (
                <Card key={k} onClick={() => setDay(k)} className={cn(k === today && "border-primary")}>
                  <CardContent className="p-3 space-y-1.5">
                    <div className="text-sm font-medium capitalize">{d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" })}</div>
                    {items.length ? items.map((c) => <Chip key={c.id} c={c} />) : <div className="text-xs text-muted-foreground">Toque para criar mensagem</div>}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Dia selecionado */}
      <Dialog open={!!day && !form && !view} onOpenChange={(o) => !o && setDay(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle className="capitalize">{day && new Date(`${day}T12:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            {dayItems.length ? dayItems.map((c) => <Chip key={c.id} c={c} />) : <p className="text-sm text-muted-foreground">Nenhuma mensagem neste dia.</p>}
          </div>
          <DialogFooter><Button onClick={() => day && newOn(day)}><Plus className="mr-1 h-4 w-4" />Nova mensagem neste dia</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detalhes */}
      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent>
          {view && (<>
            <DialogHeader><DialogTitle>{view.title}</DialogTitle></DialogHeader>
            <div className="space-y-2 text-sm">
              <span className={cn("inline-block rounded border px-2 py-0.5 text-xs", (STYLE[view.status] ?? STYLE.draft).cls)}>{(STYLE[view.status] ?? STYLE.draft).label}</span>
              <p>{view.body}</p>
              <p className="text-muted-foreground">{campDate(view).toLocaleString("pt-BR")}</p>
              {(view.status === "sent" || view.status === "sending") && <p>Enviadas: {view.sent_count} de {view.audience_count} · Cliques: {view.click_count}</p>}
              {view.url && <p className="truncate text-muted-foreground">Link: {view.url}</p>}
            </div>
            <DialogFooter className="gap-2">
              {view.status === "scheduled" && <Button variant="destructive" onClick={() => cancel.mutate(view.id)} disabled={cancel.isPending}>Cancelar envio</Button>}
              {view.status === "draft" && <Button variant="destructive" onClick={() => del.mutate(view.id)} disabled={del.isPending}>Excluir</Button>}
              {["draft", "scheduled", "cancelled"].includes(view.status) && <Button onClick={() => edit(view)}>Editar</Button>}
            </DialogFooter>
          </>)}
        </DialogContent>
      </Dialog>

      {/* Formulário */}
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {form && (<>
            <DialogHeader><DialogTitle>{form.id ? "Editar mensagem" : "Nova mensagem"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Título</Label><Input maxLength={65} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
              <div><Label>Mensagem</Label>
                <textarea maxLength={240} rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>
              <div><Label>Link (opcional)</Label><Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="/classificados" /></div>
              <div><Label>Imagem (opcional)</Label><Input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://..." /></div>
              <div><Label>Público</Label>
                <Select value={form.audience} onValueChange={(v) => setForm({ ...form, audience: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os usuários</SelectItem>
                    <SelectItem value="workshop">Oficinas</SelectItem>
                    <SelectItem value="charging_station">Eletropostos</SelectItem>
                    <SelectItem value="garage">Donos de veículo (garagem)</SelectItem>
                  </SelectContent>
                </Select></div>
              <div><Label>Data e horário</Label><Input type="datetime-local" value={form.when} onChange={(e) => setForm({ ...form, when: e.target.value })} /></div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" disabled={!form.title.trim() || !form.body.trim() || save.isPending} onClick={() => save.mutate("draft")}>Salvar rascunho</Button>
              <Button disabled={!form.title.trim() || !form.body.trim() || save.isPending} onClick={() => save.mutate("scheduled")}>
                {save.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Agendar
              </Button>
            </DialogFooter>
          </>)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
