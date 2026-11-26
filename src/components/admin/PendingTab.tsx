/**
 * Aba "Pendências" — tudo que está parado esperando ação da administração:
 * cadastros pagos aguardando aprovação (destaque vermelho), cadastros
 * gratuitos aguardando revisão e cadastros com pagamento ainda pendente.
 */
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Check, XCircle, Clock, Gift, ExternalLink, Mail, Phone,
  Loader2, RefreshCw, CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { formatBRL } from "@/lib/format";
import { providerMeta } from "@/lib/provider-types";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data: { session } } = await supabase.auth.getSession();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts?.headers as Record<string, string> | undefined),
  };
  if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
  const r = await fetch(`${BASE}/api${path}`, { credentials: "include", ...opts, headers });
  if (!r.ok) {
    const err = (await r.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `HTTP ${r.status}`);
  }
  if (r.status === 204) return undefined as T;
  return r.json() as Promise<T>;
}

export interface PendingWorkshop {
  id: number;
  name: string;
  slug: string;
  city: string;
  state: string;
  providerType: string;
  createdAt: string;
  verified: boolean;
  subscriptionStatus: string;
  isAdminCreated: boolean;
  adminApproved: boolean;
  adminRejectionReason: string | null;
  whatsapp: string | null;
  owner: { id: number; name: string; email: string; emailVerified: boolean } | null;
  latestPayment: { status: string; mpPaymentId: string; amountCents: number; paidAt: string | null } | null;
}

type Bucket = "paid" | "free" | "unpaid";

function waitingSince(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const days = Math.floor(ms / 86400000);
  if (days >= 1) return `há ${days} dia${days > 1 ? "s" : ""}`;
  const hours = Math.floor(ms / 3600000);
  if (hours >= 1) return `há ${hours} hora${hours > 1 ? "s" : ""}`;
  return "há poucos minutos";
}

/** Contagem de pendências — usada também no selo do cabeçalho do painel. */
export function usePendingCount() {
  return useQuery<{ workshops: PendingWorkshop[]; total: number }, Error, number>({
    queryKey: ["/admin/workshops", "pending-count"],
    queryFn: () => apiFetch(`/admin/workshops?limit=200&offset=0&approval=awaiting`),
    refetchInterval: 60000,
    select: (d) => d.workshops?.length ?? 0,
  });
}

export default function PendingTab() {
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState<PendingWorkshop | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Aguardando aprovação (pagos ou criados pela administração)
  const awaiting = useQuery<{ workshops: PendingWorkshop[]; total: number }>({
    queryKey: ["/admin/workshops", "pending", "awaiting"],
    queryFn: () => apiFetch(`/admin/workshops?limit=200&offset=0&approval=awaiting`),
    refetchInterval: 30000,
  });

  // Cadastros que ainda não pagaram
  const unpaid = useQuery<{ workshops: PendingWorkshop[]; total: number }>({
    queryKey: ["/admin/workshops", "pending", "unpaid"],
    queryFn: () => apiFetch(`/admin/workshops?limit=200&offset=0`),
    refetchInterval: 60000,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["/admin/workshops"] });
    qc.invalidateQueries({ queryKey: ["/admin/stats"] });
  };

  const approve = useMutation({
    mutationFn: (id: number) => apiFetch(`/admin/workshops/${id}/approve`, { method: "PATCH" }),
    onSuccess: () => {
      invalidate();
      toast.success("Aprovado! Já aparece publicamente.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      apiFetch(`/admin/workshops/${id}/reject`, { method: "PATCH", body: JSON.stringify({ reason }) }),
    onSuccess: () => {
      invalidate();
      toast.success("Cadastro rejeitado — o responsável será avisado.");
      setRejecting(null);
      setRejectReason("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { paid, free, notPaid } = useMemo(() => {
    const list = awaiting.data?.workshops ?? [];
    return {
      paid: list.filter((w) => !w.isAdminCreated),
      free: list.filter((w) => w.isAdminCreated),
      notPaid: (unpaid.data?.workshops ?? []).filter(
        (w) => !w.isAdminCreated && !w.adminApproved && w.subscriptionStatus !== "active",
      ),
    };
  }, [awaiting.data, unpaid.data]);

  const loading = awaiting.isLoading || unpaid.isLoading;
  const totalPending = paid.length + free.length;

  function Row({ w, bucket }: { w: PendingWorkshop; bucket: Bucket }) {
    const meta = providerMeta(w.providerType || "oficina");
    return (
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold truncate">{w.name}</span>
            <Badge variant="outline" className="text-[10px]">{meta.short}</Badge>
            {bucket === "paid" && w.latestPayment && (
              <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px]">
                Pago {formatBRL(w.latestPayment.amountCents / 100)}
              </Badge>
            )}
            {bucket === "free" && (
              <Badge className="bg-purple-100 text-purple-700 border-0 text-[10px]">
                <Gift className="mr-1 h-3 w-3" />Gratuito
              </Badge>
            )}
            {bucket === "unpaid" && (
              <Badge className="bg-muted text-muted-foreground border-0 text-[10px]">Sem pagamento</Badge>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{w.city}/{w.state}</span>
            <span className={bucket === "paid" ? "font-semibold text-red-600" : ""}>
              <Clock className="mr-1 inline h-3 w-3" />aguardando {waitingSince(w.createdAt)}
            </span>
            {w.owner && (
              <span className="inline-flex items-center gap-1 truncate">
                <Mail className="h-3 w-3" />{w.owner.email}
              </span>
            )}
            {w.whatsapp && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3" />{w.whatsapp}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <a
            href={`${BASE}/oficina/${w.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            Ver detalhes <ExternalLink className="h-3 w-3" />
          </a>
          {bucket !== "unpaid" && (
            <>
              <Button
                size="sm"
                className="h-8 bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={approve.isPending}
                onClick={() => approve.mutate(w.id)}
              >
                <Check className="mr-1 h-3.5 w-3.5" />Aprovar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 text-red-600 hover:bg-red-50"
                onClick={() => { setRejecting(w); setRejectReason(""); }}
              >
                <XCircle className="mr-1 h-3.5 w-3.5" />Rejeitar
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  function Section({
    title, description, items, bucket, tone,
  }: {
    title: string; description: string; items: PendingWorkshop[]; bucket: Bucket;
    tone: "red" | "amber" | "muted";
  }) {
    const toneCls =
      tone === "red"
        ? "border-red-300 bg-red-50/60 dark:bg-red-950/20"
        : tone === "amber"
          ? "border-amber-300 bg-amber-50/60 dark:bg-amber-950/20"
          : "border-border";
    return (
      <Card className={toneCls}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            {tone === "red" ? (
              <AlertTriangle className="h-4 w-4 text-red-600" />
            ) : tone === "amber" ? (
              <Clock className="h-4 w-4 text-amber-600" />
            ) : (
              <Clock className="h-4 w-4 text-muted-foreground" />
            )}
            {title}
            <Badge
              className={`border-0 ${tone === "red" ? "bg-red-600 text-white" : tone === "amber" ? "bg-amber-500 text-white" : "bg-muted text-muted-foreground"}`}
            >
              {items.length}
            </Badge>
          </CardTitle>
          <p className="text-xs text-muted-foreground">{description}</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {items.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Nada por aqui.</p>
          ) : (
            items.map((w) => <Row key={w.id} w={w} bucket={bucket} />)
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {totalPending > 0 ? (
            <Badge className="border-0 bg-red-600 text-white">
              <AlertTriangle className="mr-1 h-3.5 w-3.5" />
              {totalPending} aguardando aprovação
            </Badge>
          ) : (
            <Badge className="border-0 bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />Nenhuma pendência
            </Badge>
          )}
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => qc.invalidateQueries({ queryKey: ["/admin/workshops"] })}
        >
          <RefreshCw className="mr-1 h-3.5 w-3.5" />Atualizar
        </Button>
      </div>

      <Section
        title="Pago e aguardando aprovação"
        description="O pagamento foi confirmado. Só falta a sua aprovação para o anúncio ficar público."
        items={paid}
        bucket="paid"
        tone="red"
      />
      <Section
        title="Cadastros gratuitos aguardando revisão"
        description="Criados pela administração ou liberados sem cobrança."
        items={free}
        bucket="free"
        tone="amber"
      />
      <Section
        title="Pagamento pendente"
        description="Cadastraram, mas ainda não concluíram o pagamento."
        items={notPaid}
        bucket="unpaid"
        tone="muted"
      />

      <Dialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejeitar cadastro</DialogTitle>
            <DialogDescription>
              Explique o motivo — ele será enviado ao responsável por <strong>{rejecting?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Ex: fotos ilegíveis, endereço incompleto…"
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejecting(null)}>Cancelar</Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={reject.isPending || !rejectReason.trim()}
              onClick={() => rejecting && reject.mutate({ id: rejecting.id, reason: rejectReason.trim() })}
            >
              Rejeitar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
