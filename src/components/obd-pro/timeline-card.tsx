// Diário de bordo — linha do tempo unificada por veículo.
//
// Agrega três fontes reais (sem mock):
//   1. Sessões OBD (`obd_sessions`) — com contagem de DTCs por sessão.
//   2. Viagens (`obd_trips`) — distância, duração, velocidade média.
//   3. Alertas estatísticos persistidos (`user_notifications` tipo
//      `obd_baseline_alert`) — gerados pelo passo 9.
//
// Cada item entra na timeline com timestamp único e ordenação descendente.
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  FileDown,
  FileSpreadsheet,
  Loader2,
  MapPin,
  Plug,
  ScrollText,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateSessionPdf, downloadPdf, type ObdPdfSession } from "@/lib/obd-pdf";
import { buildSessionCsv, downloadCsv, type ObdSampleRow } from "@/lib/obd-csv";
import { getObdTimeline, type ObdTimelineItem } from "@/lib/obd-telemetry.functions";

type Props = { vehicleId: number | null };

function fmtDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDur(seconds: number | null) {
  if (!seconds || seconds <= 0) return null;
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}

function itemMeta(item: ObdTimelineItem) {
  switch (item.kind) {
    case "session":
      return {
        Icon: Plug,
        color: "text-[#0A84FF]",
        bg: "border-zinc-800 bg-zinc-900/40",
        title: "Sessão OBD",
      };
    case "trip":
      return {
        Icon: MapPin,
        color: "text-emerald-400",
        bg: "border-emerald-900/40 bg-emerald-950/20",
        title: "Viagem",
      };
    case "alert":
      return item.severity === "critical"
        ? {
            Icon: AlertOctagon,
            color: "text-red-400",
            bg: "border-red-900/60 bg-red-950/30",
            title: "Alerta crítico",
          }
        : {
            Icon: AlertTriangle,
            color: "text-amber-400",
            bg: "border-amber-900/60 bg-amber-950/30",
            title: "Atenção",
          };
  }
}

export function ObdTimelineCard({ vehicleId }: Props) {
  const fn = useServerFn(getObdTimeline);
  const [busyId, setBusyId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["obd-timeline", vehicleId],
    queryFn: () => fn({ data: { vehicleId: vehicleId!, limit: 30 } }),
    enabled: !!vehicleId,
    staleTime: 30000,
    refetchInterval: 90000,
  });

  if (!vehicleId) return null;

  const items = q.data ?? [];

  async function fetchSessionBundle(sessionId: string) {
    const idNum = Number(sessionId);
    const [{ data: sess, error: e1 }, { data: samples, error: e2 }] = await Promise.all([
      supabase.from("obd_sessions").select("id, started_at, ended_at, vin, protocol, dtcs, summary").eq("id", idNum).maybeSingle(),
      supabase.from("obd_samples").select("ts, pid, value_num").eq("session_id", idNum).order("ts", { ascending: true }).limit(5000),
    ]);
    if (e1 || !sess) throw e1 ?? new Error("Sessão não encontrada");
    if (e2) throw e2;
    return { sess, samples: (samples ?? []) as ObdSampleRow[] };
  }

  async function exportPdf(sessionId: string) {
    setBusyId(sessionId);
    try {
      const { sess } = await fetchSessionBundle(sessionId);
      const pdfSess: ObdPdfSession = {
        id: Number(sess.id),
        started_at: sess.started_at,
        ended_at: sess.ended_at,
        vin: sess.vin,
        protocol: sess.protocol,
        dtcs: Array.isArray(sess.dtcs) ? (sess.dtcs as string[]) : [],
        summary: (sess.summary ?? {}) as ObdPdfSession["summary"],
      };
      const blob = generateSessionPdf(pdfSess);
      downloadPdf(blob, `obd-sessao-${sess.id}-${new Date(sess.started_at).toISOString().slice(0,10)}.pdf`);
      toast.success("PDF gerado.");
    } catch (err) {
      toast.error("Falha ao gerar PDF.");
      console.error(err);
    } finally {
      setBusyId(null);
    }
  }

  async function exportCsv(sessionId: string) {
    setBusyId(sessionId);
    try {
      const { sess, samples } = await fetchSessionBundle(sessionId);
      if (samples.length === 0) { toast.error("Sem amostras para exportar."); return; }
      const csv = buildSessionCsv(samples);
      downloadCsv(csv, `obd-sessao-${sess.id}-${new Date(sess.started_at).toISOString().slice(0,10)}.csv`);
      toast.success("CSV exportado.");
    } catch (err) {
      toast.error("Falha ao exportar CSV.");
      console.error(err);
    } finally {
      setBusyId(null);
    }
  }



  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <ScrollText className="h-4 w-4 text-[#0A84FF]" />
        <h3 className="text-sm font-semibold text-zinc-100">Diário de bordo</h3>
        <span className="ml-auto text-[10px] uppercase tracking-wider text-zinc-500">
          {items.length} eventos
        </span>
      </div>

      {q.isLoading ? (
        <p className="text-xs text-zinc-500">Carregando linha do tempo…</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-zinc-500">
          Sem registros ainda. Conecte o dongle ou dirija com a coleta ativa
          para começar a popular o diário.
        </p>
      ) : (
        <ol className={`relative space-y-2 border-l border-zinc-800 pl-4 ${items.length > 5 ? "max-h-[480px] overflow-y-auto pr-1" : ""}`}>
          {items.map((item) => {
            const meta = itemMeta(item);
            return (
              <li
                key={`${item.kind}-${item.id}`}
                className={`relative rounded-md border px-3 py-2 ${meta.bg}`}
              >
                <span className="absolute -left-[22px] top-3 flex h-4 w-4 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950">
                  <meta.Icon className={`h-2.5 w-2.5 ${meta.color}`} />
                </span>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-100">
                    {meta.title}
                    {item.kind === "session" && item.dtcCount > 0 && (
                      <span className="ml-2 rounded bg-red-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-red-300">
                        {item.dtcCount} DTC
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    {fmtDate(item.timestamp)}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-400">
                  {item.kind === "session" && (
                    <>
                      {item.protocol ? `${item.protocol} · ` : ""}
                      {item.sampleCount.toLocaleString("pt-BR")} amostras
                      {fmtDur(item.durationS) ? ` · ${fmtDur(item.durationS)}` : ""}
                    </>
                  )}
                  {item.kind === "trip" && (
                    <>
                      {item.distanceKm !== null
                        ? `${item.distanceKm.toFixed(1)} km`
                        : "—"}
                      {item.avgSpeed !== null
                        ? ` · média ${item.avgSpeed.toFixed(0)} km/h`
                        : ""}
                      {fmtDur(item.durationS) ? ` · ${fmtDur(item.durationS)}` : ""}
                    </>
                  )}
                  {item.kind === "alert" && (
                    <span className="line-clamp-2">{item.body ?? item.title}</span>
                  )}
                </div>
                {item.kind === "session" && (
                  <div className="mt-2 flex gap-1.5">
                    <button
                      onClick={() => exportPdf(item.id)}
                      disabled={busyId === item.id}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                    >
                      {busyId === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileDown className="h-3 w-3" />}
                      PDF
                    </button>
                    <button
                      onClick={() => exportCsv(item.id)}
                      disabled={busyId === item.id}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/60 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {busyId === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileSpreadsheet className="h-3 w-3" />}
                      CSV
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <p className="text-[10px] text-zinc-500">
        <Activity className="mr-1 inline h-2.5 w-2.5" />
        Sessões, viagens e alertas reais — atualiza a cada 90 s.
      </p>
    </div>
  );
}
