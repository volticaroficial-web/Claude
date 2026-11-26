import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getAllListingStats, getViewMultiplierAdmin, setViewMultiplierAdmin } from "@/lib/listing-stats.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, Eye, MousePointerClick, Save, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Row = {
  listing_id: string;
  title: string | null;
  permalink: string | null;
  owner_email: string | null;
  real_views: number;
  views: number;
  clicks: number;
  clicks_by_type: Record<string, number>;
  last_view_at: string | null;
};

export default function AdminListingStatsTab() {
  const load = useServerFn(getAllListingStats);
  const loadMult = useServerFn(getViewMultiplierAdmin);
  const saveMult = useServerFn(setViewMultiplierAdmin);
  const { toast } = useToast();

  const [rows, setRows] = useState<Row[] | null>(null);
  const [multiplier, setMultiplier] = useState<number>(5);
  const [draft, setDraft] = useState<string>("5");
  const [saving, setSaving] = useState(false);

  async function refresh() {
    setRows(null);
    const [r, m] = await Promise.all([load(), loadMult()]);
    setRows(r.items);
    setMultiplier(r.multiplier);
    setDraft(String(m.multiplier));
  }

  useEffect(() => { refresh().catch(() => setRows([])); }, []);

  async function handleSave() {
    const n = Number(draft);
    if (!Number.isFinite(n) || n < 1 || n > 100) {
      toast({ title: "Valor inválido", description: "Use um número entre 1 e 100.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const r = await saveMult({ data: { multiplier: n } });
      setMultiplier(r.multiplier);
      toast({ title: "Multiplicador salvo", description: `Agora cada visualização real conta como ${r.multiplier}× para o anunciante.` });
      refresh();
    } catch (e: any) {
      toast({ title: "Erro ao salvar", description: e?.message ?? "Falha desconhecida", variant: "destructive" });
    } finally { setSaving(false); }
  }

  const totalReal = (rows ?? []).reduce((a, b) => a + b.real_views, 0);
  const totalDisplay = (rows ?? []).reduce((a, b) => a + b.views, 0);
  const totalClicks = (rows ?? []).reduce((a, b) => a + b.clicks, 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Eye className="w-5 h-5 text-primary" /> Multiplicador de visualizações</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Configuração <strong>interna</strong> — o valor mostrado ao anunciante é <code>views_reais × multiplicador</code>. O anunciante NUNCA vê o valor real nem o multiplicador. E-mails automáticos são enviados a cada dezena de views <strong>reais</strong>, mas comunicam o valor multiplicado para motivar.
          </p>
          <div className="flex items-end gap-3">
            <div className="w-32">
              <Label htmlFor="mult">Multiplicador (1–100)</Label>
              <Input id="mult" type="number" min={1} max={100} value={draft} onChange={(e) => setDraft(e.target.value)} />
            </div>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />} Salvar
            </Button>
            <div className="ml-auto text-right">
              <div className="text-xs text-muted-foreground">Atual</div>
              <div className="text-xl font-bold text-primary">{multiplier}×</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Views reais (total)</div><div className="text-2xl font-bold">{totalReal.toLocaleString("pt-BR")}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Views exibidas (× {multiplier})</div><div className="text-2xl font-bold text-primary">{totalDisplay.toLocaleString("pt-BR")}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Cliques totais</div><div className="text-2xl font-bold text-emerald-600">{totalClicks.toLocaleString("pt-BR")}</div></CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MousePointerClick className="w-4 h-4 text-primary" /> Top anúncios por visualização
          </CardTitle>
        </CardHeader>
        <CardContent>
          {rows === null ? (
            <div className="flex items-center justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma visualização registrada ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-border">
                    <th className="py-2 pr-3">Anúncio</th>
                    <th className="py-2 pr-3">Dono</th>
                    <th className="py-2 pr-3 text-right">Real</th>
                    <th className="py-2 pr-3 text-right">Exibido</th>
                    <th className="py-2 pr-3 text-right">Cliques</th>
                    <th className="py-2 pr-3">Detalhes</th>
                    <th className="py-2 pr-3">Última</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.listing_id} className="border-b border-border/60 hover:bg-muted/30">
                      <td className="py-2 pr-3 max-w-[240px]">
                        <div className="flex items-center gap-2">
                          <span className="truncate">{r.title ?? `#${r.listing_id}`}</span>
                          {r.permalink && <a href={r.permalink} target="_blank" rel="noreferrer" className="text-primary shrink-0"><ExternalLink className="w-3.5 h-3.5" /></a>}
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground truncate max-w-[180px]">{r.owner_email ?? "—"}</td>
                      <td className="py-2 pr-3 text-right font-mono">{r.real_views.toLocaleString("pt-BR")}</td>
                      <td className="py-2 pr-3 text-right font-mono text-primary font-semibold">{r.views.toLocaleString("pt-BR")}</td>
                      <td className="py-2 pr-3 text-right font-mono text-emerald-600">{r.clicks.toLocaleString("pt-BR")}</td>
                      <td className="py-2 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(r.clicks_by_type).map(([k, v]) => (
                            <Badge key={k} variant="outline" className="text-[10px]">{k}: {v}</Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-xs text-muted-foreground">{r.last_view_at ? new Date(r.last_view_at).toLocaleString("pt-BR") : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}