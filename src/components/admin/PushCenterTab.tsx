import { AppVersionCard } from "@/components/admin/AppVersionCard";
import { PushCalendar } from "@/components/admin/PushCalendar";
/**
 * Central de Push Notifications — Admin VoltiCar
 *
 * Composer + segmentação + preview de público + envio + histórico + templates.
 */
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Megaphone, Send, Users, Smartphone, Eye, Loader2, Plus, Trash2,
  CheckCircle2, AlertCircle, Search, BookmarkPlus, Bookmark, Wrench,
  BatteryCharging, Car, MapPin, User as UserIcon, Image as ImageIcon, Link2,
  Clock, CalendarClock, MousePointerClick, X,
} from "lucide-react";
import {
  previewPushAudience, sendPushCampaign, schedulePushCampaign, cancelPushCampaign,
  listPushCampaigns, getPushCampaignStats, listPushTemplates, savePushTemplate,
  deletePushTemplate, listPushCities, searchPushUsers, getPushDeviceStats, listPushDevices,
} from "@/lib/push-campaigns.functions";
import { listRecentPushAttempts } from "@/lib/push-registration.functions";

type Audience = "all" | "profile_type" | "city" | "user";
type ProfileType = "workshop" | "charging_station" | "garage";

interface Filter {
  audience: Audience;
  types?: ProfileType[];
  cities?: string[];
  auth_user_id?: string;
}

interface Campaign {
  id: number;
  title: string;
  body: string;
  url: string | null;
  image_url: string | null;
  target_filter: Filter;
  status: string;
  scheduled_at: string | null;
  audience_count: number;
  sent_count: number;
  failed_count: number;
  click_count: number;
  created_at: string;
  sent_at: string | null;
}

interface Template {
  id: number;
  name: string;
  title: string;
  body: string;
  url: string | null;
  image_url: string | null;
}

interface PushDevice {
  id: string;
  user_name: string | null;
  user_email: string | null;
  platform: string;
  provider: string;
  token_prefix: string;
  user_agent: string | null;
  updated_at: string | null;
}

export default function PushCenterTab() {
  const { toast } = useToast();
  const qc = useQueryClient();

  // Server function bindings
  const fnPreview = useServerFn(previewPushAudience);
  const fnSend = useServerFn(sendPushCampaign);
  const fnSchedule = useServerFn(schedulePushCampaign);
  const fnCancel = useServerFn(cancelPushCampaign);
  const fnList = useServerFn(listPushCampaigns);
  const fnStats = useServerFn(getPushCampaignStats);
  const fnListTpl = useServerFn(listPushTemplates);
  const fnSaveTpl = useServerFn(savePushTemplate);
  const fnDelTpl = useServerFn(deletePushTemplate);
  const fnCities = useServerFn(listPushCities);
  const fnSearchUsers = useServerFn(searchPushUsers);
  const fnDeviceStats = useServerFn(getPushDeviceStats);
  const fnListDevices = useServerFn(listPushDevices);
  const fnListAttempts = useServerFn(listRecentPushAttempts);

  // Stats globais de aparelhos conectados
  const deviceStatsQ = useQuery({
    queryKey: ["push-device-stats"],
    queryFn: () => fnDeviceStats({}),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const devicesQ = useQuery<PushDevice[]>({
    queryKey: ["push-devices"],
    queryFn: () => fnListDevices({}) as unknown as Promise<PushDevice[]>,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  type PushAttempt = {
    id: string; user_id: string | null; user_name: string | null; user_email: string | null;
    platform: string | null; provider: string | null; permission: string | null;
    step: string; status: string; reason: string | null; token_prefix: string | null;
    user_agent: string | null; app_build: string | null; created_at: string;
  };
  const attemptsQ = useQuery<PushAttempt[]>({
    queryKey: ["push-attempts"],
    queryFn: () => fnListAttempts({}) as unknown as Promise<PushAttempt[]>,
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  // Composer state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [audience, setAudience] = useState<Audience>("all");
  const [types, setTypes] = useState<ProfileType[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [userQuery, setUserQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<{ auth_user_id: string; name: string | null; email: string | null } | null>(null);

  const filter: Filter = useMemo(() => {
    if (audience === "all") return { audience };
    if (audience === "profile_type") return { audience, types };
    if (audience === "city") return { audience, cities };
    return { audience, auth_user_id: selectedUser?.auth_user_id };
  }, [audience, types, cities, selectedUser]);

  // Audience preview (debounced via React Query refetch on filter change)
  const previewQ = useQuery({
    queryKey: ["push-audience", filter],
    queryFn: () => fnPreview({ data: filter }),
    enabled:
      audience === "all" ||
      (audience === "profile_type" && types.length > 0) ||
      (audience === "city" && cities.length > 0) ||
      (audience === "user" && !!selectedUser),
    staleTime: 30_000,
  });

  // Cities
  const citiesQ = useQuery({
    queryKey: ["push-cities"],
    queryFn: () => fnCities({}),
    staleTime: 5 * 60_000,
  });

  // User search
  const userSearchQ = useQuery({
    queryKey: ["push-user-search", userQuery],
    queryFn: () => fnSearchUsers({ data: { q: userQuery } }),
    enabled: userQuery.length >= 2,
  });

  // History
  const historyQ = useQuery<Campaign[]>({
    queryKey: ["push-campaigns"],
    queryFn: () => fnList({}) as unknown as Promise<Campaign[]>,
  });

  // Templates
  const templatesQ = useQuery<Template[]>({
    queryKey: ["push-templates"],
    queryFn: () => fnListTpl({}) as unknown as Promise<Template[]>,
  });

  // Send
  const sendM = useMutation({
    mutationFn: () => fnSend({
      data: {
        title, body,
        url: url || null,
        image_url: imageUrl || null,
        target_filter: filter,
      },
    }),
    onSuccess: (r: any) => {
      toast({
        title: "Campanha enviada",
        description: `${r.sent} entregues · ${r.failed} falhas · ${r.devices} dispositivos`,
      });
      setTitle(""); setBody(""); setUrl(""); setImageUrl("");
      qc.invalidateQueries({ queryKey: ["push-campaigns"] });
    },
    onError: (e: any) =>
      toast({ title: "Erro ao enviar", description: e?.message ?? String(e), variant: "destructive" }),
  });

  // Schedule
  const [scheduleAt, setScheduleAt] = useState<string>(""); // datetime-local
  const scheduleM = useMutation({
    mutationFn: () => fnSchedule({
      data: {
        title, body,
        url: url || null,
        image_url: imageUrl || null,
        target_filter: filter,
        scheduled_at: new Date(scheduleAt).toISOString(),
      },
    }),
    onSuccess: () => {
      toast({ title: "Campanha agendada", description: `Será enviada em ${new Date(scheduleAt).toLocaleString("pt-BR")}` });
      setTitle(""); setBody(""); setUrl(""); setImageUrl(""); setScheduleAt("");
      qc.invalidateQueries({ queryKey: ["push-campaigns"] });
    },
    onError: (e: any) =>
      toast({ title: "Erro ao agendar", description: e?.message ?? String(e), variant: "destructive" }),
  });
  const cancelM = useMutation({
    mutationFn: (id: number) => fnCancel({ data: { id } }),
    onSuccess: () => {
      toast({ title: "Agendamento cancelado" });
      qc.invalidateQueries({ queryKey: ["push-campaigns"] });
    },
  });

  const [showTplDialog, setShowTplDialog] = useState(false);
  const [tplName, setTplName] = useState("");
  const saveTplM = useMutation({
    mutationFn: () => fnSaveTpl({
      data: { name: tplName, title, body, url: url || null, image_url: imageUrl || null },
    }),
    onSuccess: () => {
      toast({ title: "Template salvo" });
      setShowTplDialog(false); setTplName("");
      qc.invalidateQueries({ queryKey: ["push-templates"] });
    },
  });
  const delTplM = useMutation({
    mutationFn: (id: number) => fnDelTpl({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["push-templates"] }),
  });

  function loadTemplate(t: Template) {
    setTitle(t.title); setBody(t.body);
    setUrl(t.url ?? ""); setImageUrl(t.image_url ?? "");
    toast({ title: `Template "${t.name}" carregado` });
  }

  function toggleType(t: ProfileType) {
    setTypes((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);
  }
  function toggleCity(c: string) {
    setCities((prev) => prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]);
  }

  const canSend = title.trim() && body.trim() && !!previewQ.data && previewQ.data.users > 0;

  // Aba interna (mobile-first: "Enviar" primeiro)
  const [tab, setTab] = useState<string>("calendar");

  // Stats modal
  const [statsId, setStatsId] = useState<number | null>(null);
  const statsQ = useQuery({
    queryKey: ["push-stats", statsId],
    queryFn: () => fnStats({ data: { id: statsId! } }),
    enabled: !!statsId,
  });

  return (
    <div className="space-y-4 pb-24 lg:pb-0">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-purple-500" />
            Central de Push Notifications
          </h2>
          <p className="text-sm text-muted-foreground">
            Envie notificações para Android, iOS e Web com segmentação avançada.
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <TabsList className="inline-flex w-max min-w-full justify-start gap-1">
            <TabsTrigger value="calendar" className="text-xs sm:text-sm">
              <CalendarClock className="h-3.5 w-3.5 mr-1.5" />Calendário
            </TabsTrigger>
            <TabsTrigger value="send" className="text-xs sm:text-sm">
              <Send className="h-3.5 w-3.5 mr-1.5" />Enviar
            </TabsTrigger>
            <TabsTrigger value="history" className="text-xs sm:text-sm">
              <Clock className="h-3.5 w-3.5 mr-1.5" />Histórico
            </TabsTrigger>
            <TabsTrigger value="templates" className="text-xs sm:text-sm">
              <Bookmark className="h-3.5 w-3.5 mr-1.5" />Modelos
            </TabsTrigger>
            <TabsTrigger value="devices" className="text-xs sm:text-sm">
              <Smartphone className="h-3.5 w-3.5 mr-1.5" />Aparelhos
            </TabsTrigger>
            <TabsTrigger value="diagnostics" className="text-xs sm:text-sm">
              <AlertCircle className="h-3.5 w-3.5 mr-1.5" />Diagnóstico
            </TabsTrigger>
            <TabsTrigger value="version" className="text-xs sm:text-sm">
              <MousePointerClick className="h-3.5 w-3.5 mr-1.5" />Versão do app
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="calendar" className="mt-4">
          <PushCalendar />
        </TabsContent>

        <TabsContent value="send" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 space-y-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Compor mensagem</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <Label>Título <span className="text-xs text-muted-foreground">({title.length}/65)</span></Label>
                          <Input maxLength={65} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Novidades VoltiCar ⚡" />
                        </div>
                        <div>
                          <Label>Mensagem <span className="text-xs text-muted-foreground">({body.length}/240)</span></Label>
                          <textarea
                            maxLength={240}
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            placeholder="Texto principal da notificação"
                            className="w-full min-h-[80px] px-3 py-2 rounded-md border border-input bg-background text-sm"
                          />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <Label className="flex items-center gap-1"><Link2 className="h-3 w-3" /> Link de destino (opcional)</Label>
                            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/garagem ou https://..." />
                          </div>
                          <div>
                            <Label className="flex items-center gap-1"><ImageIcon className="h-3 w-3" /> Imagem (URL, opcional)</Label>
                            <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." />
                          </div>
                        </div>

                        {/* Segmentação */}
                        <div className="border-t pt-4">
                          <Label className="text-sm font-semibold mb-2 block">Público-alvo</Label>
                          <Select value={audience} onValueChange={(v) => setAudience(v as Audience)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">🌐 Todos os usuários com notificações ativas</SelectItem>
                              <SelectItem value="profile_type">🎯 Por tipo de perfil</SelectItem>
                              <SelectItem value="city">📍 Por cidade</SelectItem>
                              <SelectItem value="user">👤 Usuário específico</SelectItem>
                            </SelectContent>
                          </Select>

                          {audience === "profile_type" && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {([
                                { id: "workshop", label: "Donos de oficina", icon: Wrench },
                                { id: "charging_station", label: "Donos de eletroposto", icon: BatteryCharging },
                                { id: "garage", label: "Garagem (têm veículos)", icon: Car },
                              ] as const).map(({ id, label, icon: Icon }) => {
                                const active = types.includes(id);
                                return (
                                  <button
                                    key={id}
                                    type="button"
                                    onClick={() => toggleType(id)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                                      active ? "bg-purple-500 text-white border-purple-500" : "bg-background border-input hover:bg-muted"
                                    }`}
                                  >
                                    <Icon className="h-3.5 w-3.5" />{label}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {audience === "city" && (
                            <div className="mt-3 space-y-2">
                              <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-2 border rounded-md">
                                {(citiesQ.data ?? []).map((c) => {
                                  const active = cities.includes(c);
                                  return (
                                    <button
                                      key={c}
                                      type="button"
                                      onClick={() => toggleCity(c)}
                                      className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs border ${
                                        active ? "bg-purple-500 text-white border-purple-500" : "bg-background border-input hover:bg-muted"
                                      }`}
                                    >
                                      <MapPin className="h-3 w-3" />{c}
                                    </button>
                                  );
                                })}
                                {(citiesQ.data ?? []).length === 0 && (
                                  <span className="text-xs text-muted-foreground">Nenhuma cidade cadastrada</span>
                                )}
                              </div>
                              {cities.length > 0 && (
                                <p className="text-xs text-muted-foreground">{cities.length} cidade(s) selecionada(s)</p>
                              )}
                            </div>
                          )}

                          {audience === "user" && (
                            <div className="mt-3 space-y-2">
                              <div className="relative">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                  className="pl-9"
                                  placeholder="Buscar por nome, e-mail ou telefone"
                                  value={userQuery}
                                  onChange={(e) => { setUserQuery(e.target.value); setSelectedUser(null); }}
                                />
                              </div>
                              {userQuery.length >= 2 && !selectedUser && (
                                <div className="border rounded-md max-h-48 overflow-y-auto divide-y">
                                  {(userSearchQ.data ?? []).map((u) => (
                                    <button
                                      key={u.auth_user_id}
                                      type="button"
                                      onClick={() => { setSelectedUser(u); setUserQuery(u.name ?? u.email ?? ""); }}
                                      className="w-full text-left px-3 py-2 hover:bg-muted text-sm"
                                    >
                                      <div className="font-medium">{u.name ?? "(sem nome)"}</div>
                                      <div className="text-xs text-muted-foreground">{u.email} {u.phone ? `· ${u.phone}` : ""}</div>
                                    </button>
                                  ))}
                                  {(userSearchQ.data ?? []).length === 0 && !userSearchQ.isLoading && (
                                    <div className="px-3 py-2 text-xs text-muted-foreground">Nenhum usuário encontrado</div>
                                  )}
                                </div>
                              )}
                              {selectedUser && (
                                <div className="flex items-center justify-between p-2 bg-purple-50 border border-purple-200 rounded-md">
                                  <div className="text-sm">
                                    <div className="font-medium flex items-center gap-1"><UserIcon className="h-3.5 w-3.5" />{selectedUser.name ?? "(sem nome)"}</div>
                                    <div className="text-xs text-muted-foreground">{selectedUser.email}</div>
                                  </div>
                                  <Button size="sm" variant="ghost" onClick={() => { setSelectedUser(null); setUserQuery(""); }}>Trocar</Button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Audiência estimada */}
                        <div className="bg-muted/40 rounded-lg p-3 flex items-center gap-3">
                          {previewQ.isFetching ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Users className="h-5 w-5 text-purple-500" />
                          )}
                          <div className="text-sm">
                            {previewQ.data ? (
                              <>
                                <span className="font-semibold">{previewQ.data.users}</span> usuário(s) alcançável(is) ·
                                <Smartphone className="inline h-3.5 w-3.5 mx-1" />
                                <span className="font-semibold">{previewQ.data.devices}</span> dispositivo(s)
                              </>
                            ) : (
                              <span className="text-muted-foreground">Selecione o público para ver o alcance</span>
                            )}
                          </div>
                        </div>

                        {/* Agendamento */}
                        <div className="border-t pt-4 space-y-2">
                          <Label className="text-sm font-semibold flex items-center gap-1.5">
                            <CalendarClock className="h-4 w-4 text-purple-500" />
                            Agendar envio (opcional)
                          </Label>
                          <div className="flex gap-2 items-center flex-wrap">
                            <Input
                              type="datetime-local"
                              value={scheduleAt}
                              onChange={(e) => setScheduleAt(e.target.value)}
                              className="w-auto"
                              min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
                            />
                            {scheduleAt && (
                              <Button variant="ghost" size="sm" onClick={() => setScheduleAt("")}>
                                <X className="h-3.5 w-3.5 mr-1" />Limpar
                              </Button>
                            )}
                            <p className="text-xs text-muted-foreground">
                              Fuso: {Intl.DateTimeFormat().resolvedOptions().timeZone}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2">
                          {scheduleAt ? (
                            <Button
                              onClick={() => scheduleM.mutate()}
                              disabled={!canSend || scheduleM.isPending}
                              className="bg-purple-600 hover:bg-purple-700"
                            >
                              {scheduleM.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CalendarClock className="h-4 w-4 mr-2" />}
                              Agendar campanha
                            </Button>
                          ) : (
                            <Button
                              onClick={() => sendM.mutate()}
                              disabled={!canSend || sendM.isPending}
                              className="bg-purple-600 hover:bg-purple-700"
                            >
                              {sendM.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                              Enviar agora
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            disabled={!title || !body}
                            onClick={() => setShowTplDialog(true)}
                          >
                            <BookmarkPlus className="h-4 w-4 mr-2" />
                            Salvar como template
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
            </div>
            <div className="space-y-4">
                      <Card>
                        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Eye className="h-4 w-4" />Pré-visualização</CardTitle></CardHeader>
                        <CardContent>
                          <div className="rounded-xl border bg-gradient-to-br from-slate-50 to-slate-100 p-3 shadow-sm">
                            <div className="flex items-start gap-2.5">
                              <div className="h-10 w-10 rounded-lg bg-green-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">V</div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-700">VoltiCar</span>
                                  <span className="text-[10px] text-slate-500">agora</span>
                                </div>
                                <div className="text-sm font-semibold text-slate-900 mt-0.5 break-words">
                                  {title || "Título da notificação"}
                                </div>
                                <div className="text-xs text-slate-700 mt-0.5 break-words line-clamp-3">
                                  {body || "A mensagem aparecerá aqui."}
                                </div>
                                {imageUrl && (
                                  <img src={imageUrl} alt="" className="mt-2 rounded-md w-full max-h-32 object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                                )}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
              <div className="hidden lg:block">
                        <Card>
                          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Bookmark className="h-4 w-4" />Templates salvos</CardTitle></CardHeader>
                          <CardContent className="space-y-2">
                            {(templatesQ.data ?? []).length === 0 && (
                              <p className="text-xs text-muted-foreground">Nenhum template salvo ainda.</p>
                            )}
                            {(templatesQ.data ?? []).map((t) => (
                              <div key={t.id} className="flex items-center justify-between gap-2 p-2 border rounded-md hover:bg-muted/40">
                                <button onClick={() => loadTemplate(t)} className="flex-1 text-left">
                                  <div className="text-sm font-medium">{t.name}</div>
                                  <div className="text-xs text-muted-foreground truncate">{t.title}</div>
                                </button>
                                <Button size="icon" variant="ghost" onClick={() => delTplM.mutate(t.id)}>
                                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                                </Button>
                              </div>
                            ))}
                          </CardContent>
                        </Card>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Megaphone className="h-4 w-4" /> Histórico de campanhas
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {/* Cartões (mobile) */}
                    <div className="md:hidden space-y-2">
                      {historyQ.isLoading ? (
                        <div className="py-6 text-center"><Loader2 className="h-5 w-5 animate-spin inline" /></div>
                      ) : (historyQ.data ?? []).length === 0 ? (
                        <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma campanha ainda</p>
                      ) : (historyQ.data ?? []).map((c) => {
                        const ctr = c.sent_count > 0 ? (c.click_count / c.sent_count) * 100 : 0;
                        const when = c.status === "scheduled" ? (c.scheduled_at as string | null) : c.sent_at ?? c.created_at;
                        return (
                          <div key={c.id} className="rounded-lg border p-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-medium text-sm truncate">{c.title}</div>
                                <div className="text-xs text-muted-foreground truncate">{labelForFilter(c.target_filter)}</div>
                              </div>
                              <StatusBadge status={c.status} />
                            </div>
                            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
                              <div className="rounded-md bg-muted/40 p-2">
                                <div className="font-semibold text-foreground">{c.audience_count}</div>
                                <div className="text-muted-foreground">Alcance</div>
                              </div>
                              <div className="rounded-md bg-muted/40 p-2">
                                <div className="font-semibold text-green-700">{c.sent_count}</div>
                                <div className="text-muted-foreground">Entregues</div>
                              </div>
                              <div className="rounded-md bg-muted/40 p-2">
                                <div className="font-semibold text-foreground">{c.click_count}</div>
                                <div className="text-muted-foreground">Cliques {ctr.toFixed(0)}%</div>
                              </div>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <span className="text-[11px] text-muted-foreground">
                                {when ? new Date(when).toLocaleString("pt-BR") : "—"}
                              </span>
                              <div className="flex gap-1">
                                <Button size="sm" variant="outline" onClick={() => setStatsId(c.id)}>
                                  <Eye className="h-3.5 w-3.5 mr-1" />Detalhes
                                </Button>
                                {c.status === "scheduled" && (
                                  <Button size="sm" variant="ghost" onClick={() => cancelM.mutate(c.id)}>
                                    <X className="h-3.5 w-3.5 text-red-500" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 border-b">
                          <tr>
                            {["Título", "Público", "Status", "Alcance", "Entregues", "Cliques (CTR)", "Quando", "Ações"].map((h) => (
                              <th key={h} className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground uppercase">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {historyQ.isLoading ? (
                            <tr><td colSpan={8} className="px-3 py-6 text-center"><Loader2 className="h-5 w-5 animate-spin inline" /></td></tr>
                          ) : (historyQ.data ?? []).length === 0 ? (
                            <tr><td colSpan={8} className="px-3 py-10 text-center text-muted-foreground">Nenhuma campanha ainda</td></tr>
                          ) : (historyQ.data ?? []).map((c) => {
                            const ctr = c.sent_count > 0 ? (c.click_count / c.sent_count) * 100 : 0;
                            const when = c.status === "scheduled" ? c.scheduled_at as any : c.sent_at ?? c.created_at;
                            return (
                            <tr key={c.id} className="hover:bg-muted/30">
                              <td className="px-3 py-2 font-medium max-w-[240px] truncate" title={c.title}>{c.title}</td>
                              <td className="px-3 py-2 text-xs">
                                <Badge variant="secondary">{labelForFilter(c.target_filter)}</Badge>
                              </td>
                              <td className="px-3 py-2 text-xs"><StatusBadge status={c.status} /></td>
                              <td className="px-3 py-2 text-xs">{c.audience_count}</td>
                              <td className="px-3 py-2 text-xs text-green-700 font-medium">
                                {c.sent_count}{c.failed_count > 0 && <span className="text-red-600 ml-1">/ {c.failed_count}f</span>}
                              </td>
                              <td className="px-3 py-2 text-xs">
                                <span className="font-medium">{c.click_count}</span>
                                <span className="text-muted-foreground ml-1">({ctr.toFixed(1)}%)</span>
                              </td>
                              <td className="px-3 py-2 text-xs text-muted-foreground whitespace-nowrap">
                                {when ? new Date(when).toLocaleString("pt-BR") : "—"}
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex gap-1">
                                  <Button size="sm" variant="ghost" onClick={() => setStatsId(c.id)} title="Ver estatísticas">
                                    <Eye className="h-3.5 w-3.5" />
                                  </Button>
                                  {c.status === "scheduled" && (
                                    <Button size="sm" variant="ghost" onClick={() => cancelM.mutate(c.id)} title="Cancelar agendamento">
                                      <X className="h-3.5 w-3.5 text-red-500" />
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
        </TabsContent>

        <TabsContent value="templates" className="mt-4">
                    <Card>
                      <CardHeader><CardTitle className="text-base flex items-center gap-2"><Bookmark className="h-4 w-4" />Templates salvos</CardTitle></CardHeader>
                      <CardContent className="space-y-2">
                        {(templatesQ.data ?? []).length === 0 && (
                          <p className="text-xs text-muted-foreground">Nenhum template salvo ainda.</p>
                        )}
                        {(templatesQ.data ?? []).map((t) => (
                          <div key={t.id} className="flex items-center justify-between gap-2 p-2 border rounded-md hover:bg-muted/40">
                            <button onClick={() => loadTemplate(t)} className="flex-1 text-left">
                              <div className="text-sm font-medium">{t.name}</div>
                              <div className="text-xs text-muted-foreground truncate">{t.title}</div>
                            </button>
                            <Button size="icon" variant="ghost" onClick={() => delTplM.mutate(t.id)}>
                              <Trash2 className="h-3.5 w-3.5 text-red-500" />
                            </Button>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
        </TabsContent>

        <TabsContent value="devices" className="mt-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Smartphone className="h-4 w-4 text-purple-500" />
                      Aparelhos conectados
                      {deviceStatsQ.isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {deviceStatsQ.data ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-sm">
                        <div className="rounded-lg border bg-muted/30 p-3">
                          <div className="text-2xl font-semibold">{deviceStatsQ.data.total_devices}</div>
                          <div className="text-xs text-muted-foreground">Dispositivos totais</div>
                        </div>
                        <div className="rounded-lg border bg-muted/30 p-3">
                          <div className="text-2xl font-semibold">{deviceStatsQ.data.total_users}</div>
                          <div className="text-xs text-muted-foreground">Usuários únicos</div>
                        </div>
                        <div className="rounded-lg border bg-muted/30 p-3">
                          <div className="text-2xl font-semibold text-green-600">{deviceStatsQ.data.by_platform.android}</div>
                          <div className="text-xs text-muted-foreground">Android (FCM)</div>
                        </div>
                        <div className="rounded-lg border bg-muted/30 p-3">
                          <div className="text-2xl font-semibold text-slate-600">{deviceStatsQ.data.by_platform.ios}</div>
                          <div className="text-xs text-muted-foreground">iOS (APNs)</div>
                        </div>
                        <div className="rounded-lg border bg-muted/30 p-3">
                          <div className="text-2xl font-semibold text-blue-600">{deviceStatsQ.data.by_platform.web}</div>
                          <div className="text-xs text-muted-foreground">Web Push</div>
                        </div>
                        <div className="rounded-lg border bg-muted/30 p-3">
                          <div className="text-2xl font-semibold text-purple-600">+{deviceStatsQ.data.registered_last_24h}</div>
                          <div className="text-xs text-muted-foreground">Novos em 24h ({deviceStatsQ.data.registered_last_7d} em 7d)</div>
                        </div>
                      </div>
                    ) : deviceStatsQ.isLoading ? (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Carregando estatísticas...
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Sem dados disponíveis.</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-3">
                      Cada aparelho que aceita a permissão de notificação registra um token aqui. Sem registros = nenhum push é entregue.
                      Atualiza automaticamente a cada minuto.
                    </p>
                    {/* Cartões (mobile) */}
                    <div className="mt-4 space-y-2 md:hidden">
                      {devicesQ.data && devicesQ.data.length > 0 ? devicesQ.data.map((device) => (
                        <div key={device.id} className="rounded-lg border p-3 text-sm">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium truncate">{device.user_name ?? device.user_email ?? "Usuário"}</div>
                              {device.user_email && <div className="text-xs text-muted-foreground truncate">{device.user_email}</div>}
                            </div>
                            <Badge variant="secondary" className="shrink-0">{device.platform}/{device.provider}</Badge>
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-muted-foreground break-all">{device.token_prefix}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {device.updated_at ? new Date(device.updated_at).toLocaleString("pt-BR") : "—"}
                          </div>
                        </div>
                      )) : (
                        <p className="text-sm text-muted-foreground">
                          Nenhum aparelho registrado ainda. Abra o app no celular, aceite a permissão e faça login novamente.
                        </p>
                      )}
                    </div>
                    <div className="mt-4 hidden md:block overflow-x-auto rounded-md border">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 text-left font-medium">Usuário</th>
                            <th className="px-3 py-2 text-left font-medium">Plataforma</th>
                            <th className="px-3 py-2 text-left font-medium">Token</th>
                            <th className="px-3 py-2 text-left font-medium">Atualizado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {devicesQ.data && devicesQ.data.length > 0 ? devicesQ.data.map((device) => (
                            <tr key={device.id} className="border-t">
                              <td className="px-3 py-2">
                                <div className="font-medium">{device.user_name ?? device.user_email ?? "Usuário"}</div>
                                {device.user_email && <div className="text-xs text-muted-foreground">{device.user_email}</div>}
                              </td>
                              <td className="px-3 py-2">
                                <Badge variant="secondary">{device.platform}/{device.provider}</Badge>
                              </td>
                              <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{device.token_prefix}</td>
                              <td className="px-3 py-2 text-xs text-muted-foreground">
                                {device.updated_at ? new Date(device.updated_at).toLocaleString("pt-BR") : "—"}
                              </td>
                            </tr>
                          )) : (
                            <tr>
                              <td className="px-3 py-4 text-sm text-muted-foreground" colSpan={4}>
                                Nenhum aparelho registrado ainda. Abra o app publicado no celular, aceite a permissão e faça login novamente.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
        </TabsContent>

        <TabsContent value="diagnostics" className="mt-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-amber-500" />
                      Últimas tentativas de registro
                      {attemptsQ.isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground mb-3">
                      Cada vez que um aparelho tenta ativar notificações, o app registra aqui o passo (permissão / token / save / verify),
                      o status e o motivo do erro quando falha. Use para diagnosticar por que um celular não aparece em "Aparelhos conectados".
                    </p>
                    {/* Cartões (mobile) */}
                    <div className="space-y-2 md:hidden">
                      {attemptsQ.data && attemptsQ.data.length > 0 ? attemptsQ.data.map((a) => (
                        <div key={a.id} className="rounded-lg border p-3 text-sm">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium truncate">{a.user_name ?? a.user_email ?? "—"}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {new Date(a.created_at).toLocaleString("pt-BR")} · {a.platform ?? "—"}/{a.provider ?? "—"}
                              </div>
                            </div>
                            {a.status === "ok" ? (
                              <Badge className="bg-emerald-600 shrink-0">ok</Badge>
                            ) : a.status === "fail" ? (
                              <Badge variant="destructive" className="shrink-0">fail</Badge>
                            ) : (
                              <Badge variant="secondary" className="shrink-0">{a.status}</Badge>
                            )}
                          </div>
                          <div className="mt-1 text-xs">
                            <span className="text-muted-foreground">etapa:</span> {a.step}
                            {a.permission && <span className="text-muted-foreground"> · perm: {a.permission}</span>}
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground break-words">
                            {a.reason ?? (a.token_prefix ? `token: ${a.token_prefix}…` : "—")}
                          </div>
                        </div>
                      )) : (
                        <p className="text-sm text-muted-foreground">
                          Nenhuma tentativa registrada ainda. Abra o app no celular e tente ativar notificações.
                        </p>
                      )}
                    </div>
                    <div className="hidden md:block overflow-x-auto rounded-md border">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 text-left font-medium">Quando</th>
                            <th className="px-3 py-2 text-left font-medium">Usuário</th>
                            <th className="px-3 py-2 text-left font-medium">Plataforma</th>
                            <th className="px-3 py-2 text-left font-medium">Etapa</th>
                            <th className="px-3 py-2 text-left font-medium">Status</th>
                            <th className="px-3 py-2 text-left font-medium">Motivo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {attemptsQ.data && attemptsQ.data.length > 0 ? attemptsQ.data.map((a) => (
                            <tr key={a.id} className="border-t align-top">
                              <td className="px-3 py-2 text-xs text-muted-foreground whitespace-nowrap">
                                {new Date(a.created_at).toLocaleString("pt-BR")}
                              </td>
                              <td className="px-3 py-2">
                                <div className="font-medium">{a.user_name ?? a.user_email ?? "—"}</div>
                                {a.user_email && <div className="text-xs text-muted-foreground">{a.user_email}</div>}
                              </td>
                              <td className="px-3 py-2 text-xs">
                                <Badge variant="secondary">{a.platform ?? "—"}/{a.provider ?? "—"}</Badge>
                                {a.permission && <div className="text-muted-foreground mt-1">perm: {a.permission}</div>}
                              </td>
                              <td className="px-3 py-2 text-xs">{a.step}</td>
                              <td className="px-3 py-2 text-xs">
                                {a.status === "ok" ? (
                                  <Badge className="bg-emerald-600">ok</Badge>
                                ) : a.status === "fail" ? (
                                  <Badge variant="destructive">fail</Badge>
                                ) : (
                                  <Badge variant="secondary">{a.status}</Badge>
                                )}
                              </td>
                              <td className="px-3 py-2 text-xs text-muted-foreground max-w-[28rem] break-words">
                                {a.reason ?? (a.token_prefix ? `token: ${a.token_prefix}…` : "—")}
                              </td>
                            </tr>
                          )) : (
                            <tr>
                              <td className="px-3 py-4 text-sm text-muted-foreground" colSpan={6}>
                                Nenhuma tentativa registrada ainda. Abra o app no celular e tente ativar notificações.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
        </TabsContent>

        <TabsContent value="version" className="mt-4">
          <AppVersionCard />
        </TabsContent>
      </Tabs>

      {/* Barra de ação fixa (mobile) — envio sempre ao alcance */}
      {tab === "send" && (
        <div
          className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur px-3 pt-2"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.5rem)" }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 text-xs text-muted-foreground">
              {previewQ.isFetching ? (
                <span className="flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />Calculando público…</span>
              ) : previewQ.data ? (
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-purple-500" />
                  <span className="font-semibold text-foreground">{previewQ.data.devices}</span> aparelho(s) ·{" "}
                  {previewQ.data.users} usuário(s)
                </span>
              ) : (
                <span>Selecione o público</span>
              )}
            </div>
            <Button
              size="sm"
              className="shrink-0 bg-purple-600 hover:bg-purple-700"
              disabled={!canSend || sendM.isPending || scheduleM.isPending}
              onClick={() => (scheduleAt ? scheduleM.mutate() : sendM.mutate())}
            >
              {sendM.isPending || scheduleM.isPending ? (
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              ) : scheduleAt ? (
                <CalendarClock className="h-4 w-4 mr-1.5" />
              ) : (
                <Send className="h-4 w-4 mr-1.5" />
              )}
              {scheduleAt ? "Agendar" : "Enviar agora"}
            </Button>
          </div>
        </div>
      )}

      {/* Template save dialog */}
      <Dialog open={showTplDialog} onOpenChange={setShowTplDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Salvar template</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label>Nome do template</Label>
            <Input value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Ex: Promoção semanal" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTplDialog(false)}>Cancelar</Button>
            <Button onClick={() => saveTplM.mutate()} disabled={!tplName || saveTplM.isPending}>
              {saveTplM.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stats dialog */}
      <Dialog open={!!statsId} onOpenChange={(v) => !v && setStatsId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Estatísticas da campanha</DialogTitle></DialogHeader>
          {statsQ.isLoading ? (
            <Loader2 className="h-6 w-6 animate-spin mx-auto" />
          ) : statsQ.data && (
            <div className="space-y-3">
              <div className="p-3 bg-muted/40 rounded-md">
                <div className="font-semibold">{(statsQ.data as any).campaign?.title}</div>
                <div className="text-sm text-muted-foreground mt-1">{(statsQ.data as any).campaign?.body}</div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <StatBox icon={CheckCircle2} label="Entregues" value={(statsQ.data as any).byStatus?.sent ?? 0} color="text-green-600" />
                <StatBox icon={AlertCircle} label="Falhas" value={(statsQ.data as any).byStatus?.failed ?? 0} color="text-red-600" />
                <StatBox icon={AlertCircle} label="Token expirado" value={(statsQ.data as any).byStatus?.expired ?? 0} color="text-amber-600" />
                <StatBox icon={Eye} label="Cliques" value={(statsQ.data as any).clicks ?? 0} color="text-blue-600" />
              </div>
              <div>
                <Label className="text-xs">Por plataforma</Label>
                <div className="flex gap-2 mt-1 flex-wrap">
                  {Object.entries((statsQ.data as any).byPlatform ?? {}).map(([k, v]) => (
                    <Badge key={k} variant="outline">{k}: {String(v)}</Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatsId(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}


function StatBox({ icon: Icon, label, value, color }: { icon: any; label: string; value: number; color: string }) {
  return (
    <div className="border rounded-md p-3">
      <div className={`flex items-center gap-1.5 text-xs ${color}`}><Icon className="h-3.5 w-3.5" />{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}

function labelForFilter(f: Filter): string {
  if (!f) return "todos";
  if (f.audience === "all") return "Todos";
  if (f.audience === "profile_type") return `Perfis: ${(f.types ?? []).join(", ")}`;
  if (f.audience === "city") return `Cidades: ${(f.cities ?? []).slice(0, 3).join(", ")}${(f.cities ?? []).length > 3 ? "..." : ""}`;
  if (f.audience === "user") return "1 usuário";
  return "—";
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    draft: { label: "Rascunho", cls: "bg-gray-100 text-gray-700" },
    scheduled: { label: "Agendada", cls: "bg-blue-100 text-blue-700" },
    sending: { label: "Enviando", cls: "bg-amber-100 text-amber-700" },
    sent: { label: "Enviada", cls: "bg-green-100 text-green-700" },
    failed: { label: "Falhou", cls: "bg-red-100 text-red-700" },
    cancelled: { label: "Cancelada", cls: "bg-slate-100 text-slate-600" },
  };
  const s = map[status] ?? { label: status, cls: "bg-gray-100 text-gray-700" };
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${s.cls}`}>{s.label}</span>;
}
