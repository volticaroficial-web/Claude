import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, Check, Loader2, X } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

const schema = z.object({
  name: z.string().trim().min(2, "Informe seu nome").max(80),
  email: z.string().trim().email("E-mail inválido").max(160),
  phone: z.string().trim().min(8, "Telefone inválido").max(30),
  device: z.string().trim().max(80).optional().or(z.literal("")),
  vehicle: z.string().trim().max(80).optional().or(z.literal("")),
  has_dongle: z.boolean(),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

function detectDevice(): string {
  if (typeof navigator === "undefined") return "";
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua)) {
    const m = ua.match(/Android[^;]*;\s*([^)]+)\)/);
    return m ? `Android — ${m[1].trim()}` : "Android";
  }
  if (/Windows/i.test(ua)) return "Windows";
  if (/Mac OS/i.test(ua)) return "macOS";
  return "";
}

export function ObdInterestModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    device: "",
    vehicle: "",
    has_dongle: false,
    notes: "",
  });

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!open) return;
    setDone(false);
    setSubmitError(null);
    setErrors({});
    setForm((f) => ({
      ...f,
      name: f.name || user?.name || "",
      email: f.email || user?.email || "",
      device: f.device || detectDevice(),
    }));
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [open, user]);

  if (!mounted || !open) return null;

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSubmitError(null);
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => { errs[String(i.path[0])] = i.message; });
      setErrors(errs);
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from("obd_interest_leads" as any).insert({
        user_id: (user as any)?.authUserId ?? null,
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        device: parsed.data.device || null,
        vehicle: parsed.data.vehicle || null,
        has_dongle: parsed.data.has_dongle,
        notes: parsed.data.notes || null,
        user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
        source: "obd_coming_soon",
      });
      if (error) throw error;
      setDone(true);
      toast({
        title: "✅ Inscrição confirmada!",
        description: `Avisaremos em ${parsed.data.email} assim que o OBD liberar.`,
      });
    } catch (err: any) {
      const msg = err?.message ?? "Falha ao enviar. Verifique sua conexão e tente novamente.";
      setSubmitError(msg);
      toast({
        title: "❌ Não foi possível enviar",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center z-10"
          aria-label="Fechar"
        >
          <X className="w-4 h-4" />
        </button>

        {done ? (
          <div className="p-8 text-center">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 flex items-center justify-center mb-4 animate-scale-in">
              <Check className="w-8 h-8 text-emerald-400" />
            </div>
            <h2 className="text-white text-xl font-bold mb-2">Inscrição confirmada!</h2>
            <p className="text-white/70 text-sm mb-4">
              Recebemos seus dados e avisaremos assim que o OBD2 for liberado.
            </p>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3 text-left text-xs space-y-1 mb-5">
              <div className="flex justify-between gap-3"><span className="text-white/50">E-mail</span><span className="text-white font-medium truncate">{form.email}</span></div>
              <div className="flex justify-between gap-3"><span className="text-white/50">WhatsApp</span><span className="text-white font-medium">{form.phone}</span></div>
            </div>
            <button
              onClick={onClose}
              className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-bold"
            >
              Fechar
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col max-h-[90vh]">
            <div className="px-5 pt-5 pb-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
                  <Bell className="w-4 h-4 text-white" />
                </div>
                <h2 className="text-white text-lg font-bold">Me avise quando liberar</h2>
              </div>
              <p className="text-white/60 text-xs">
                Preencha rapidamente — usaremos apenas para te avisar do lançamento.
              </p>
            </div>

            <div className="px-5 py-4 space-y-3 overflow-y-auto">
              <Field label="Nome*" error={errors.name}>
                <input
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  className={inputCls}
                  placeholder="Como te chamamos"
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="E-mail*" error={errors.email}>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    className={inputCls}
                    placeholder="voce@email.com"
                  />
                </Field>
                <Field label="WhatsApp / Telefone*" error={errors.phone}>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    className={inputCls}
                    placeholder="(00) 00000-0000"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Aparelho (celular)" error={errors.device}>
                  <input
                    value={form.device}
                    onChange={(e) => set("device", e.target.value)}
                    className={inputCls}
                    placeholder="iPhone 13, Samsung S23..."
                  />
                </Field>
                <Field label="Veículo" error={errors.vehicle}>
                  <input
                    value={form.vehicle}
                    onChange={(e) => set("vehicle", e.target.value)}
                    className={inputCls}
                    placeholder="BYD Dolphin, Tesla Model 3..."
                  />
                </Field>
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.has_dongle}
                  onChange={(e) => set("has_dongle", e.target.checked)}
                  className="w-4 h-4 rounded border-white/20 bg-white/10 accent-emerald-500"
                />
                <span className="text-white/80 text-sm">Já tenho um dongle OBD2 ELM327</span>
              </label>

              <Field label="Observação (opcional)" error={errors.notes}>
                <textarea
                  value={form.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  rows={2}
                  className={`${inputCls} resize-none`}
                  placeholder="Algo que devamos saber?"
                />
              </Field>
            </div>

            {submitError && (
              <div className="mx-5 mb-2 px-3 py-2 rounded-lg bg-red-500/15 border border-red-400/40 text-red-200 text-xs">
                {submitError}
              </div>
            )}

            <div className="px-5 py-4 border-t border-white/10 shrink-0 flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-[2] h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
                {saving ? "Enviando..." : "Quero ser avisado"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}

const inputCls =
  "w-full h-10 px-3 rounded-lg bg-white/5 border border-white/15 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-emerald-400 focus:bg-white/10";

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-white/70 text-xs font-semibold mb-1">{label}</label>
      {children}
      {error && <p className="text-red-400 text-[11px] mt-1">{error}</p>}
    </div>
  );
}
