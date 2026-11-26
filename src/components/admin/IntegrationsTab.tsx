import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Mail, CreditCard, ShoppingBag, CheckCircle2, XCircle, Zap, Plug } from "lucide-react";
import { testSmtp } from "@/lib/email.functions";
import { createMpPreference } from "@/lib/mp.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Result = { ok: boolean; msg: string } | null;

export default function IntegrationsTab() {
  const [smtpState, setSmtpState] = useState<{ loading: boolean; result: Result }>({ loading: false, result: null });
  const [mpState, setMpState] = useState<{ loading: boolean; result: Result }>({ loading: false, result: null });
  const [wcState, setWcState] = useState<{ loading: boolean; result: Result }>({ loading: false, result: null });
  const [ocmState, setOcmState] = useState<{ loading: boolean; result: Result }>({ loading: false, result: null });
  const [aneelState, setAneelState] = useState<{ loading: boolean; result: Result }>({ loading: false, result: null });

  const testSmtpFn = useServerFn(testSmtp);
  const createMpFn = useServerFn(createMpPreference);

  async function handleSmtp() {
    setSmtpState({ loading: true, result: null });
    try {
      const r = await testSmtpFn({ data: {} as never });
      setSmtpState({ loading: false, result: { ok: true, msg: `E-mail enviado para ${r.sentTo}` } });
      toast.success("E-mail de teste enviado!");
    } catch (e: any) {
      setSmtpState({ loading: false, result: { ok: false, msg: e?.message || "Falha" } });
      toast.error("Falha no envio de e-mail");
    }
  }

  async function handleMp() {
    setMpState({ loading: true, result: null });
    try {
      const r = await createMpFn({
        data: {
          items: [{ title: "Teste de Integração — VoltiCar", quantity: 1, unit_price: 1.0 }],
          metadata: { test: true },
        },
      });
      setMpState({ loading: false, result: { ok: true, msg: `Preference criada: ${r.id}` } });
      if (r.init_point) window.open(r.init_point, "_blank");
      toast.success("Mercado Pago OK");
    } catch (e: any) {
      setMpState({ loading: false, result: { ok: false, msg: e?.message || "Falha" } });
      toast.error("Falha no Mercado Pago");
    }
  }

  async function handleWc() {
    setWcState({ loading: true, result: null });
    try {
      const { data: sess } = await supabase.auth.getSession();
      const res = await fetch("/api/public/sync/woocommerce", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "",
          authorization: `Bearer ${sess.session?.access_token ?? ""}`,
        },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setWcState({ loading: false, result: { ok: true, msg: `Sincronizados: ${body.count ?? "?"} produtos` } });
      toast.success("WooCommerce sincronizado");
    } catch (e: any) {
      setWcState({ loading: false, result: { ok: false, msg: e?.message || "Falha" } });
      toast.error("Falha no WooCommerce");
    }
  }

  async function syncStations(
    path: string,
    setState: typeof setOcmState,
    label: string,
    fullQuery = "",
  ) {
    setState({ loading: true, result: null });
    try {
      const res = await fetch(`/api/public/sync/${path}${fullQuery}`, {
        method: "POST",
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "" },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      const msg = `Upsert: ${body.upserted ?? 0} · Erros: ${body.errors ?? 0}`;
      setState({ loading: false, result: { ok: true, msg } });
      toast.success(`${label} sincronizado`);
    } catch (e: any) {
      setState({ loading: false, result: { ok: false, msg: e?.message || "Falha" } });
      toast.error(`Falha no ${label}`);
    }
  }

  const renderResult = (r: Result) =>
    r && (
      <div className={`flex items-center gap-2 text-sm mt-2 ${r.ok ? "text-green-600" : "text-red-600"}`}>
        {r.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
        <span>{r.msg}</span>
      </div>
    );

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <Mail className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">SMTP Hostinger</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Envia um e-mail de boas-vindas de teste para o seu endereço.
        </p>
        <Button onClick={handleSmtp} disabled={smtpState.loading} className="w-full">
          {smtpState.loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Enviar e-mail de teste
        </Button>
        {renderResult(smtpState.result)}
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <CreditCard className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Mercado Pago</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Cria uma preferência de pagamento de teste (R$ 1,00) e abre o checkout.
        </p>
        <Button onClick={handleMp} disabled={mpState.loading} className="w-full">
          {mpState.loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Testar checkout
        </Button>
        {renderResult(mpState.result)}
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <ShoppingBag className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">WooCommerce</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Sincroniza os produtos da loja e atualiza o cache de classificados.
        </p>
        <Button onClick={handleWc} disabled={wcState.loading} className="w-full">
          {wcState.loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Sincronizar agora
        </Button>
        {renderResult(wcState.result)}
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <Zap className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Open Charge Map</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Sync completo dos eletropostos do OCM (Brasil, ~4-5 mil pontos).
        </p>
        <Button
          onClick={() => syncStations("charging-stations", setOcmState, "OCM", "?full=1")}
          disabled={ocmState.loading}
          className="w-full"
        >
          {ocmState.loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Sincronizar OCM (completo)
        </Button>
        {renderResult(ocmState.result)}
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <Plug className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">ANEEL (dados oficiais)</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Importa a base pública da ANEEL — ~5 mil eletropostos oficiais no Brasil.
        </p>
        <Button
          onClick={() => syncStations("aneel-stations", setAneelState, "ANEEL")}
          disabled={aneelState.loading}
          className="w-full"
        >
          {aneelState.loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Sincronizar ANEEL
        </Button>
        {renderResult(aneelState.result)}
      </Card>
    </div>
  );
}
