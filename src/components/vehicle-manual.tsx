import { useQuery } from "@tanstack/react-query";
import { BookOpen, ExternalLink, FileText, Download, Loader2 } from "lucide-react";
import { useState } from "react";

type ManualData = {
  brand: string;
  model: string;
  version: string | null;
  year: number | null;
  manualUrl: string | null;
  pdfUrl: string | null;
  title: string | null;
  source: string | null;
  notFound: boolean;
};

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function VehicleManual({
  brand, model, version, year, fallbackUrl,
}: {
  brand: string;
  model: string;
  version?: string | null;
  year?: number | null;
  fallbackUrl?: string;
}) {
  const [showPreview, setShowPreview] = useState(false);
  const { data, isLoading } = useQuery<ManualData>({
    queryKey: ["vehicle-manual", brand, model, version, year],
    queryFn: async () => {
      const params = new URLSearchParams({ brand, model });
      if (version) params.set("version", version);
      if (year) params.set("year", String(year));
      const r = await fetch(`${BASE}/api/garage/manual?${params.toString()}`);
      if (!r.ok) throw new Error("Falha ao buscar manual");
      return r.json();
    },
    enabled: !!brand && !!model,
    staleTime: 1000 * 60 * 60 * 24,
    retry: false,
  });

  const pdfUrl = data?.pdfUrl;
  const manualUrl = data?.manualUrl ?? fallbackUrl ?? null;
  const isPdf = !!pdfUrl;

  if (isLoading) {
    return (
      <section>
        <h3 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5" /> Manual do Proprietário
        </h3>
        <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
          <p className="text-slate-500 text-sm">Procurando manual oficial para {brand} {model}{year ? ` ${year}` : ""}...</p>
        </div>
      </section>
    );
  }

  if (!manualUrl && !pdfUrl) {
    if (!fallbackUrl) return null;
    return null;
  }

  const linkUrl = pdfUrl ?? manualUrl!;
  const titleText = data?.title || `Manual oficial ${brand} ${model}${year ? ` ${year}` : ""}`;
  const sourceText = data?.source ? `Fonte: ${data.source}` : "Portal do fabricante";

  return (
    <section>
      <h3 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
        <BookOpen className="w-3.5 h-3.5" /> Manual do Proprietário
      </h3>
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
              {isPdf ? <FileText className="w-5 h-5 text-blue-600" /> : <BookOpen className="w-5 h-5 text-blue-600" />}
            </div>
            <div className="min-w-0">
              <p className="text-slate-800 text-sm font-semibold truncate">{titleText}</p>
              <p className="text-slate-500 text-xs mt-0.5 truncate">{sourceText}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isPdf && (
              <button
                onClick={() => setShowPreview((s) => !s)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 px-2 py-1 rounded-lg hover:bg-blue-50 transition-colors"
              >
                {showPreview ? "Ocultar" : "Pré-visualizar"}
              </button>
            )}
            <a
              href={linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg transition-colors"
            >
              {isPdf ? <><Download className="w-3.5 h-3.5" /> PDF</> : <><ExternalLink className="w-3.5 h-3.5" /> Abrir</>}
            </a>
          </div>
        </div>
        {isPdf && showPreview && (
          <div className="border-t border-slate-200 bg-slate-50">
            <iframe
              src={pdfUrl!}
              title={titleText}
              className="w-full h-[520px]"
            />
          </div>
        )}
      </div>
    </section>
  );
}
