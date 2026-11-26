import type { QuoteStatus, QuotePhoto } from "@/lib/quotes.functions";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { addQuotePhoto, deleteQuotePhoto } from "@/lib/quotes.functions";
import { waLink as buildWhatsappLink } from "@/lib/whatsapp";
import { ImagePlus, Loader2, Trash2, X } from "lucide-react";

export function fmtBRL(n: number | string | null | undefined): string {
  const v = typeof n === "string" ? Number(n) : (n ?? 0);
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
}

export function fmtDate(s: string | null | undefined): string {
  if (!s) return "—";
  const d = new Date(s);
  return d.toLocaleDateString("pt-BR");
}

export function fmtDateTime(s: string | null | undefined): string {
  if (!s) return "—";
  const d = new Date(s);
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export const STATUS_LABEL: Record<QuoteStatus, string> = {
  requested: "Solicitado",
  in_preparation: "Em preparação",
  draft: "Rascunho",
  sent: "Enviado",
  viewed: "Visualizado",
  approved: "Aprovado",
  rejected: "Recusado",
  revision_requested: "Revisão pedida",
  expired: "Expirado",
  cancelled: "Cancelado",
};

export const STATUS_COLOR: Record<QuoteStatus, string> = {
  requested: "bg-amber-100 text-amber-800 border-amber-200",
  in_preparation: "bg-sky-100 text-sky-800 border-sky-200",
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  sent: "bg-blue-100 text-blue-800 border-blue-200",
  viewed: "bg-indigo-100 text-indigo-800 border-indigo-200",
  approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rejected: "bg-rose-100 text-rose-800 border-rose-200",
  revision_requested: "bg-orange-100 text-orange-800 border-orange-200",
  expired: "bg-gray-100 text-gray-600 border-gray-200",
  cancelled: "bg-gray-100 text-gray-600 border-gray-200",
};

export function StatusBadge({ status }: { status: QuoteStatus }) {
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${STATUS_COLOR[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function waLink(phone: string | null | undefined, message: string): string | null {
  return buildWhatsappLink(phone, message);
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result);
      const i = s.indexOf(",");
      resolve(i >= 0 ? s.slice(i + 1) : s);
    };
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export function QuotePhotos({
  quoteId, photos, canUpload, onChanged, role,
}: {
  quoteId: number;
  photos: QuotePhoto[];
  canUpload: boolean;
  onChanged: () => void;
  role: "client" | "workshop";
}) {
  const upload = useServerFn(addQuotePhoto);
  const del = useServerFn(deleteQuotePhoto);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState<QuotePhoto | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true); setErr(null);
    try {
      for (const f of files) {
        if (!f.type.startsWith("image/")) { setErr("Envie apenas imagens."); continue; }
        if (f.size > 5 * 1024 * 1024) { setErr(`"${f.name}" passa de 5MB.`); continue; }
        const b64 = await fileToBase64(f);
        await upload({ data: { id: quoteId, filename: f.name, mime_type: f.type, data_base64: b64 } });
      }
      onChanged();
    } catch (e: any) {
      setErr(e?.message ?? "Falha ao enviar foto");
    } finally {
      setBusy(false);
    }
  }

  async function remove(p: QuotePhoto) {
    if (!confirm("Remover esta foto?")) return;
    try { await del({ data: { photo_id: p.id } }); onChanged(); }
    catch (e: any) { alert(e?.message ?? "Falha ao remover"); }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-muted-foreground uppercase">Fotos {photos.length > 0 && <span className="text-foreground">({photos.length})</span>}</p>
        {canUpload && (
          <label className="text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 px-3 py-1.5 rounded-md flex items-center gap-1 cursor-pointer">
            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <ImagePlus className="w-3 h-3" />}
            {busy ? "Enviando…" : "Adicionar foto"}
            <input type="file" accept="image/*" multiple onChange={onPick} disabled={busy} className="hidden" />
          </label>
        )}
      </div>
      {err && <div className="text-xs text-rose-600 mb-2">{err}</div>}
      {photos.length === 0 ? (
        <div className="text-xs text-muted-foreground bg-gray-50 rounded-lg p-3 text-center">
          {canUpload ? "Anexe fotos para esclarecer o serviço (peça, dano, leitura do painel…)." : "Sem fotos anexadas."}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {photos.map(p => (
            <div key={p.id} className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
              <button type="button" onClick={() => setZoom(p)} className="w-full h-full">
                <img src={p.url} alt={p.caption ?? "Foto do orçamento"} className="w-full h-full object-cover" />
              </button>
              <span className={`absolute top-1 left-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${p.uploaded_by_role === "client" ? "bg-blue-600 text-white" : "bg-purple-600 text-white"}`}>
                {p.uploaded_by_role === "client" ? "Cliente" : "Oficina"}
              </span>
              {canUpload && p.uploaded_by_role === role && (
                <button onClick={() => remove(p)} className="absolute top-1 right-1 bg-rose-600 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition" aria-label="Remover">
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {zoom && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setZoom(null)}>
          <button className="absolute top-4 right-4 text-white p-2" onClick={() => setZoom(null)}><X className="w-6 h-6" /></button>
          <img src={zoom.url} alt={zoom.caption ?? ""} className="max-w-full max-h-full rounded-lg" onClick={e => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
