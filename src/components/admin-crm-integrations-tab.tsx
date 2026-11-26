import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search, Send, Save, History, Zap, CheckCircle2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  listCrmIntegrations,
  adminUpdateCrmIntegration,
  adminSendCrmTestEmail,
  adminGetCrmLog,
  type AdminCrmRow,
} from "@/lib/crm-integration-admin.functions";

export default function AdminCrmIntegrationsTab() {
  const { toast } = useToast();
  const load = useServerFn(listCrmIntegrations);
  const save = useServerFn(adminUpdateCrmIntegration);
  const test = useServerFn(adminSendCrmTestEmail);
  const loadLog = useServerFn(adminGetCrmLog);

  const [rows, setRows] = useState<AdminCrmRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [onlyEnabled, setOnlyEnabled] = useState(false);
  const [editing, setEditing] = useState<AdminCrmRow | null>(null);
  const [editEmail, setEditEmail] = useState("");
  const [editEnabled, setEditEnabled] = useState(false);
  const [editProvider, setEditProvider] = useState("");
  const [editNotify, setEditNotify] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState<AdminCrmRow | null>(null);
  const [logRows, setLogRows] = useState<any[]>([]);
  const [logLoading, setLogLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const res = await load({ data: { q: q || undefined, onlyEnabled } });
      setRows(res.items);
    } catch (e) {
      toast({ title: "Erro ao carregar", description: e instanceof Error ? e.message : "", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, [onlyEnabled]);

  function openEdit(row: AdminCrmRow) {
    setEditing(row);
    setEditEmail(row.lead_email ?? "");
    setEditEnabled(row.enabled);
    setEditProvider(row.provider_hint ?? "");
    setEditNotify(true);
  }

  async function handleSave() {
    if (!editing) return;
    setSaving(true);
    try {
      await save({
        data: {
          user_id: editing.user_id,
          enabled: editEnabled,
          lead_email: editEmail || null,
          provider_hint: editProvider || null,
          notifyUser: editNotify,
        },
      });
      toast({ title: "Integração atualizada", description: editNotify ? "Usuário foi notificado por e-mail." : "Usuário não foi notificado." });
      setEditing(null);
      await refresh();
    } catch (e) {
      toast({ title: "Falha ao salvar", description: e instanceof Error ? e.message : "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleTest(row: AdminCrmRow) {
    if (!row.lead_email) {
      toast({ title: "Sem e-mail configurado", variant: "destructive" });
      return;
    }
    setTesting(row.user_id);
    try {
      const res = await test({ data: { user_id: row.user_id } });
      toast({ title: "Teste enviado", description: `Para ${res.sentTo}` });
    } catch (e) {
      toast({ title: "Falha no teste", description: e instanceof Error ? e.message : "", variant: "destructive" });
    } finally {
      setTesting(null);
    }
  }

  async function openLog(row: AdminCrmRow) {
    setLogOpen(row);
    setLogLoading(true);
    try {
      const res = await loadLog({ data: { user_id: row.user_id, limit: 50 } });
      setLogRows(res.items);
    } catch (e) {
      console.error(e);
    } finally {
      setLogLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 w-9 h-9 rounded-xl bg-primary/10 text-primary justify-center">
          <Zap className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-bold text-lg">Integrações CRM</h2>
          <p className="text-xs text-muted-foreground">Monitorar e ajustar integrações por e-mail configuradas pelos usuários.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por e-mail, nome ou CRM..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && refresh()}
            className="pl-9"
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={onlyEnabled} onCheckedChange={setOnlyEnabled} />
          Apenas ativas
        </label>
        <Button variant="outline" size="sm" onClick={refresh}>Atualizar</Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
      ) : rows.length === 0 ? (
        <div className="bg-muted/40 border border-border rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nenhum usuário configurou integração CRM ainda.
        </div>
      ) : (
        <div className="border border-border rounded-2xl overflow-hidden divide-y divide-border">
          {rows.map((r) => (
            <div key={r.user_id} className="p-3 flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-sm">{r.user_name || r.user_email || r.user_id.slice(0, 8)}</span>
                  {r.enabled
                    ? <Badge className="bg-green-100 text-green-700 border-green-200">Ativa</Badge>
                    : <Badge variant="outline">Inativa</Badge>}
                  {r.provider_hint && <Badge variant="outline">{r.provider_hint}</Badge>}
                  {r.updated_by_admin && <Badge className="bg-amber-100 text-amber-800 border-amber-200">Alterado pelo suporte</Badge>}
                </div>
                <div className="text-xs text-muted-foreground mt-1 truncate">
                  {r.user_email ?? "—"} · CRM: <span className="font-mono">{r.lead_email ?? "não configurado"}</span>
                </div>
                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-3 flex-wrap">
                  <span><CheckCircle2 className="inline w-3 h-3 text-green-600 mr-0.5" />{r.total_sent} enviados</span>
                  {r.total_failed > 0 && <span><AlertTriangle className="inline w-3 h-3 text-red-600 mr-0.5" />{r.total_failed} falhas</span>}
                  {r.last_sent_at && <span>Último: {new Date(r.last_sent_at).toLocaleString("pt-BR")}</span>}
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => openEdit(r)}><Save className="w-3.5 h-3.5 mr-1" />Editar</Button>
                <Button size="sm" variant="outline" disabled={testing === r.user_id || !r.lead_email} onClick={() => handleTest(r)}>
                  {testing === r.user_id ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Send className="w-3.5 h-3.5 mr-1" />}
                  Testar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => openLog(r)}><History className="w-3.5 h-3.5 mr-1" />Log</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar integração CRM</DialogTitle>
            <DialogDescription>
              {editing?.user_email || editing?.user_id}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border">
              <div className="text-sm font-medium">Ativa</div>
              <Switch checked={editEnabled} onCheckedChange={setEditEnabled} />
            </div>
            <div>
              <Label>E-mail do CRM</Label>
              <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>CRM (opcional)</Label>
              <Input value={editProvider} onChange={(e) => setEditProvider(e.target.value)} placeholder="revenda_mais, autoforce..." className="mt-1" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={editNotify} onCheckedChange={setEditNotify} />
              Notificar usuário por e-mail sobre esta alteração
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!logOpen} onOpenChange={(o) => !o && setLogOpen(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Histórico de leads — {logOpen?.user_email || logOpen?.user_id}</DialogTitle>
          </DialogHeader>
          {logLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin" /></div>
          ) : logRows.length === 0 ? (
            <div className="text-center text-sm text-muted-foreground py-8">Sem envios registrados.</div>
          ) : (
            <div className="max-h-[60vh] overflow-y-auto divide-y divide-border border rounded-lg">
              {logRows.map((r: any) => (
                <div key={r.id} className="p-3 text-sm">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    {r.status === "sent" && <Badge className="bg-green-100 text-green-700 border-green-200">enviado</Badge>}
                    {r.status === "failed" && <Badge className="bg-red-100 text-red-700 border-red-200">falha</Badge>}
                    {r.status === "test" && <Badge className="bg-amber-100 text-amber-800 border-amber-200">teste</Badge>}
                    {r.status === "suppressed" && <Badge variant="outline">bloqueado</Badge>}
                    <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">para {r.recipient_email}{r.buyer_email ? ` · comprador: ${r.buyer_email}` : ""}</div>
                  {r.subject && <div className="text-xs mt-0.5">{r.subject}</div>}
                  {r.error && <div className="text-xs text-red-600 mt-1">{r.error}</div>}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}