import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Mail, Send, CheckCircle2, AlertTriangle, Zap, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  getMyCrmIntegration,
  updateMyCrmIntegration,
  sendCrmTestEmail,
  getMyCrmLog,
  type CrmIntegration,
  type CrmStats,
  type CrmLogRow,
} from "@/lib/crm-integration.functions";

const PROVIDER_HINTS = [
  { value: "", label: "Selecione (opcional)" },
  { value: "revenda_mais", label: "Revenda Mais" },
  { value: "autoforce", label: "AutoForce" },
  { value: "boom_sistemas", label: "Boom Sistemas" },
  { value: "syonet", label: "Syonet" },
  { value: "outro", label: "Outro CRM (genérico)" },
];

export default function CrmIntegrationCard() {
  const { toast } = useToast();
  const load = useServerFn(getMyCrmIntegration);
  const save = useServerFn(updateMyCrmIntegration);
  const test = useServerFn(sendCrmTestEmail);
  const loadLog = useServerFn(getMyCrmLog);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [email, setEmail] = useState("");
  const [providerHint, setProviderHint] = useState("");
  const [stats, setStats] = useState<CrmStats | null>(null);
  const [integ, setInteg] = useState<CrmIntegration | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [log, setLog] = useState<CrmLogRow[]>([]);
  const [logLoading, setLogLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const res = await load();
      setInteg(res.integration);
      setStats(res.stats);
      setEnabled(res.integration?.enabled ?? false);
      setEmail(res.integration?.lead_email ?? "");
      setProviderHint(res.integration?.provider_hint ?? "");
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await save({ data: { enabled, lead_email: email || null, provider_hint: providerHint || null } });
      toast({ title: "Integração salva", description: enabled ? "Novos leads serão espelhados para o seu CRM." : "Integração desativada." });
      await refresh();
    } catch (e) {
      toast({ title: "Erro ao salvar", description: e instanceof Error ? e.message : "Tente novamente.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    if (!email) {
      toast({ title: "Configure um e-mail antes", description: "Informe e salve o e-mail do CRM primeiro.", variant: "destructive" });
      return;
    }
    setTesting(true);
    try {
      const res = await test();
      toast({ title: "E-mail de teste enviado", description: `Enviado para ${res.sentTo}. Verifique se o lead apareceu no seu CRM.` });
      await refresh();
    } catch (e) {
      toast({ title: "Falha no teste", description: e instanceof Error ? e.message : "Tente novamente.", variant: "destructive" });
    } finally {
      setTesting(false);
    }
  }

  async function toggleLog() {
    if (!showLog) {
      setLogLoading(true);
      try {
        const res = await loadLog({ data: { limit: 20 } });
        setLog(res.items);
      } catch (e) {
        console.error(e);
      } finally {
        setLogLoading(false);
      }
    }
    setShowLog((v) => !v);
  }

  const emailValid = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const dirty =
    (integ?.enabled ?? false) !== enabled ||
    (integ?.lead_email ?? "") !== email ||
    (integ?.provider_hint ?? "") !== providerHint;

  return (
    <div className="bg-card border border-border rounded-2xl p-5 mb-6">
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="fluid-base font-bold flex items-center gap-2">
              Integração CRM por e-mail
              {enabled ? (
                <Badge className="bg-green-100 text-green-700 border-green-200">Ativa</Badge>
              ) : (
                <Badge variant="outline">Inativa</Badge>
              )}
            </h2>
            <p className="text-xs text-muted-foreground">
              Espelha automaticamente cada nova mensagem de comprador para o e-mail de captação do seu CRM (Revenda Mais, AutoForce, Syonet, etc.).
            </p>
          </div>
        </div>
        {stats && (stats.total_sent > 0 || stats.total_failed > 0) && (
          <div className="text-xs text-muted-foreground text-right">
            <div><CheckCircle2 className="inline w-3.5 h-3.5 text-green-600 mr-1" />{stats.total_sent} enviados</div>
            {stats.total_failed > 0 && (
              <div><AlertTriangle className="inline w-3.5 h-3.5 text-red-600 mr-1" />{stats.total_failed} falhas</div>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-muted/40 border border-border">
            <div>
              <div className="text-sm font-medium">Ativar integração</div>
              <div className="text-xs text-muted-foreground">Encaminha leads assim que uma nova mensagem chega.</div>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>

          <div>
            <Label htmlFor="crm-email" className="text-sm">E-mail de captação do CRM</Label>
            <div className="mt-1 relative">
              <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="crm-email"
                type="email"
                placeholder="leads@seudominio.crm-parceiro.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
                autoComplete="off"
              />
            </div>
            {!emailValid && (
              <p className="text-xs text-red-600 mt-1">E-mail em formato inválido.</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Cole aqui exatamente o endereço que o seu CRM fornece para captação de leads por e-mail.
            </p>
          </div>

          <div>
            <Label htmlFor="crm-provider" className="text-sm">CRM utilizado (opcional)</Label>
            <select
              id="crm-provider"
              value={providerHint}
              onChange={(e) => setProviderHint(e.target.value)}
              className="mt-1 w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {PROVIDER_HINTS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={handleSave} disabled={saving || !emailValid || !dirty} className="min-w-[140px]">
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Salvar
            </Button>
            <Button variant="outline" onClick={handleTest} disabled={testing || !integ?.lead_email}>
              {testing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              Enviar e-mail de teste
            </Button>
            <Button variant="ghost" onClick={toggleLog}>
              <History className="w-4 h-4 mr-2" />
              {showLog ? "Ocultar histórico" : "Ver histórico"}
            </Button>
          </div>

          {integ?.updated_by_admin && (
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
              A última alteração desta integração foi feita pelo suporte VoltiCar.
            </div>
          )}

          {showLog && (
            <div className="border border-border rounded-xl overflow-hidden">
              {logLoading ? (
                <div className="p-6 flex justify-center"><Loader2 className="w-4 h-4 animate-spin" /></div>
              ) : log.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">Nenhum lead encaminhado ainda.</div>
              ) : (
                <div className="divide-y divide-border">
                  {log.map((r) => (
                    <div key={r.id} className="p-3 flex items-start justify-between gap-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          {r.status === "sent" && <Badge className="bg-green-100 text-green-700 border-green-200">enviado</Badge>}
                          {r.status === "failed" && <Badge className="bg-red-100 text-red-700 border-red-200">falha</Badge>}
                          {r.status === "test" && <Badge className="bg-amber-100 text-amber-800 border-amber-200">teste</Badge>}
                          {r.status === "suppressed" && <Badge variant="outline">bloqueado</Badge>}
                          <span className="text-xs text-muted-foreground">
                            {new Date(r.created_at).toLocaleString("pt-BR")}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground truncate">para {r.recipient_email}</div>
                        {r.subject && <div className="text-xs truncate">{r.subject}</div>}
                        {r.error && <div className="text-xs text-red-600 mt-1 line-clamp-2">{r.error}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}