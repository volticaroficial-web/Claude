import { useState } from "react";
import { useLocation } from "wouter";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { useUserVehicles } from "@/hooks/use-garage";
import { requestQuote, resendEmailVerification } from "@/lib/quotes.functions";
import { Loader2, Car, FileText, AlertCircle, MailCheck, Activity, ClipboardList } from "lucide-react";
import { Switch } from "@/components/ui/switch";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  workshopId: number;
  workshopName: string;
  defaultVehicleId?: number;
}

export function RequestQuoteDialog({ open, onOpenChange, workshopId, workshopName, defaultVehicleId }: Props) {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data: vehicles, isLoading: loadingVehicles } = useUserVehicles(open && !!user);
  const [vehicleId, setVehicleId] = useState<number | undefined>(defaultVehicleId);
  const [clientPhone, setClientPhone] = useState(user?.phone ?? "");
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [verifySent, setVerifySent] = useState(false);
  const [shareObd, setShareObd] = useState(true);
  const [shareManual, setShareManual] = useState(true);
  const send = useServerFn(requestQuote);
  const resend = useServerFn(resendEmailVerification);

  if (!user) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Entre para pedir orçamento</DialogTitle>
            <DialogDescription>
              Você precisa estar logado para solicitar um orçamento à {workshopName}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button onClick={() => navigate(`/entrar?returnTo=${encodeURIComponent(window.location.pathname)}`)}>Entrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  async function submit() {
    setErr(null); setNeedsVerify(false);
    if (request.trim().length < 5) { setErr("Descreva brevemente o serviço (mín. 5 caracteres)."); return; }
    if (clientPhone.replace(/\D/g, "").length < 10) { setErr("Informe seu WhatsApp com DDD para a oficina conseguir falar com você após a aprovação."); return; }
    setBusy(true);
    try {
      const res = await send({ data: { workshop_id: workshopId, vehicle_id: effectiveVehicleId, client_request: request.trim(), client_phone: clientPhone.trim(), share_obd: shareObd, share_manual: shareManual } });
      import("@/lib/permission-nudge").then(m => m.nudgePushPermission("quote-action")).catch(() => {});
      onOpenChange(false);
      navigate(`/meu-painel/orcamentos?orcamento=${res.id}`);
    } catch (e: any) {
      const msg = String(e?.message ?? "");
      if (msg.toLowerCase().includes("e-mail") || msg.toLowerCase().includes("email") || e?.code === "email_not_verified") {
        setNeedsVerify(true);
        setErr(msg || "Confirme seu e-mail antes de pedir um orçamento.");
      } else {
        setErr(msg || "Falha ao enviar pedido");
      }
    } finally {
      setBusy(false);
    }
  }

  async function doResend() {
    setBusy(true);
    try { await resend({ data: {} } as any); setVerifySent(true); }
    catch (e: any) { setErr(e?.message ?? "Não foi possível reenviar agora"); }
    finally { setBusy(false); }
  }

  const effectiveVehicleId = vehicleId ?? defaultVehicleId ?? vehicles?.[0]?.vehicle.id;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><FileText className="w-5 h-5 text-primary" /> Pedir orçamento</DialogTitle>
          <DialogDescription>Solicite uma proposta para <span className="font-semibold text-foreground">{workshopName}</span>. Vamos enviar seus dados e veículo automaticamente.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-xs font-semibold text-muted-foreground uppercase mb-1.5 block">Veículo</Label>
            {loadingVehicles ? (
              <div className="text-sm text-muted-foreground flex items-center gap-2 py-2"><Loader2 className="w-4 h-4 animate-spin" /> Carregando sua garagem…</div>
            ) : !vehicles || vehicles.length === 0 ? (
              <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 text-sm flex gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-amber-900 font-medium">Nenhum veículo na garagem.</p>
                  <p className="text-amber-700 text-xs mt-0.5">Você pode pedir sem veículo, mas a oficina terá menos contexto.{" "}
                    <button onClick={() => { onOpenChange(false); navigate("/garagem"); }} className="underline font-semibold">Adicionar veículo</button>
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                {vehicles.map(v => {
                  const id = v.vehicle.id;
                  const label = v.brand?.name || v.vehicle.brandText || "—";
                  const model = v.model?.name || v.vehicle.modelText || "";
                  const year = v.version?.year || v.vehicle.purchaseYear || "";
                  const selected = (effectiveVehicleId ?? null) === id;
                  return (
                    <button key={id} type="button" onClick={() => setVehicleId(id)} className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg border transition ${selected ? "border-primary bg-primary/5" : "border-gray-200 hover:border-gray-300"}`}>
                      <Car className={`w-4 h-4 ${selected ? "text-primary" : "text-muted-foreground"}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{label} {model} <span className="text-muted-foreground font-normal">{year}</span></p>
                        {v.vehicle.licensePlate && <p className="text-xs text-muted-foreground">{v.vehicle.licensePlate}</p>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="request" className="text-xs font-semibold text-muted-foreground uppercase mb-1.5 block">O que você precisa?</Label>
            <Textarea
              id="request"
              value={request}
              onChange={e => setRequest(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Ex: Revisão de 20.000 km, troca do filtro de cabine e diagnóstico de barulho na suspensão dianteira."
            />
            <p className="text-xs text-muted-foreground mt-1">{request.length}/2000 — quanto mais detalhe, mais preciso será o orçamento.</p>
          </div>

          <div>
            <Label htmlFor="client-phone" className="text-xs font-semibold text-muted-foreground uppercase mb-1.5 block">Seu WhatsApp</Label>
            <Input
              id="client-phone"
              value={clientPhone}
              onChange={e => setClientPhone(e.target.value)}
              placeholder="(11) 99999-9999"
              inputMode="tel"
              autoComplete="tel"
            />
          </div>

          {/* Compartilhar relatório manual + OBD com a oficina */}
          {effectiveVehicleId && (
            <div className="space-y-2">
              <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/60 p-3">
                <div className="w-9 h-9 rounded-lg bg-sky-600 flex items-center justify-center shrink-0">
                  <ClipboardList className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-sky-900">Enviar relatório manual do veículo</p>
                    <Switch checked={shareManual} onCheckedChange={setShareManual} />
                  </div>
                  <p className="text-xs text-sky-800/80 mt-0.5 leading-snug">
                    Envia os dados que você cadastrou: KM, ano, cor, <strong>histórico de manutenções</strong> e total de despesas registradas. A oficina vê tudo no pedido.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-emerald-900">Enviar relatório OBD2 (diagnóstico)</p>
                    <Switch checked={shareObd} onCheckedChange={setShareObd} />
                  </div>
                  <p className="text-xs text-emerald-800/80 mt-0.5 leading-snug">
                    Envia os <strong>últimos códigos de falha (DTC)</strong>, leituras de sensores e VIN da última sessão OBD2. Ajuda a oficina a preparar um orçamento mais preciso.
                  </p>
                </div>
              </div>
            </div>
          )}

          {err && !needsVerify && <div className="bg-rose-50 border border-rose-100 text-rose-700 text-sm rounded-lg px-3 py-2">{err}</div>}
          {needsVerify && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
              <p className="font-semibold text-amber-900 flex items-center gap-1.5"><MailCheck className="w-4 h-4" /> Confirme seu e-mail</p>
              <p className="text-amber-800 text-xs mt-1">Para garantir que os orçamentos cheguem, precisamos validar <span className="font-semibold">{user.email}</span>.</p>
              {verifySent ? (
                <p className="text-emerald-700 text-xs mt-2 font-semibold">✓ Enviamos um link de confirmação. Cheque sua caixa de entrada e o spam.</p>
              ) : (
                <button onClick={doResend} disabled={busy} className="mt-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-md disabled:opacity-50">
                  Reenviar link de confirmação
                </button>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancelar</Button>
          <Button onClick={submit} disabled={busy} className="bg-primary text-white">
            {busy ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Enviando…</> : "Enviar pedido"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
