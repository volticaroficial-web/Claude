import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createDonationPreference } from "@/lib/donation.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Heart, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const SUGGESTED = [10, 25, 50, 100];

export function DonateWithMpCard() {
  const callMp = useServerFn(createDonationPreference);
  const [amount, setAmount] = useState<number>(25);
  const [custom, setCustom] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [goalId, setGoalId] = useState<string>("");
  const [goals, setGoals] = useState<Array<{ id: string; title: string }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (supabase as any)
      .from("funding_goals")
      .select("id,title")
      .eq("active", true)
      .order("sort_order")
      .then(({ data }: any) => setGoals(data ?? []));
  }, []);

  async function submit() {
    const value = amount;
    if (!Number.isFinite(value) || value < 1) {
      toast.error("Valor mínimo R$ 1");
      return;
    }
    if (!anonymous && displayName.trim().length < 2) {
      toast.error("Informe seu nome");
      return;
    }
    setLoading(true);
    try {
      const r = await callMp({
        data: {
          amount: value,
          displayName: anonymous ? "Apoiador anônimo" : displayName.trim(),
          message: message.trim() || undefined,
          anonymous,
          goalId: goalId || undefined,
          backUrl: window.location.origin,
        },
      });
      const url = (r as any).init_point || (r as any).sandbox_init_point;
      if (!url) throw new Error("Sem link de pagamento");
      window.location.href = url;
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível iniciar o pagamento");
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border bg-gradient-to-br from-sky-50 via-white to-emerald-50 p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-1">
        <Heart className="w-4 h-4 text-sky-600 fill-sky-500" />
        <h3 className="font-bold text-base">Apoie a VoltiCar</h3>
      </div>

      <p className="text-sm text-muted-foreground mb-4">
        Pague via Mercado Pago (PIX, cartão ou saldo). Ao confirmar, seu nome entra
        automaticamente na lista pública de apoiadores.
      </p>

      <div className="grid grid-cols-4 gap-2 mb-3">
        {SUGGESTED.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => { setAmount(v); setCustom(""); }}
            className={`py-2 rounded-lg border text-sm font-semibold transition-colors ${
              amount === v && !custom ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"
            }`}
          >
            R$ {v}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
        <input
          type="number" min={1} step="0.01"
          inputMode="decimal"
          placeholder="Outro valor (R$)"
          value={custom}
          onChange={(e) => {
            setCustom(e.target.value);
            const n = parseFloat(e.target.value);
            if (Number.isFinite(n) && n > 0) setAmount(n);
          }}
          className="py-2 px-3 rounded-lg border text-sm bg-background"
        />
        <select
          value={goalId}
          onChange={(e) => setGoalId(e.target.value)}
          className="py-2 px-3 rounded-lg border text-sm bg-background"
        >
          <option value="">Sem meta específica</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>Meta: {g.title}</option>
          ))}
        </select>
      </div>

      <input
        className="w-full px-3 py-2 rounded-lg border bg-background text-sm mb-2"
        placeholder="Seu nome (aparecerá na lista pública)"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        maxLength={60}
        disabled={anonymous}
      />
      <textarea
        className="w-full px-3 py-2 rounded-lg border bg-background text-sm resize-none mb-2"
        rows={2}
        placeholder="Mensagem (opcional)"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={200}
      />
      <label className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
        <input
          type="checkbox"
          checked={anonymous}
          onChange={(e) => setAnonymous(e.target.checked)}
        />
        Apoiar anonimamente (aparecer como "Apoiador anônimo")
      </label>

      <Button onClick={submit} disabled={loading} className="w-full gap-2">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Heart className="w-4 h-4" />}
        {loading ? "Abrindo Mercado Pago…" : `Apoiar com R$ ${amount.toFixed(2).replace(".", ",")}`}
      </Button>
      <p className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1.5">
        <ShieldCheck className="w-3 h-3" /> Cobrança via Mercado Pago. Confirmação automática.
      </p>
    </div>
  );
}
