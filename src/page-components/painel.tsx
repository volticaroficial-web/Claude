import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-fetch";
import { providerMeta } from "@/lib/provider-types";
import { openMpCheckoutModal } from "@/lib/mp-checkout";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useListLeads, useListReviews, useGetWorkshop } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReviewStars } from "@/components/review-stars";
import { useToast } from "@/hooks/use-toast";
import { HorarioSelector, defaultHorario, horarioToString, type HorarioValue } from "@/components/horario-selector";
import { useServerFn } from "@tanstack/react-start";
import { listMyDrafts, deleteDraft } from "@/lib/drafts.functions";
import { FileText, Trash } from "lucide-react";
import WorkshopQuotesTab from "@/page-components/workshop-quotes-tab";
import { ImageUpload } from "@/components/image-upload";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import {
  Users, Eye, Star, MessageSquare, LogOut, Settings,
  Phone, Mail, Zap, CheckCircle, TrendingUp, LayoutDashboard,
  ExternalLink, AlertCircle, Save, Lock, MapPin, Globe, Clock, 
  Loader2, Calendar, DollarSign, Target, Pencil, Trash2, Plus, Reply,
  BarChart2, ChevronRight, Wrench, CheckCircle2, XCircle
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function SubscriptionBanner({ workshop }: { workshop: any }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const isActive = workshop.subscriptionStatus === "active";
  const expiresAt = workshop.subscriptionExpiresAt ? new Date(workshop.subscriptionExpiresAt) : null;
  const isExpired = expiresAt ? expiresAt < new Date() : true;

  async function handleActivate() {
    setLoading(true);
    try {
      const r = await apiFetch(`${BASE}/api/workshops/${workshop.id}/checkout`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = await r.json() as { checkoutUrl?: string; preferenceId?: string; publicKey?: string; error?: string };
      if (!r.ok) throw new Error(data.error || "Erro ao iniciar pagamento");
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else if (data.preferenceId && data.publicKey) {
        await openMpCheckoutModal(data.publicKey, data.preferenceId);
      } else {
        throw new Error("Mercado Pago não retornou link de pagamento");
      }
    } catch (err: any) {
      toast({ title: "Erro ao iniciar pagamento", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function handleDeactivate() {
    setLoading(true);
    try {
      const r = await apiFetch(`${BASE}/api/workshops/${workshop.id}/deactivate`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Erro ao desativar");
      toast({ title: "Assinatura desativada", description: "Sua oficina não aparecerá mais no marketplace." });
      window.location.reload();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  if (isActive && !isExpired) {
    return (
      <Alert className="border-green-200 bg-green-50 mb-6">
        <CheckCircle className="h-4 w-4 text-green-600" />
        <AlertDescription className="text-green-800 text-sm flex items-center justify-between w-full">
          <span>
            <span className="font-semibold">Anúncio ativo.</span> Sua oficina aparece no marketplace. Válido até{" "}
            {expiresAt?.toLocaleDateString("pt-BR")}
          </span>
          <Button variant="outline" size="sm" onClick={handleDeactivate} disabled={loading}>
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : "Cancelar"}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert className="border-red-200 bg-red-50 mb-6">
      <AlertCircle className="h-4 w-4 text-red-600" />
      <AlertDescription className="text-red-800 text-sm flex items-center justify-between w-full">
        <span>
          <span className="font-semibold">Anúncio inativo.</span> Sua oficina/serviço não aparece no marketplace. Ative por R$ 39,00 (único).
        </span>
        <Button variant="default" size="sm" onClick={handleActivate} disabled={loading} className="bg-green-600 hover:bg-green-700 text-white">
          {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : "Ativar — R$ 39,00"}
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function StatCard({ label, value, sub, icon: Icon, subColor = "text-muted-foreground" }: { label: string; value: string | number; sub: string; icon: React.ComponentType<{ className?: string }>; subColor?: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <p className="text-3xl font-bold">{value}</p>
        <p className={`text-xs mt-1 flex items-center gap-1 ${subColor}`}>{sub}</p>
      </CardContent>
    </Card>
  );
}

function MeusEletropostosTab() {
  const [stations, setStations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [, navigate] = useLocation();

  useEffect(() => {
    apiFetch(`${BASE}/api/charging-stations/mine`, { credentials: "include" })
      .then(r => r.json())
      .then(d => setStations(d.stations || []))
      .catch(() => setStations([]))
      .finally(() => setLoading(false));
  }, []);

  const statusConfig: Record<string, { label: string; className: string }> = {
    pending:     { label: "Aguardando verificação", className: "bg-yellow-100 text-yellow-800 border-yellow-200" },
    available:   { label: "Disponível",             className: "bg-green-100 text-green-800 border-green-200" },
    occupied:    { label: "Ocupado",                className: "bg-orange-100 text-orange-800 border-orange-200" },
    maintenance: { label: "Manutenção",             className: "bg-red-100 text-red-800 border-red-200" },
    offline:     { label: "Offline",               className: "bg-gray-100 text-gray-600 border-gray-200" },
  };

  if (loading) return (
    <div className="flex items-center justify-center py-12 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin mr-2" /> Carregando...
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="font-semibold">Meus Eletropostos</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{stations.length} ponto(s) cadastrado(s)</p>
        </div>
        <Button size="sm" onClick={() => navigate("/adicionar-eletroposto")}>
          <Zap className="h-4 w-4 mr-1.5" /> Adicionar
        </Button>
      </div>
      {stations.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Zap className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
            <p className="text-muted-foreground text-sm mb-4">Você ainda não cadastrou nenhum eletroposto.</p>
            <Button onClick={() => navigate("/adicionar-eletroposto")}>
              <Zap className="h-4 w-4 mr-1.5" /> Adicionar Eletroposto
            </Button>
          </CardContent>
        </Card>
      ) : (
        stations.map((s: any) => {
          const sc = statusConfig[s.status] ?? statusConfig.offline;
          return (
            <Card key={s.id}>
              <CardContent className="p-4 flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-semibold text-sm truncate">{s.name}</span>
                    {s.isVerified && (
                      <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] h-4 px-1">
                        <CheckCircle className="h-2.5 w-2.5 mr-0.5" /> Verificado
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mb-2 truncate">{s.address}, {s.city} — {s.state}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline" className={`text-[10px] h-5 px-1.5 ${sc.className}`}>{sc.label}</Badge>
                    <Badge variant="outline" className="text-[10px] h-5 px-1.5 uppercase">{s.connectorType}</Badge>
                    <Badge variant="outline" className="text-[10px] h-5 px-1.5">{s.powerKw} kW</Badge>
                  </div>
                </div>
                <button
                  onClick={() => navigate(`/eletroposto/${s.id}`)}
                  className="text-xs text-primary hover:underline whitespace-nowrap mt-1 flex items-center gap-1"
                >
                  Ver <ExternalLink className="h-3 w-3" />
                </button>
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}

function LeadsTab({ workshopId }: { workshopId: number }) {
  const { data: leads = [], refetch } = useListLeads({ workshopId }, { query: { queryKey: ["/api/leads", workshopId] } });
  const { toast } = useToast();
  const [updating, setUpdating] = useState<number | null>(null);
  const [convertingId, setConvertingId] = useState<number | null>(null);
  const [convertValue, setConvertValue] = useState("");

  const newLeads = leads.filter(l => l.status === "new");

  const statusConfig: Record<string, { label: string; color: string }> = {
    new:       { label: "Novo",       color: "bg-blue-100 text-blue-700 border-blue-200" },
    contacted: { label: "Contatado",  color: "bg-yellow-100 text-yellow-700 border-yellow-200" },
    closed:    { label: "Fechado",    color: "bg-slate-100 text-slate-500 border-slate-200" },
    converted: { label: "Virou serviço", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  };

  async function updateStatus(id: number, status: string) {
    setUpdating(id);
    try {
      await apiFetch(`${BASE}/api/leads/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      refetch();
    } catch { toast({ variant: "destructive", title: "Erro ao atualizar lead" }); }
    finally { setUpdating(null); }
  }

  async function markConverted(id: number) {
    const val = parseFloat(convertValue.replace(",", "."));
    if (isNaN(val) || val <= 0) { toast({ variant: "destructive", title: "Informe um valor válido" }); return; }
    setUpdating(id);
    try {
      await apiFetch(`${BASE}/api/leads/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "converted" }),
      });
      refetch();
      setConvertingId(null);
      setConvertValue("");
      toast({ title: "Lead convertido!", description: `Serviço de R$ ${val.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} registrado.` });
    } catch { toast({ variant: "destructive", title: "Erro" }); }
    finally { setUpdating(null); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Leads e Contatos</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{newLeads.length} novos · {leads.length} total</p>
        </div>
      </div>

      {leads.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          <Users className="h-8 w-8 mx-auto mb-2 opacity-40" /><p>Nenhum lead ainda.</p>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {leads.map((lead) => {
            const sc = statusConfig[lead.status ?? "new"] ?? statusConfig.new;
            const isConverting = convertingId === lead.id;
            return (
              <Card key={lead.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <p className="font-semibold text-sm">{lead.name}</p>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${sc.color}`}>{sc.label}</span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mb-2">
                        <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{lead.phone}</span>
                        {lead.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{lead.email}</span>}
                        {lead.serviceType && <span className="flex items-center gap-1"><Wrench className="h-3 w-3" />{lead.serviceType}</span>}
                        <span>{new Date(lead.createdAt).toLocaleDateString("pt-BR")}</span>
                      </div>
                      {lead.message && <p className="text-xs text-muted-foreground italic line-clamp-2">"{lead.message}"</p>}

                      {/* Convert inline form */}
                      {isConverting && (
                        <div className="mt-3 flex items-center gap-2">
                          <div className="relative flex-1 max-w-[180px]">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
                            <Input
                              className="pl-8 h-8 text-sm"
                              placeholder="0,00"
                              value={convertValue}
                              onChange={e => setConvertValue(e.target.value)}
                            />
                          </div>
                          <Button size="sm" className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => markConverted(lead.id)} disabled={updating === lead.id}>
                            {updating === lead.id ? <Loader2 className="h-3 w-3 animate-spin" /> : "Confirmar"}
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8" onClick={() => setConvertingId(null)}>Cancelar</Button>
                        </div>
                      )}
                    </div>

                    {/* Action buttons */}
                    {lead.status !== "converted" && lead.status !== "closed" && (
                      <div className="flex flex-col gap-1.5 shrink-0">
                        {lead.status === "new" && (
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateStatus(lead.id, "contacted")} disabled={updating === lead.id}>
                            <Phone className="h-3 w-3 mr-1" /> Contatado
                          </Button>
                        )}
                        <Button size="sm" variant="outline" className="h-7 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50" onClick={() => { setConvertingId(lead.id); setConvertValue(""); }} disabled={updating === lead.id}>
                          <CheckCircle2 className="h-3 w-3 mr-1" /> Virou serviço
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-muted-foreground" onClick={() => updateStatus(lead.id, "closed")} disabled={updating === lead.id}>
                          <XCircle className="h-3 w-3 mr-1" /> Fechar
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ReviewsTab({ workshopId }: { workshopId: number }) {
  const { data: reviews = [], refetch } = useListReviews({ workshopId }, { query: { queryKey: ["/api/reviews", workshopId] } });
  const { toast } = useToast();
  const [replyingId, setReplyingId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [saving, setSaving] = useState(false);

  async function submitReply(reviewId: number) {
    setSaving(true);
    try {
      const r = await apiFetch(`${BASE}/api/reviews/${reviewId}/reply`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply: replyText }),
      });
      if (!r.ok) throw new Error();
      toast({ title: "Resposta publicada!" });
      setReplyingId(null);
      setReplyText("");
      refetch();
    } catch { toast({ variant: "destructive", title: "Erro ao salvar resposta" }); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-semibold">Avaliações dos Clientes</h2>
        <span className="text-xs text-muted-foreground">{reviews.length} avaliações</span>
      </div>
      {reviews.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground"><Star className="h-8 w-8 mx-auto mb-2 opacity-40" /><p>Nenhuma avaliação ainda.</p></CardContent></Card>
      ) : reviews.map((r) => {
        const isReplying = replyingId === r.id;
        return (
          <Card key={r.id}>
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium text-sm">{r.authorName ?? "Anônimo"}</p>
                  <p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString("pt-BR")}</p>
                </div>
                <ReviewStars rating={r.rating} size="sm" />
              </div>
              {r.comment && <p className="text-sm text-muted-foreground">{r.comment}</p>}

              {/* Existing reply */}
              {r.ownerReply && !isReplying && (
                <div className="bg-muted/50 border rounded-lg p-3 text-xs">
                  <p className="font-medium text-foreground mb-1 flex items-center gap-1"><Reply className="h-3 w-3" /> Resposta da oficina</p>
                  <p className="text-muted-foreground">{r.ownerReply}</p>
                  <button onClick={() => { setReplyingId(r.id); setReplyText(r.ownerReply ?? ""); }} className="text-primary hover:underline mt-1 text-[11px]">Editar resposta</button>
                </div>
              )}

              {/* Reply form */}
              {isReplying ? (
                <div className="space-y-2">
                  <Textarea
                    className="text-sm min-h-[80px]"
                    placeholder="Escreva sua resposta pública..."
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => submitReply(r.id)} disabled={saving}>
                      {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Publicar resposta"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setReplyingId(null); setReplyText(""); }}>Cancelar</Button>
                  </div>
                </div>
              ) : !r.ownerReply && (
                <button
                  onClick={() => { setReplyingId(r.id); setReplyText(""); }}
                  className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                >
                  <Reply className="h-3 w-3" /> Responder publicamente
                </button>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function WorkshopInfoTab({ workshopId }: { workshopId: number }) {
  const { data: workshop, refetch } = useGetWorkshop(workshopId, { query: { queryKey: ["/api/workshops", workshopId] } });
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  // Text fields form state
  const [form, setForm] = useState<Record<string, string>>({});

  // Parse stored horário or use default
  const [horario, setHorario] = useState<HorarioValue | null>(null);
  const resolvedHorario: HorarioValue = horario ?? (() => {
    if (!workshop?.openingHours) return defaultHorario();
    try { return JSON.parse(workshop.openingHours) as HorarioValue; } catch { return defaultHorario(); }
  })();

  // Image uploads
  const [logoPath, setLogoPath] = useState("");
  const [bannerPath, setBannerPath] = useState("");

  if (!workshop) return null;

  const val = (field: keyof typeof workshop) => (form[field] !== undefined ? form[field] : String(workshop[field] ?? ""));
  const horarioChanged = horario !== null;
  const imagesChanged = logoPath !== "" || bannerPath !== "";
  const changed = Object.keys(form).length > 0 || horarioChanged || imagesChanged;

  async function saveWorkshop() {
    setSaving(true);
    try {
      const body: Record<string, string> = { ...form };
      if (horarioChanged) body.openingHours = JSON.stringify(resolvedHorario);
      if (logoPath) body.logoUrl = logoPath;
      if (bannerPath) body.bannerUrl = bannerPath;

      const r = await apiFetch(`${BASE}/api/workshops/${workshopId}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error();
      toast({ title: "Dados salvos!", description: "Seu perfil foi enviado para revisão e será publicado em breve." });
      setForm({});
      setHorario(null);
      setLogoPath("");
      setBannerPath("");
      refetch();
    } catch {
      toast({ variant: "destructive", title: "Erro ao salvar" });
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Dados da Oficina</h2>
        {changed && (
          <Button size="sm" onClick={saveWorkshop} disabled={saving}>
            {saving ? "Salvando..." : <><Save className="h-4 w-4 mr-2" />Salvar alterações</>}
          </Button>
        )}
      </div>

      {/* Pending review warning */}
      {(workshop as { pendingReview?: boolean }).pendingReview && (
        <Alert className="border-amber-200 bg-amber-50">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-800 text-sm">
            <span className="font-semibold">Perfil em revisão.</span> Suas últimas alterações estão sendo analisadas pela equipe VoltiCar. O perfil ficará oculto no marketplace até a aprovação.
          </AlertDescription>
        </Alert>
      )}

      {/* Basic fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { label: "Nome da Oficina", field: "name" },
          { label: "Cidade", field: "city" },
          { label: "Estado", field: "state" },
          { label: "Bairro", field: "neighborhood" },
          { label: "Endereço", field: "address" },
          { label: "CEP", field: "zipCode" },
          { label: "Telefone", field: "phone" },
          { label: "WhatsApp", field: "whatsapp" },
          { label: "Instagram", field: "instagram" },
          { label: "Website", field: "website" },
        ].map(({ label, field }) => (
          <div key={field}>
            <Label className="text-xs text-muted-foreground mb-1 block">{label}</Label>
            <Input value={val(field as keyof typeof workshop)} onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))} className="h-9 text-sm" />
          </div>
        ))}
      </div>

      <div>
        <Label className="text-xs text-muted-foreground mb-1 block">Descrição</Label>
        <Textarea value={val("description")} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} className="h-28 text-sm" />
      </div>

      {/* Horários */}
      <div>
        <Label className="text-xs text-muted-foreground mb-1 block">Horários de Funcionamento</Label>
        <HorarioSelector
          value={resolvedHorario}
          onChange={(v) => setHorario(v)}
        />
      </div>

      {/* Imagens */}
      <div>
        <Label className="text-xs text-muted-foreground mb-2 block">Imagens</Label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-medium mb-2">Logo</p>
            <ImageUpload
              label="Trocar logo"
              accept="image/png,image/jpeg,image/webp"
              currentUrl={workshop.logoUrl}
              onUploaded={(path) => setLogoPath(path)}
            />
          </div>
          <div>
            <p className="text-sm font-medium mb-2">Foto de Capa</p>
            <ImageUpload
              label="Trocar capa"
              accept="image/png,image/jpeg,image/webp"
              currentUrl={workshop.bannerUrl}
              onUploaded={(path) => setBannerPath(path)}
            />
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Plano & Verificação</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Plano:</span>
            <Badge className="capitalize bg-primary/20 text-primary border-0">{workshop.plan}</Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Verificada:</span>
            {workshop.verified
              ? <span className="flex items-center gap-1 text-green-600 font-medium"><CheckCircle className="h-4 w-4" /> Sim</span>
              : <span className="text-muted-foreground">Pendente</span>}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Avaliação:</span>
            <span className="font-medium">{workshop.avgRating.toFixed(1)} ⭐ ({workshop.reviewCount})</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AccountTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState(user?.name ?? "");
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (newPwd && newPwd !== confirmPwd) { toast({ variant: "destructive", title: "As senhas não coincidem" }); return; }
    setSaving(true);
    try {
      const body: Record<string, string> = { name };
      if (newPwd) { body.currentPassword = currentPwd; body.newPassword = newPwd; }
      const r = await apiFetch(`${BASE}/api/auth/profile`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) { const err = await r.json() as { error?: string }; throw new Error(err.error); }
      toast({ title: "Perfil atualizado!" });
      setCurrentPwd(""); setNewPwd(""); setConfirmPwd("");
    } catch (err) {
      toast({ variant: "destructive", title: "Erro ao salvar", description: err instanceof Error ? err.message : undefined });
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-6 max-w-lg">
      <h2 className="font-semibold">Configurações da Conta</h2>
      <form onSubmit={saveProfile} className="space-y-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Settings className="h-4 w-4" /> Dados Pessoais</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Nome</Label>
              <Input value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">E-mail</Label>
              <Input value={user?.email ?? ""} disabled className="bg-muted/50 text-muted-foreground" />
              <p className="text-xs text-muted-foreground mt-1">Para alterar o e-mail, entre em contato com o suporte.</p>
            </div>
            {!user?.emailVerified && (
              <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>E-mail não verificado. Verifique sua caixa de entrada.</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Lock className="h-4 w-4" /> Alterar Senha</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Senha atual</Label>
              <Input type="password" value={currentPwd} onChange={e => setCurrentPwd(e.target.value)} placeholder="••••••••" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Nova senha</Label>
                <Input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="Mín. 8 caracteres" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Confirmar</Label>
                <Input type="password" value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)} placeholder="Repita" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Button type="submit" disabled={saving} className="w-full">
          {saving ? "Salvando..." : <><Save className="h-4 w-4 mr-2" />Salvar Alterações</>}
        </Button>
      </form>
    </div>
  );
}

function WordPressTab({ workshop }: { workshop: { slug: string } }) {
  const domain = window.location.origin;
  // ?embed=1 removes the VoltiCar header/footer — ideal for WordPress iframes
  const iframeCode = `<iframe
  src="${domain}/oficina/${workshop.slug}?embed=1"
  width="100%"
  height="900"
  frameborder="0"
  loading="lazy"
  style="border-radius:12px;border:1px solid #e5e7eb;"
  title="VoltiCar - Perfil da Oficina"
  allow="geolocation"
></iframe>`;

  const marketCode = `<iframe
  src="${domain}/oficinas?embed=1"
  width="100%"
  height="800"
  frameborder="0"
  loading="lazy"
  style="border-radius:12px;border:1px solid #e5e7eb;"
  title="VoltiCar - Buscar Oficinas"
  allow="geolocation"
></iframe>`;

  const [copied, setCopied] = useState<string | null>(null);
  const copy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-6">
      <h2 className="font-semibold">Integração WordPress</h2>
      <p className="text-sm text-muted-foreground">Cole um dos códigos abaixo em qualquer página ou post do WordPress para exibir a VoltiCar.</p>

      {[
        { key: "profile", label: "Perfil da sua Oficina", desc: "Exibe a página completa com mapa, avaliações e botão WhatsApp.", code: iframeCode },
        { key: "market", label: "Marketplace de Oficinas", desc: "Exibe o mapa completo com todas as oficinas.", code: marketCode },
      ].map(({ key, label, desc, code }) => (
        <Card key={key}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">{label}</CardTitle>
            <p className="text-xs text-muted-foreground">{desc}</p>
          </CardHeader>
          <CardContent>
            <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto whitespace-pre-wrap break-all font-mono">{code}</pre>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => copy(code, key)}>
              {copied === key ? <><CheckCircle className="h-4 w-4 mr-2 text-green-500" />Copiado!</> : "Copiar código"}
            </Button>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Globe className="h-4 w-4" /> Links diretos</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Perfil público:</span>
            <a href={`/oficina/${workshop.slug}`} target="_blank" className="text-primary hover:underline flex items-center gap-1 text-xs">
              {domain}/oficina/{workshop.slug} <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Marketplace:</span>
            <a href="/oficinas" target="_blank" className="text-primary hover:underline flex items-center gap-1 text-xs">
              {domain}/oficinas <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

const SERVICE_TYPES = [
  "Diagnóstico OBD", "Troca de bateria 12V", "Revisão elétrica", "Calibração de bateria",
  "Troca de fluidos", "Freios", "Suspensão", "Ar condicionado", "Pintura", "Funilaria",
  "Carregamento lento (AC)", "Carregamento rápido (DC)", "Software/Atualização", "Outro",
];

const APPT_STATUSES: Record<string, { label: string; color: string; next?: string; nextLabel?: string }> = {
  agendado:     { label: "Agendado",     color: "bg-blue-100 text-blue-700 border-blue-200",     next: "em_andamento", nextLabel: "Iniciar" },
  em_andamento: { label: "Em andamento", color: "bg-yellow-100 text-yellow-700 border-yellow-200", next: "concluido",    nextLabel: "Concluir" },
  concluido:    { label: "Concluído",    color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  cancelado:    { label: "Cancelado",    color: "bg-red-100 text-red-700 border-red-200" },
};

function AgendaTab({ workshopId }: { workshopId: number }) {
  const { toast } = useToast();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [form, setForm] = useState({ clientName: "", clientPhone: "", vehicleInfo: "", serviceType: SERVICE_TYPES[0], scheduledAt: "", notes: "" });

  async function load() {
    setLoading(true);
    try {
      const r = await apiFetch(`${BASE}/api/workshops/${workshopId}/appointments`, { credentials: "include" });
      setAppointments(await r.json());
    } catch { setAppointments([]); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [workshopId]);

  async function save() {
    if (!form.clientName || !form.clientPhone || !form.scheduledAt) {
      toast({ variant: "destructive", title: "Preencha nome, telefone e data/hora" }); return;
    }
    setSaving(true);
    try {
      const r = await apiFetch(`${BASE}/api/workshops/${workshopId}/appointments`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error();
      toast({ title: "Agendamento criado!" });
      setShowForm(false);
      setForm({ clientName: "", clientPhone: "", vehicleInfo: "", serviceType: SERVICE_TYPES[0], scheduledAt: "", notes: "" });
      load();
    } catch { toast({ variant: "destructive", title: "Erro ao salvar" }); }
    finally { setSaving(false); }
  }

  async function advance(appt: any) {
    const sc = APPT_STATUSES[appt.status];
    if (!sc?.next) return;
    setUpdatingId(appt.id);
    try {
      await apiFetch(`${BASE}/api/workshops/${workshopId}/appointments/${appt.id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: sc.next }),
      });
      load();
    } catch { toast({ variant: "destructive", title: "Erro" }); }
    finally { setUpdatingId(null); }
  }

  async function remove(id: number) {
    if (!confirm("Remover agendamento?")) return;
    try {
      await apiFetch(`${BASE}/api/workshops/${workshopId}/appointments/${id}`, { method: "DELETE", credentials: "include" });
      load();
    } catch { toast({ variant: "destructive", title: "Erro ao remover" }); }
  }

  const today = appointments.filter(a => {
    const d = new Date(a.scheduledAt);
    const now = new Date();
    return d.toDateString() === now.toDateString();
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Agenda de Atendimentos</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{today.length} hoje · {appointments.filter(a => a.status === "agendado").length} agendados</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(v => !v)} className="gap-1.5">
          <Plus className="h-4 w-4" /> Novo agendamento
        </Button>
      </div>

      {/* New appointment form */}
      {showForm && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Novo Agendamento</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Nome do cliente *</Label>
                <Input className="h-9 text-sm" value={form.clientName} onChange={e => setForm(p => ({ ...p, clientName: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Telefone *</Label>
                <Input className="h-9 text-sm" value={form.clientPhone} onChange={e => setForm(p => ({ ...p, clientPhone: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Veículo</Label>
                <Input className="h-9 text-sm" placeholder="Ex: BYD Dolphin 2024" value={form.vehicleInfo} onChange={e => setForm(p => ({ ...p, vehicleInfo: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Tipo de serviço</Label>
                <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={form.serviceType} onChange={e => setForm(p => ({ ...p, serviceType: e.target.value }))}>
                  {SERVICE_TYPES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Data e hora *</Label>
                <Input type="datetime-local" className="h-9 text-sm" value={form.scheduledAt} onChange={e => setForm(p => ({ ...p, scheduledAt: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Observações</Label>
                <Input className="h-9 text-sm" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={saving}>{saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Salvar"}</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin mr-2" /> Carregando...</div>
      ) : appointments.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          <Calendar className="h-8 w-8 mx-auto mb-2 opacity-40" /><p>Nenhum agendamento ainda.</p>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {appointments.map((a) => {
            const sc = APPT_STATUSES[a.status] ?? APPT_STATUSES.agendado;
            const dt = new Date(a.scheduledAt);
            return (
              <Card key={a.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <p className="font-semibold text-sm">{a.clientName}</p>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${sc.color}`}>{sc.label}</span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{a.clientPhone}</span>
                        {a.vehicleInfo && <span className="flex items-center gap-1"><Wrench className="h-3 w-3" />{a.vehicleInfo}</span>}
                        <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />
                          {dt.toLocaleDateString("pt-BR")} às {dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{a.serviceType}</p>
                      {a.notes && <p className="text-xs text-muted-foreground italic mt-1">"{a.notes}"</p>}
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      {sc.next && (
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => advance(a)} disabled={updatingId === a.id}>
                          {updatingId === a.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <><ChevronRight className="h-3 w-3 mr-0.5" />{sc.nextLabel}</>}
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500 hover:bg-red-50" onClick={() => remove(a.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ServicosTab({ workshopId }: { workshopId: number }) {
  const { toast } = useToast();
  const [records, setRecords] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ clientName: "", vehicleInfo: "", serviceType: SERVICE_TYPES[0], value: "", notes: "", performedAt: new Date().toISOString().split("T")[0] });

  async function load() {
    setLoading(true);
    try {
      const [recs, st] = await Promise.all([
        apiFetch(`${BASE}/api/workshops/${workshopId}/service-records`, { credentials: "include" }).then(r => r.json()),
        apiFetch(`${BASE}/api/workshops/${workshopId}/service-records/stats`, { credentials: "include" }).then(r => r.json()),
      ]);
      setRecords(recs);
      setStats(st);
    } catch { setRecords([]); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [workshopId]);

  async function save() {
    const val = parseFloat(form.value.replace(",", "."));
    if (!form.clientName || isNaN(val) || val <= 0 || !form.performedAt) {
      toast({ variant: "destructive", title: "Preencha nome, valor e data" }); return;
    }
    setSaving(true);
    try {
      const r = await apiFetch(`${BASE}/api/workshops/${workshopId}/service-records`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, value: val, performedAt: new Date(form.performedAt + "T12:00:00").toISOString() }),
      });
      if (!r.ok) throw new Error();
      toast({ title: "Serviço registrado!" });
      setShowForm(false);
      setForm({ clientName: "", vehicleInfo: "", serviceType: SERVICE_TYPES[0], value: "", notes: "", performedAt: new Date().toISOString().split("T")[0] });
      load();
    } catch { toast({ variant: "destructive", title: "Erro ao salvar" }); }
    finally { setSaving(false); }
  }

  async function remove(id: number) {
    if (!confirm("Remover este registro?")) return;
    try {
      await apiFetch(`${BASE}/api/workshops/${workshopId}/service-records/${id}`, { method: "DELETE", credentials: "include" });
      load();
    } catch { toast({ variant: "destructive", title: "Erro ao remover" }); }
  }

  const fmt = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Serviços Realizados</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Registre cada serviço para gerar métricas financeiras</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(v => !v)} className="gap-1.5">
          <Plus className="h-4 w-4" /> Registrar serviço
        </Button>
      </div>

      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Card><CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Faturamento anual</p>
            <p className="text-2xl font-bold text-emerald-600">{fmt(stats.yearRevenue)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{stats.yearCount} serviços este ano</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Ticket médio</p>
            <p className="text-2xl font-bold">{fmt(stats.avgTicket)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{stats.totalCount} serviços no total</p>
          </CardContent></Card>
          <Card className="col-span-2 sm:col-span-1"><CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total acumulado</p>
            <p className="text-2xl font-bold">{fmt(stats.totalRevenue)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Todos os períodos</p>
          </CardContent></Card>
        </div>
      )}

      {/* New service form */}
      {showForm && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Registrar Serviço</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Nome do cliente *</Label>
                <Input className="h-9 text-sm" value={form.clientName} onChange={e => setForm(p => ({ ...p, clientName: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Veículo</Label>
                <Input className="h-9 text-sm" placeholder="Ex: Toyota Prius 2022" value={form.vehicleInfo} onChange={e => setForm(p => ({ ...p, vehicleInfo: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Tipo de serviço</Label>
                <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={form.serviceType} onChange={e => setForm(p => ({ ...p, serviceType: e.target.value }))}>
                  {SERVICE_TYPES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Valor (R$) *</Label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
                  <Input className="h-9 text-sm pl-8" placeholder="0,00" value={form.value} onChange={e => setForm(p => ({ ...p, value: e.target.value }))} />
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Data do serviço *</Label>
                <Input type="date" className="h-9 text-sm" value={form.performedAt} onChange={e => setForm(p => ({ ...p, performedAt: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Observações</Label>
                <Input className="h-9 text-sm" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={saving}>{saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Salvar"}</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin mr-2" /> Carregando...</div>
      ) : records.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          <DollarSign className="h-8 w-8 mx-auto mb-2 opacity-40" /><p>Nenhum serviço registrado ainda.</p>
        </CardContent></Card>
      ) : (
        <div className="space-y-2">
          {records.map((rec) => (
            <Card key={rec.id}>
              <CardContent className="p-3 flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-sm">{rec.clientName}</p>
                    <Badge variant="outline" className="text-[10px] h-4 px-1.5">{rec.serviceType}</Badge>
                  </div>
                  <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                    {rec.vehicleInfo && <span>{rec.vehicleInfo}</span>}
                    <span>{new Date(rec.performedAt).toLocaleDateString("pt-BR")}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <p className="font-bold text-emerald-600">{fmt(rec.value)}</p>
                  <button onClick={() => remove(rec.id)} className="text-muted-foreground hover:text-red-500 transition-colors">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function DesempenhoTab({ workshopId, workshop }: { workshopId: number; workshop: any }) {
  const { data: leads = [] } = useListLeads({ workshopId }, { query: { queryKey: ["/api/leads", workshopId] } });
  const { data: reviews = [] } = useListReviews({ workshopId }, { query: { queryKey: ["/api/reviews", workshopId] } });
  const [stats, setStats] = useState<any>(null);
  const [goals, setGoals] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`goals-${workshopId}`) ?? "{}"); } catch { return {}; }
  });
  const [editingGoal, setEditingGoal] = useState<string | null>(null);
  const [goalInput, setGoalInput] = useState("");

  useEffect(() => {
    apiFetch(`${BASE}/api/workshops/${workshopId}/service-records/stats`, { credentials: "include" })
      .then(r => r.json()).then(setStats).catch(() => {});
  }, [workshopId]);

  function saveGoal(key: string) {
    const val = parseFloat(goalInput.replace(",", "."));
    if (isNaN(val) || val <= 0) return;
    const updated = { ...goals, [key]: val };
    setGoals(updated);
    localStorage.setItem(`goals-${workshopId}`, JSON.stringify(updated));
    setEditingGoal(null);
    setGoalInput("");
  }

  // Build leads-per-month for last 6 months
  const now = new Date();
  const monthsData = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const label = d.toLocaleString("pt-BR", { month: "short" });
    const count = leads.filter(l => {
      const ld = new Date(l.createdAt);
      return ld.getFullYear() === d.getFullYear() && ld.getMonth() === d.getMonth();
    }).length;
    return { label, count };
  });

  const converted = leads.filter(l => l.status === "converted").length;
  const convRate = leads.length > 0 ? Math.round((converted / leads.length) * 100) : 0;

  function GoalCard({ label, value, goalKey, unit = "" }: { label: string; value: number; goalKey: string; unit?: string }) {
    const goal = goals[goalKey];
    const pct = goal ? Math.min(100, Math.round((value / goal) * 100)) : null;
    const isEditing = editingGoal === goalKey;
    return (
      <Card>
        <CardContent className="pt-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">{label}</p>
          <p className="text-2xl font-bold">{unit === "R$" ? value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }) : `${value}${unit}`}</p>
          {goal && pct !== null && (
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                <span>Meta: {unit === "R$" ? goal.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }) : `${goal}${unit}`}</span>
                <span>{pct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div className={`h-full rounded-full transition-all ${pct >= 100 ? "bg-emerald-500" : pct >= 60 ? "bg-blue-500" : "bg-orange-400"}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
          {isEditing ? (
            <div className="mt-2 flex gap-1.5">
              <Input className="h-7 text-xs flex-1" placeholder="Meta mensal" value={goalInput} onChange={e => setGoalInput(e.target.value)} onKeyDown={e => e.key === "Enter" && saveGoal(goalKey)} />
              <Button size="sm" className="h-7 text-xs px-2" onClick={() => saveGoal(goalKey)}>Ok</Button>
            </div>
          ) : (
            <button onClick={() => { setEditingGoal(goalKey); setGoalInput(goal ? String(goal) : ""); }} className="mt-1.5 text-[11px] text-primary hover:underline flex items-center gap-1">
              <Target className="h-3 w-3" /> {goal ? "Editar meta" : "Definir meta"}
            </button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-semibold">Desempenho & Metas</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Métricas do mês atual com metas configuráveis</p>
      </div>

      {/* KPI cards with goals */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <GoalCard label="Leads recebidos" value={leads.filter(l => { const d = new Date(l.createdAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length} goalKey="leads" />
        <GoalCard label="Taxa de conversão" value={convRate} goalKey="conversao" unit="%" />
        <GoalCard label="Fat. mensal (R$)" value={stats?.byMonth?.find((m: any) => m.month === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`)?.revenue ?? 0} goalKey="faturamento" unit="R$" />
        <GoalCard label="Avaliação média" value={parseFloat((workshop.avgRating ?? 0).toFixed(1))} goalKey="avaliacao" />
      </div>

      {/* Leads per month chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2"><BarChart2 className="h-4 w-4" /> Leads por mês</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={monthsData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip formatter={(v) => [`${v} leads`, "Leads"]} />
              <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Revenue by month chart */}
      {stats?.byMonth?.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><DollarSign className="h-4 w-4" /> Faturamento por mês</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={stats.byMonth.map((m: any) => ({ label: m.month.slice(5), revenue: m.revenue }))} margin={{ top: 4, right: 4, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => [v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), "Faturamento"]} />
                <Bar dataKey="revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Revenue by service type */}
      {stats?.byType?.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><Wrench className="h-4 w-4" /> Faturamento por tipo de serviço</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {[...stats.byType].sort((a: any, b: any) => b.revenue - a.revenue).map((item: any) => {
                const max = Math.max(...stats.byType.map((i: any) => i.revenue));
                const pct = max > 0 ? (item.revenue / max) * 100 : 0;
                return (
                  <div key={item.serviceType}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-muted-foreground truncate">{item.serviceType}</span>
                      <span className="font-medium shrink-0 ml-2">{item.revenue.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Reviews summary */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Star className="h-4 w-4" /> Avaliações</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="text-center">
              <p className="text-3xl font-bold">{(workshop.avgRating ?? 0).toFixed(1)}</p>
              <p className="text-xs text-muted-foreground">{workshop.reviewCount} avaliações</p>
            </div>
            <div className="flex-1 space-y-1.5">
              {[5, 4, 3, 2, 1].map(star => {
                const count = reviews.filter(r => r.rating === star).length;
                const pct = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs">
                    <span className="w-4 text-right text-muted-foreground">{star}</span>
                    <Star className="h-3 w-3 text-yellow-400 fill-yellow-400" />
                    <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-yellow-400" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-4 text-muted-foreground">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DraftsBanner() {
  const [, navigate] = useLocation();
  const [drafts, setDrafts] = useState<any[]>([]);
  const listFn = useServerFn(listMyDrafts);
  const deleteFn = useServerFn(deleteDraft);
  const reload = () => listFn().then(setDrafts).catch(() => setDrafts([]));
  useEffect(() => { reload(); }, []);
  if (drafts.length === 0) return null;
  const kindLabel: Record<string, string> = { workshop: "Oficina", service: "Serviço", posto: "Eletroposto" };
  const resumePath = (kind: string, id: string) =>
    kind === "posto" ? `/adicionar-eletroposto?draftId=${id}`
    : kind === "service" ? `/cadastrar-oficina?tipo=servico&draftId=${id}`
    : `/cadastrar-oficina?tipo=oficina&draftId=${id}`;
  return (
    <Alert className="mb-6 border-amber-200 bg-amber-50">
      <FileText className="h-4 w-4 text-amber-600" />
      <AlertDescription className="text-amber-900 text-sm w-full">
        <p className="font-semibold mb-2">Você tem {drafts.length} cadastro(s) em andamento</p>
        <div className="space-y-1.5">
          {drafts.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-2 bg-white/60 rounded-md px-3 py-2 border border-amber-100">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{d.displayName || "Sem nome"}</p>
                <p className="text-xs text-amber-700">{kindLabel[d.kind] || d.kind} · atualizado {new Date(d.updatedAt).toLocaleDateString("pt-BR")}</p>
              </div>
              <Button size="sm" variant="default" className="h-8 text-xs" onClick={() => navigate(resumePath(d.kind, d.id))}>
                Continuar
              </Button>
              <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-500 hover:bg-red-50" onClick={async () => { await deleteFn({ data: { id: d.id } }); reload(); }}>
                <Trash className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </AlertDescription>
    </Alert>
  );
}

export function MeusAnunciosPanel() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  async function saveEdit(form: any) {
    if (!editing) return;
    setSaving(true);
    try {
      const r = await apiFetch(`${BASE}/api/workshops/${editing.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Erro ao salvar");
      toast({ title: "Anúncio atualizado", description: "Alterações enviadas. Podem passar por revisão." });
      setEditing(null);
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Erro", description: err.message });
    } finally { setSaving(false); }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      const r = await apiFetch(`${BASE}/api/workshops/${deleteTarget.id}`, { method: "DELETE", credentials: "include" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Erro");
      toast({ title: "Anúncio excluído" });
      setDeleteTarget(null);
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Erro", description: err.message });
    }
  }


  async function load() {
    setLoading(true);
    try {
      const r = await apiFetch(`${BASE}/api/workshops/mine`, { credentials: "include" });
      const d = await r.json();
      setItems(d.workshops || []);
    } catch { setItems([]); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function pay(id: number) {
    setPayingId(id);
    try {
      const r = await apiFetch(`${BASE}/api/workshops/${id}/checkout`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = await r.json() as { checkoutUrl?: string; preferenceId?: string; publicKey?: string; error?: string };
      if (!r.ok) throw new Error(data.error || "Erro");
      if (data.checkoutUrl) window.location.assign(data.checkoutUrl);
      else if (data.preferenceId && data.publicKey) await openMpCheckoutModal(data.publicKey, data.preferenceId);
      else throw new Error("Mercado Pago não retornou link de pagamento");
    } catch (err: any) {
      toast({ variant: "destructive", title: "Erro no pagamento", description: err.message });
    } finally { setPayingId(null); }
  }

  function statusBadge(w: any) {
    if (w.isAdminCreated && w.adminApproved) return <Badge className="bg-purple-100 text-purple-700 border-0">Cortesia · Ativo</Badge>;
    if (w.adminRejectionReason && !w.adminApproved) return <Badge className="bg-red-100 text-red-700 border-0" title={w.adminRejectionReason}>Rejeitado</Badge>;
    if (w.adminApproved && w.subscriptionStatus === "active") return <Badge className="bg-emerald-100 text-emerald-700 border-0"><CheckCircle className="h-3 w-3 mr-1" />Ativo no site</Badge>;
    if (!w.adminApproved && (w.subscriptionStatus === "active" || w.latestPayment?.status === "approved")) return <Badge className="bg-blue-100 text-blue-700 border-0">Aguardando aprovação admin</Badge>;
    if (w.latestPayment?.status === "pending" || w.latestPayment?.status === "in_process") return <Badge className="bg-amber-100 text-amber-700 border-0">Pagamento pendente</Badge>;
    return <Badge className="bg-gray-100 text-gray-700 border-0">Pagamento necessário</Badge>;
  }

  return (
    <Card className="mb-6">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Wrench className="h-4 w-4 text-primary" /> Meus Anúncios ({items.length})
        </CardTitle>
        <p className="text-xs text-muted-foreground">Controle de todos os seus anúncios (oficinas/serviços). Anúncios só ficam visíveis após pagamento e aprovação do admin.</p>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="py-6 text-center text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin inline mr-2" /> Carregando…</div>
        ) : items.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-muted-foreground mb-3">Você ainda não possui anúncios.</p>
            <Button size="sm" onClick={() => navigate("/cadastrar-oficina")}>
              <Plus className="h-4 w-4 mr-1" /> Cadastrar oficina/serviço
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((w) => {
              const needsPay = !w.isAdminCreated && w.subscriptionStatus !== "active" && w.latestPayment?.status !== "approved";
              return (
                <div key={w.id} className="flex items-start justify-between gap-3 border rounded-lg p-3 bg-card">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm truncate">{w.name}</p>
                      {statusBadge(w)}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{w.city} — {w.state} · {providerMeta(w.providerType).short}</p>
                    {w.adminRejectionReason && !w.adminApproved && (
                      <p className="text-xs text-red-600 mt-1">Motivo: {w.adminRejectionReason}</p>
                    )}
                  </div>
                  <div className="flex gap-1.5 shrink-0 flex-wrap justify-end">
                    {needsPay && (
                      <Button size="sm" className="h-8 bg-green-600 hover:bg-green-700 text-white" onClick={() => pay(w.id)} disabled={payingId === w.id}>
                        {payingId === w.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <>R$ 39,00</>}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="h-8" onClick={() => setEditing(w)}>
                      <Pencil className="h-3 w-3 mr-1" /> Editar
                    </Button>
                    {w.adminApproved && (
                      <Button size="sm" variant="outline" className="h-8" onClick={() => navigate(`/oficina/${w.slug}`)}>
                        <ExternalLink className="h-3 w-3 mr-1" /> Ver
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="h-8 text-red-600 hover:text-red-700" onClick={() => setDeleteTarget(w)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
            <div className="pt-2">
              <Button size="sm" variant="outline" onClick={() => navigate("/cadastrar-oficina")}>
                <Plus className="h-4 w-4 mr-1" /> Novo anúncio
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      <EditWorkshopDialog
        item={editing}
        open={!!editing}
        onClose={() => setEditing(null)}
        onSave={saveEdit}
        saving={saving}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir anúncio?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O anúncio "{deleteTarget?.name}" será removido permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function EditWorkshopDialog({ item, open, onClose, onSave, saving }: {
  item: any | null; open: boolean; onClose: () => void;
  onSave: (form: any) => void; saving: boolean;
}) {
  const [form, setForm] = useState<any>({});
  useEffect(() => {
    if (item) {
      setForm({
        name: item.name || "",
        description: item.description || "",
        city: item.city || "",
        state: item.state || "",
        neighborhood: item.neighborhood || "",
        address: item.address || "",
        zipCode: item.zipCode || "",
        phone: item.phone || "",
        whatsapp: item.whatsapp || "",
        instagram: item.instagram || "",
        website: item.website || "",
        logoUrl: item.logoUrl || "",
        bannerUrl: item.bannerUrl || "",
      });
    }
  }, [item]);
  if (!item) return null;
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar anúncio</DialogTitle>
          <DialogDescription>Alterações podem passar por revisão antes de aparecerem no site.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div>
            <Label>Nome</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} />
          </div>
          <div>
            <Label>Descrição</Label>
            <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} maxLength={2000} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Cidade</Label><Input value={form.city} onChange={(e) => set("city", e.target.value)} /></div>
            <div><Label>Estado</Label><Input value={form.state} onChange={(e) => set("state", e.target.value.toUpperCase().slice(0,2))} maxLength={2} /></div>
            <div><Label>Bairro</Label><Input value={form.neighborhood} onChange={(e) => set("neighborhood", e.target.value)} /></div>
            <div><Label>CEP</Label><Input value={form.zipCode} onChange={(e) => set("zipCode", e.target.value)} /></div>
          </div>
          <div><Label>Endereço</Label><Input value={form.address} onChange={(e) => set("address", e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Telefone</Label><Input value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
            <div><Label>WhatsApp</Label><Input value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></div>
            <div><Label>Instagram</Label><Input value={form.instagram} onChange={(e) => set("instagram", e.target.value)} /></div>
            <div><Label>Website</Label><Input value={form.website} onChange={(e) => set("website", e.target.value)} /></div>
          </div>
          <div>
            <ImageUpload label="Logo" currentUrl={form.logoUrl} onUploaded={(url: string) => set("logoUrl", url)} />
          </div>
          <div>
            <ImageUpload label="Banner" currentUrl={form.bannerUrl} onUploaded={(url: string) => set("bannerUrl", url)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={() => onSave(form)} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4 mr-1" /> Salvar</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Painel() {
  const { user, logout, loading } = useAuth();
  const [, navigate] = useLocation();
  const [tab, setTab] = useState("leads");
  const { toast } = useToast();
  const workshop = user?.workshop;

  // Handle Mercado Pago redirect back — collection_id + collection_status are appended by MP
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const collectionId = params.get("collection_id");
    const collectionStatus = params.get("collection_status");
    const paymentParam = params.get("payment"); // legacy param

    // Clean URL immediately so refresh doesn't re-trigger
    if (collectionId || paymentParam) {
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (collectionStatus === "failure" || paymentParam === "failure") {
      toast({ variant: "destructive", title: "Pagamento não aprovado", description: "Tente novamente ou use outro método de pagamento." });
      return;
    }
    if (collectionStatus === "pending" || paymentParam === "pending") {
      toast({ title: "⏳ Pagamento pendente", description: "Assim que confirmado, seu anúncio vai para aprovação da equipe VoltiCar." });
      return;
    }

    // If MP sent an approved payment ID, verify with our API and activate
    if (collectionId && (collectionStatus === "approved" || collectionStatus === null)) {
      apiFetch(`${BASE}/api/workshops/confirm-payment`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: collectionId }),
      })
        .then(r => r.json() as Promise<{ ok?: boolean; error?: string; status?: string }>)
        .then(data => {
          if (data.ok) {
            toast({ title: "✅ Pagamento confirmado!", description: "Seu anúncio foi para aprovação da equipe VoltiCar. Você receberá um e-mail quando estiver no ar." });
            import("@/lib/qr-tracker").then((m) =>
              m.trackQrConversion({
                kind: "payment_approved",
                ref_id: collectionId ?? undefined,
                metadata: { source: "mp_return" },
              }),
            ).catch(() => {});
            // Reload to refresh workshop status from session
            setTimeout(() => window.location.reload(), 1500);
            setTimeout(() => window.location.reload(), 1500);
          } else if (data.status && data.status !== "approved") {
            toast({ title: "⏳ Pagamento pendente", description: "Aguardando confirmação do pagamento. Volte em instantes." });
          } else {
            toast({ variant: "destructive", title: "Erro ao confirmar pagamento", description: data.error ?? "Tente novamente." });
          }
        })
        .catch(() => toast({ variant: "destructive", title: "Erro ao confirmar pagamento", description: "Sem conexão com o servidor." }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (!loading && !user) navigate("/entrar?returnTo=/painel"); }, [loading, user, navigate]);
  useEffect(() => { if (!loading && user && user.role !== "admin") navigate("/meu-painel"); }, [loading, user, navigate]);

  async function handleLogout() {
    await logout();
    navigate("/entrar");
  }


  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Zap className="h-5 w-5 animate-pulse text-primary" /> Carregando...
          </div>
        </div>
      </Layout>
    );
  }

  if (!user) return null;




  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="fluid-2xl font-bold">Painel de Controle</h1>
              {user.role === "admin" && <Badge className="bg-red-100 text-red-700 border-0">Admin</Badge>}
              {!user.emailVerified && (
                <Badge className="bg-amber-100 text-amber-700 border-0 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> E-mail não verificado
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground text-sm">
              Olá, <span className="font-medium text-foreground">{user.name}</span>
              {workshop && <> — <span className="text-primary font-medium">{workshop.name}</span></>}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {user.role === "admin" && (
              <Button variant="outline" size="sm" onClick={() => navigate("/admin")}><Settings className="h-4 w-4 mr-2" />Admin</Button>
            )}
            {workshop && (
              <Button variant="outline" size="sm" onClick={() => navigate(`/oficina/${workshop.slug}`)}>
                <Eye className="h-4 w-4 mr-2" />Ver Perfil Público
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={handleLogout} className="text-muted-foreground">
              <LogOut className="h-4 w-4 mr-2" />Sair
            </Button>
          </div>
        </div>

        <DraftsBanner />
        <MeusAnunciosPanel />

        {workshop ? (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <StatCard label="Avaliação" value={workshop.avgRating.toFixed(1)} sub={`${workshop.reviewCount} avaliações`} icon={Star} />
              <StatCard label="Visualizações" value={(workshop as { viewCount?: number }).viewCount ?? 0} sub="total de visitas ao perfil" icon={Eye} subColor="text-primary" />
              <StatCard label="Plano" value={workshop.plan.charAt(0).toUpperCase() + workshop.plan.slice(1)} sub={workshop.verified ? "✓ Verificada" : "Pendente verificação"} icon={Zap} />
              <StatCard label="Cliques WhatsApp" value={(workshop as { whatsappClickCount?: number }).whatsappClickCount ?? 0} sub="total de cliques" icon={MessageSquare} />
            </div>

            {/* Subscription status banner */}
            <SubscriptionBanner workshop={workshop} />

            {/* Pending review banner at top level */}
            {(workshop as { pendingReview?: boolean }).pendingReview && (
              <Alert className="border-amber-200 bg-amber-50 mb-6">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <AlertDescription className="text-amber-800 text-sm">
                  <span className="font-semibold">Perfil em revisão.</span> Suas alterações estão sendo analisadas. A oficina ficará oculta no marketplace até a aprovação do time VoltiCar.
                </AlertDescription>
              </Alert>
            )}

            {/* Tabs */}
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="mb-6 flex-wrap h-auto gap-1">
                <TabsTrigger value="leads" className="flex items-center gap-1.5"><Users className="h-4 w-4" />Leads</TabsTrigger>
                <TabsTrigger value="orcamentos" className="flex items-center gap-1.5"><FileText className="h-4 w-4" />Orçamentos</TabsTrigger>
                <TabsTrigger value="agenda" className="flex items-center gap-1.5"><Calendar className="h-4 w-4" />Agenda</TabsTrigger>
                <TabsTrigger value="servicos" className="flex items-center gap-1.5"><DollarSign className="h-4 w-4" />Serviços</TabsTrigger>
                <TabsTrigger value="desempenho" className="flex items-center gap-1.5"><BarChart2 className="h-4 w-4" />Desempenho</TabsTrigger>
                <TabsTrigger value="reviews" className="flex items-center gap-1.5"><Star className="h-4 w-4" />Avaliações</TabsTrigger>
                <TabsTrigger value="info" className="flex items-center gap-1.5"><LayoutDashboard className="h-4 w-4" />Oficina</TabsTrigger>
                <TabsTrigger value="eletropostos" className="flex items-center gap-1.5"><Zap className="h-4 w-4" />Eletropostos</TabsTrigger>
                <TabsTrigger value="account" className="flex items-center gap-1.5"><Settings className="h-4 w-4" />Conta</TabsTrigger>
                <TabsTrigger value="wordpress" className="flex items-center gap-1.5"><Globe className="h-4 w-4" />WordPress</TabsTrigger>
              </TabsList>
              <TabsContent value="leads"><LeadsTab workshopId={workshop.id} /></TabsContent>
              <TabsContent value="orcamentos"><WorkshopQuotesTab /></TabsContent>
              <TabsContent value="agenda"><AgendaTab workshopId={workshop.id} /></TabsContent>
              <TabsContent value="servicos"><ServicosTab workshopId={workshop.id} /></TabsContent>
              <TabsContent value="desempenho"><DesempenhoTab workshopId={workshop.id} workshop={workshop} /></TabsContent>
              <TabsContent value="reviews"><ReviewsTab workshopId={workshop.id} /></TabsContent>
              <TabsContent value="info"><WorkshopInfoTab workshopId={workshop.id} /></TabsContent>
              <TabsContent value="eletropostos"><MeusEletropostosTab /></TabsContent>
              <TabsContent value="account"><AccountTab /></TabsContent>
              <TabsContent value="wordpress"><WordPressTab workshop={workshop} /></TabsContent>
            </Tabs>
          </>
        ) : (
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="mb-6 flex-wrap h-auto gap-1">
              <TabsTrigger value="eletropostos" className="flex items-center gap-1.5"><Zap className="h-4 w-4" />Eletropostos</TabsTrigger>
              <TabsTrigger value="account"><Settings className="h-4 w-4 mr-1.5" />Conta</TabsTrigger>
            </TabsList>
            <TabsContent value="eletropostos"><MeusEletropostosTab /></TabsContent>
            <TabsContent value="account"><AccountTab /></TabsContent>
          </Tabs>
        )}
      </div>
    </Layout>
  );
}
