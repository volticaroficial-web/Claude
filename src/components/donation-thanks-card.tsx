import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getDonationStatus, reconcileDonationPayment } from "@/lib/donation.functions";
import { CheckCircle2, Clock, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  refId: string;
  onClose: () => void;
}

export function DonationThanksCard({ refId, onClose }: Props) {
  const call = useServerFn(getDonationStatus);
  const reconcile = useServerFn(reconcileDonationPayment);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: any;
    async function poll() {
      try {
        const params = new URLSearchParams(window.location.search);
        const paymentId = params.get("payment_id") || params.get("collection_id");
        const shouldReconcile = tries === 0 || tries % 5 === 0;
        const r: any = shouldReconcile
          ? await reconcile({ data: { ref: refId, paymentId } })
          : await call({ data: { ref: refId } });
        if (cancelled) return;
        setData(r);
        setLoading(false);
        if (r?.status === "approved") {
          window.dispatchEvent(new CustomEvent("volticar:donation-confirmed"));
        }
        if (r && r.status !== "approved" && tries < 40) {
          timer = setTimeout(() => setTries((t) => t + 1), 3000);
        } else if (!r && tries < 10) {
          timer = setTimeout(() => setTries((t) => t + 1), 3000);
        }
      } catch {
        if (!cancelled) {
          setLoading(false);
          if (tries < 20) timer = setTimeout(() => setTries((t) => t + 1), 3000);
        }
      }
    }
    poll();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [refId, tries, call, reconcile]);

  if (loading) {
    return (
      <div className="rounded-2xl border bg-card p-6 text-center">
        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Consultando status do seu apoio…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border bg-card p-6 text-center">
        <p className="text-sm text-muted-foreground">Não encontramos esse pagamento.</p>
        <Button onClick={onClose} variant="outline" size="sm" className="mt-3">Fechar</Button>
      </div>
    );
  }

  const brl = (n: number) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const status = String(data.status);

  if (status === "approved") {
    return (
      <div className="rounded-2xl border-2 border-emerald-500 bg-gradient-to-br from-emerald-50 to-white p-6 text-center">
        <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
        <h3 className="font-bold text-lg mb-1">Obrigado, {data.anonymous ? "Apoiador" : data.display_name}!</h3>
        <p className="text-sm text-slate-700 mb-1">Seu apoio de <strong>{brl(data.amount)}</strong> foi confirmado.</p>
        <p className="text-xs text-muted-foreground mb-4">
          Você já aparece na lista de apoiadores abaixo {data.anonymous ? "(como anônimo)" : ""}.
        </p>
        <Button onClick={onClose} size="sm">Fechar</Button>
      </div>
    );
  }

  if (status === "rejected" || status === "cancelled") {
    return (
      <div className="rounded-2xl border bg-card p-6 text-center">
        <XCircle className="w-10 h-10 text-rose-500 mx-auto mb-2" />
        <h3 className="font-bold mb-1">Pagamento não concluído</h3>
        <p className="text-sm text-muted-foreground mb-4">Status: {status}. Você pode tentar novamente.</p>
        <Button onClick={onClose} size="sm" variant="outline">Fechar</Button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border bg-amber-50 border-amber-300 p-6 text-center">
      <Clock className="w-10 h-10 text-amber-600 mx-auto mb-2 animate-pulse" />
      <h3 className="font-bold mb-1">Aguardando confirmação</h3>
      <p className="text-sm text-slate-700 mb-1">
        Recebemos o início do seu apoio de <strong>{brl(data.amount)}</strong>.
      </p>
      <p className="text-xs text-muted-foreground mb-4">
        Pagamentos via PIX podem levar alguns segundos. Esta página atualiza sozinha.
      </p>
      <Button onClick={onClose} size="sm" variant="outline">Fechar</Button>
    </div>
  );
}
