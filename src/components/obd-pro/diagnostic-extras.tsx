// Diagnóstico extras: card de IA, lista de DTCs e chat embutido por veículo.
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Loader2, Sparkles, AlertTriangle, ShieldCheck, Wrench, Send, Bot, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { generateDiagnosticReport, generateDtcLaudo, type DiagnosticReport, type DtcLaudo } from "@/lib/obd-ai.functions";
import { Button } from "@/components/ui/button";
import { ReportShare } from "@/components/obd-pro/report-share";
import { DtcClearButton } from "@/components/obd-pro/dtc-clear-button";
import {
  getObdLiveSnapshot,
  getObdVehicleIdentification,
  getObdExtendedDiagnostics,
  refreshObdExtendedDiagnostics,
  getObdStatus,
} from "@/lib/obd/live-session";
import { useVinResolvedVehicle } from "@/hooks/use-vin-resolved-vehicle";
import { toast } from "sonner";


const RISK_STYLES: Record<string, { bg: string; fg: string; border: string; label: string }> = {
  baixo:   { bg: "rgba(34,197,94,.12)",  fg: "#22c55e", border: "#22c55e60", label: "Baixo risco" },
  medio:   { bg: "rgba(245,158,11,.12)", fg: "#f59e0b", border: "#f59e0b60", label: "Atenção" },
  alto:    { bg: "rgba(249,115,22,.14)", fg: "#fb923c", border: "#fb923c60", label: "Risco alto" },
  critico: { bg: "rgba(239,68,68,.16)",  fg: "#ef4444", border: "#ef444460", label: "Crítico" },
};

const SEV_COLOR: Record<string, string> = {
  baixa: "#22c55e", media: "#f59e0b", alta: "#ef4444",
};

// =========================================================
// 1) Diagnóstico IA automático
// =========================================================

export function DiagnosticAiCard({ vehicleId }: { vehicleId: number }) {
  const [report, setReport] = useState<DiagnosticReport | null>(null);
  const [loading, setLoading] = useState(false);
  // Veículo real: o que o scanner identificar pelo chassi tem prioridade.
  const vinVehicle = useVinResolvedVehicle({ garageBrand: "", garageModel: "", garageYear: null });

  const buildPayload = (force: boolean) => {
    const ext = getObdExtendedDiagnostics();
    return {
      vehicleId,
      ...(force ? { force: true } : {}),
      ...(vinVehicle.source === "vin"
        ? { vinBrand: vinVehicle.brand, vinModel: vinVehicle.model, vinYear: vinVehicle.year }
        : {}),
      ...(vinVehicle.vin ? { vin: vinVehicle.vin } : {}),
      ...(ext.lastUpdated
        ? { liveDtcs: { confirmed: ext.confirmed, pending: ext.pending, permanent: ext.permanent } }
        : {}),
    };
  };

  const fetchCached = async () => {
    try {
      setLoading(true);
      const r = await generateDiagnosticReport({ data: buildPayload(false) });
      setReport(r);
    } catch (e) {
      console.warn("diagnostic load failed", e);
    } finally { setLoading(false); }
  };

  const regenerate = async () => {
    try {
      setLoading(true);
      const r = await generateDiagnosticReport({ data: buildPayload(true) });
      setReport(r);
      toast.success("Diagnóstico atualizado pela IA.");
    } catch (e) {
      toast.error("Não foi possível gerar agora. " + (e instanceof Error ? e.message : ""));
    } finally { setLoading(false); }
  };

  useEffect(() => { if (vehicleId) fetchCached(); }, [vehicleId]);


  const risk = RISK_STYLES[report?.risco_geral ?? "medio"] ?? RISK_STYLES.medio;

  return (
    <div className="obd-neon-panel rounded-[24px] p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(34,197,94,.12)", border: "1px solid #22c55e50" }}>
            <Sparkles className="w-4 h-4" style={{ color: "#22c55e" }} />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] font-black" style={{ color: "var(--obd-fg-muted)" }}>IA do veículo</p>
            <p className="text-[14px] font-black">Diagnóstico inteligente</p>
          </div>
        </div>
        <Button size="sm" variant="ghost" onClick={regenerate} disabled={loading} className="h-8 px-2 text-[11px]">
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><RefreshCw className="w-3.5 h-3.5 mr-1" />Atualizar</>}
        </Button>
      </div>

      {!report && loading && (
        <div className="py-6 text-center"><Loader2 className="w-5 h-5 mx-auto animate-spin" style={{ color: "#22c55e" }} /></div>
      )}

      {!report && !loading && (
        <div className="py-4 text-center">
          <p className="text-[12px]" style={{ color: "var(--obd-fg-muted)" }}>Nenhum diagnóstico gerado ainda.</p>
          <Button onClick={regenerate} className="mt-2" size="sm" style={{ background: "#22c55e", color: "#03110a" }}>
            <Sparkles className="w-4 h-4 mr-1" /> Gerar agora
          </Button>
        </div>
      )}

      {report && (
        <div className="space-y-3">
          <div className="rounded-2xl p-3" style={{ background: risk.bg, border: `1px solid ${risk.border}` }}>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-[0.14em]" style={{ background: risk.fg + "22", color: risk.fg, border: `1px solid ${risk.fg}80` }}>{risk.label}</span>
              <span className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>{new Date(report.generated_at).toLocaleString("pt-BR")}</span>
            </div>
            <p className="text-[13px] mt-2 leading-relaxed">{report.resumo}</p>
          </div>

          {report.pontos_atencao.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-[0.16em] font-black px-1" style={{ color: "var(--obd-fg-muted)" }}>Pontos de atenção</p>
              {report.pontos_atencao.map((p, i) => (
                <div key={i} className="rounded-xl p-2.5 flex gap-2.5" style={{ background: "rgba(255,255,255,.04)", border: "1px solid var(--obd-border)" }}>
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: SEV_COLOR[p.severidade] ?? "#f59e0b" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-bold">{p.titulo}</p>
                    <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>{p.detalhe}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {report.recomendacoes.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-[0.16em] font-black px-1" style={{ color: "var(--obd-fg-muted)" }}>Recomendações</p>
              {report.recomendacoes.map((r, i) => (
                <div key={i} className="rounded-xl p-2.5 flex gap-2.5" style={{ background: "rgba(34,197,94,.06)", border: "1px solid #22c55e30" }}>
                  <Wrench className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "#22c55e" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-bold">{r.acao}</p>
                    <p className="text-[10px]" style={{ color: "var(--obd-fg-muted)" }}>{r.categoria} · {r.prazo}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {report.dtcs_explicados.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-[0.16em] font-black px-1" style={{ color: "var(--obd-fg-muted)" }}>DTCs explicados</p>
              {report.dtcs_explicados.map((d, i) => (
                <div key={i} className="rounded-xl p-2.5" style={{ background: "rgba(255,255,255,.04)", border: "1px solid var(--obd-border)" }}>
                  <p className="text-[11px] font-mono font-black" style={{ color: "#22d3ee" }}>{d.code}</p>
                  <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>{d.explicacao}</p>
                </div>
              ))}
            </div>
          )}

          {/* Compartilhar relatório */}
          <div className="pt-2 border-t border-white/5">
            <p className="text-[10px] uppercase tracking-[0.16em] font-black mb-1.5" style={{ color: "var(--obd-fg-muted)" }}>Compartilhar relatório</p>
            <ReportShare
              title="Diagnóstico VoltiCar OBD2"
              vehicleLabel={`Veículo #${vehicleId}`}
              contentMd={[
                `**Risco geral:** ${risk.label}`,
                "",
                report.resumo,
                "",
                report.pontos_atencao.length ? "## Pontos de atenção\n" + report.pontos_atencao.map((p) => `- **${p.titulo}** — ${p.detalhe}`).join("\n") : "",
                report.recomendacoes.length ? "## Recomendações\n" + report.recomendacoes.map((r) => `- ${r.acao} _(${r.categoria}, ${r.prazo})_`).join("\n") : "",
                report.dtcs_explicados.length ? "## Códigos explicados\n" + report.dtcs_explicados.map((d) => `- **${d.code}** — ${d.explicacao}`).join("\n") : "",
                "",
                `_Gerado em ${new Date(report.generated_at).toLocaleString("pt-BR")}_`,
              ].filter(Boolean).join("\n")}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================
// 2) Lista de DTCs ativos com "Explicar com IA"
// =========================================================

export function DtcListPanel({ vehicleId }: { vehicleId: number }) {
  const [codes, setCodes] = useState<string[]>([]);
  const [laudos, setLaudos] = useState<Record<string, DtcLaudo>>({});
  const [loadingCode, setLoadingCode] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicleId) return;
    supabase
      .from("obd_sessions")
      .select("dtcs")
      .eq("user_vehicle_id", vehicleId)
      .order("started_at", { ascending: false })
      .limit(3)
      .then(({ data }) => {
        const all = new Set<string>();
        (data ?? []).forEach((s) => {
          const arr = (s.dtcs as string[] | null) ?? [];
          arr.forEach((c) => all.add(c));
        });
        setCodes([...all]);
      });
  }, [vehicleId]);

  const explain = async (code: string) => {
    if (laudos[code]) return;
    setLoadingCode(code);
    try {
      const laudo = await generateDtcLaudo({ data: { vehicleId, dtc: code } });
      setLaudos((m) => ({ ...m, [code]: laudo }));
    } catch (e) {
      toast.error("Falha ao explicar " + code);
    } finally { setLoadingCode(null); }
  };

  if (codes.length === 0) {
    return (
      <div className="obd-neon-panel rounded-[24px] p-4 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4" style={{ color: "#22c55e" }} />
        <p className="text-[12px] font-bold">Sem códigos de falha (DTC) ativos.</p>
      </div>
    );
  }

  return (
    <div className="obd-neon-panel rounded-[24px] p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] uppercase tracking-[0.18em] font-black" style={{ color: "var(--obd-fg-muted)" }}>Códigos de falha (DTC)</p>
        <DtcClearButton onCleared={() => setCodes([])} />
      </div>
      <div className="space-y-2">
        {codes.map((code) => {
          const laudo = laudos[code];
          return (
            <div key={code} className="rounded-xl p-3" style={{ background: "rgba(239,68,68,.06)", border: "1px solid #ef444440" }}>
              <div className="flex items-center justify-between">
                <p className="text-[14px] font-mono font-black" style={{ color: "#ef4444" }}>{code}</p>
                {!laudo && (
                  <Button size="sm" variant="ghost" disabled={loadingCode === code} onClick={() => explain(code)} className="h-7 px-2 text-[11px]">
                    {loadingCode === code ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Sparkles className="w-3 h-3 mr-1" />Explicar</>}
                  </Button>
                )}
              </div>
              {laudo && (
                <div className="mt-2">
                  <p className="text-[12px] font-bold">{laudo.title}</p>
                  <p className="text-[11px] mt-1" style={{ color: "var(--obd-fg-muted)" }}>{laudo.description}</p>
                  {laudo.urgency && <p className="text-[10px] mt-1.5 uppercase tracking-[0.14em] font-black" style={{ color: "#f59e0b" }}>Urgência: {laudo.urgency}</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// =========================================================
// 3) Chat IA inline (pergunte ao seu carro)
// =========================================================

const STORAGE_PREFIX = "obd-chat-v1-";

type StoredMsg = { id: string; role: "user" | "assistant"; content: string };

export function DiagnosticChatPanel({ vehicleId }: { vehicleId: number }) {
  const storageKey = `${STORAGE_PREFIX}${vehicleId}`;
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<StoredMsg[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [action, setAction] = useState<"ler_codigos" | "apagar_codigos" | null>(null);
  const [running, setRunning] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const vinVehicle = useVinResolvedVehicle({ garageBrand: "", garageModel: "", garageYear: null });

  // Executa a leitura real de códigos quando o usuário confirma a ação sugerida.
  const runRead = async () => {
    setRunning(true);
    try {
      const r = await refreshObdExtendedDiagnostics();
      const parts = [
        r.confirmed.length ? `Confirmados: ${r.confirmed.join(", ")}` : "",
        r.pending.length ? `Pendentes: ${r.pending.join(", ")}` : "",
        r.permanent.length ? `Permanentes: ${r.permanent.join(", ")}` : "",
      ].filter(Boolean);
      const msg: StoredMsg = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content: parts.length
          ? `Leitura concluída agora:\n\n- ${parts.join("\n- ")}`
          : "Leitura concluída agora: a central não retornou nenhum código de falha.",
      };
      setHistory((prev) => {
        const final = [...prev, msg];
        try { window.localStorage.setItem(storageKey, JSON.stringify(final.slice(-30))); } catch { /* noop */ }
        return final;
      });
      setAction(null);
    } catch {
      toast.error("Não foi possível ler os códigos agora.");
    } finally { setRunning(false); }
  };


  // Load history
  useEffect(() => {
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem(storageKey) : null;
      setHistory(raw ? (JSON.parse(raw) as StoredMsg[]) : []);
    } catch { setHistory([]); }
  }, [storageKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history, streaming]);

  const persist = (next: StoredMsg[]) => {
    setHistory(next);
    try { window.localStorage.setItem(storageKey, JSON.stringify(next.slice(-30))); } catch { /* noop */ }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || streaming) return;
    const userMsg: StoredMsg = { id: `u_${Date.now()}`, role: "user", content: text };
    const next = [...history, userMsg];
    persist(next);
    setInput("");
    setStreaming(true);

    try {
      // Sessão: sem o token a rota responde 401 e o chat fica mudo.
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;

      // Contexto ao vivo: PIDs sendo lidos agora + identificação pelo chassi.
      const snap = getObdLiveSnapshot();
      const ident = getObdVehicleIdentification();
      const ext = getObdExtendedDiagnostics();
      const live = Object.entries(snap?.pids ?? {})
        .filter(([, r]) => typeof r?.value === "number")
        .map(([pid, r]) => ({ pid, label: r.label, value: r.value, unit: r.unit }));

      const res = await fetch(`/api/garage/vehicles/${vehicleId}/chat`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: text,
          history: next.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          live,
          vin: ident?.vin ?? null,
          ecuName: ident?.ecuName ?? null,
          ...(vinVehicle.source === "vin"
            ? { vinBrand: vinVehicle.brand, vinModel: vinVehicle.model, vinYear: vinVehicle.year }
            : {}),
          scannerConnected: getObdStatus() === "connected",
          dtcs: {
            confirmed: ext.confirmed,
            pending: ext.pending,
            permanent: ext.permanent,
          },

        }),
      });
      if (!res.ok || !res.body) throw new Error(`Falha de rede (${res.status})`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let assistantContent = "";
      const assistantId = `a_${Date.now()}`;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const line of parts) {
          const data = line.replace(/^data:\s*/, "").trim();
          if (!data) continue;
          try {
            const json = JSON.parse(data);
            if (json.content) {
              assistantContent += json.content;
              const shown = assistantContent.replace(/\[\[ACAO:[a-z_]*\]?\]?/gi, "").trimEnd();
              setHistory((prev) => {
                const without = prev.filter((m) => m.id !== assistantId);
                return [...without, { id: assistantId, role: "assistant", content: shown }];
              });
            }
          } catch { /* ignore */ }
        }
      }

      // Ação pedida pela IA — só executa depois da confirmação do usuário.
      const marker = /\[\[ACAO:(ler_codigos|apagar_codigos)\]\]/i.exec(assistantContent);
      setAction(marker && getObdStatus() === "connected"
        ? (marker[1].toLowerCase() as "ler_codigos" | "apagar_codigos")
        : null);
      const finalContent = assistantContent.replace(/\[\[ACAO:[a-z_]*\]\]/gi, "").trim();

      // Persist final
      setHistory((prev) => {
        const final = prev.filter((m) => m.id !== assistantId).concat([{ id: assistantId, role: "assistant", content: finalContent }]);
        try { window.localStorage.setItem(storageKey, JSON.stringify(final.slice(-30))); } catch { /* noop */ }
        return final;
      });

    } catch (e) {
      toast.error("IA indisponível no momento.");
    } finally { setStreaming(false); }
  };

  return (
    <div className="obd-neon-panel rounded-[24px] p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(34,211,238,.12)", border: "1px solid #22d3ee50" }}>
          <Bot className="w-4 h-4" style={{ color: "#22d3ee" }} />
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] font-black" style={{ color: "var(--obd-fg-muted)" }}>Chat IA</p>
          <p className="text-[14px] font-black">Pergunte ao seu carro</p>
        </div>
      </div>

      <div className="rounded-2xl p-3 min-h-[140px] max-h-[320px] overflow-y-auto space-y-2.5" style={{ background: "rgba(255,255,255,.03)", border: "1px solid var(--obd-border)" }}>
        {history.length === 0 && (
          <div className="text-center py-6">
            <p className="text-[11px]" style={{ color: "var(--obd-fg-muted)" }}>Ex: "Minha bateria está saudável?" · "Por que o consumo subiu?"</p>
          </div>
        )}
        {history.map((m) => (
          <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className="max-w-[85%] rounded-2xl px-3 py-2 text-[12px] leading-relaxed"
              style={
                m.role === "user"
                  ? { background: "#22c55e", color: "#03110a" }
                  : { background: "rgba(255,255,255,.06)", color: "var(--obd-fg)", border: "1px solid var(--obd-border)" }
              }
            >
              {m.role === "assistant" ? (
                <div className="prose prose-sm prose-invert max-w-none text-[12px] leading-relaxed [&_p]:my-1 [&_ul]:my-1 [&_li]:my-0">
                  <ReactMarkdown>{m.content || "..."}</ReactMarkdown>
                </div>
              ) : (
                m.content
              )}
            </div>
          </div>
        ))}
        {streaming && history[history.length - 1]?.role === "user" && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-3 py-2 text-[12px] flex items-center gap-2" style={{ background: "rgba(255,255,255,.06)", border: "1px solid var(--obd-border)" }}>
              <Loader2 className="w-3 h-3 animate-spin" /> pensando...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {action && !streaming && (
        <div className="mt-3 rounded-2xl p-3" style={{ background: "rgba(34,211,238,.06)", border: "1px solid #22d3ee40" }}>
          <p className="text-[11px] font-bold mb-2">
            {action === "ler_codigos"
              ? "A IA sugeriu fazer uma nova leitura de códigos no scanner."
              : "A IA sugeriu apagar os códigos de falha. Faça isso apenas após o reparo, com a ignição ligada, motor desligado e veículo parado."}
          </p>
          <div className="flex items-center gap-2">
            {action === "ler_codigos" ? (
              <Button size="sm" onClick={() => void runRead()} disabled={running} className="h-8 text-[11px]">
                {running ? <><Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />Lendo…</> : "Ler códigos agora"}
              </Button>
            ) : (
              <DtcClearButton onCleared={() => setAction(null)} />
            )}
            <Button size="sm" variant="ghost" className="h-8 text-[11px]" onClick={() => setAction(null)}>
              Agora não
            </Button>
          </div>
        </div>
      )}


      <div className="mt-3 flex items-center gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder="Pergunte algo sobre seu carro..."
          className="flex-1 rounded-2xl px-3 py-2 text-[13px] outline-none"
          style={{ background: "rgba(255,255,255,.04)", border: "1px solid var(--obd-border)", color: "var(--obd-fg)" }}
        />
        <button
          onClick={send}
          disabled={streaming || !input.trim()}
          className="w-10 h-10 rounded-2xl flex items-center justify-center active:scale-95 disabled:opacity-50"
          style={{ background: "#22c55e", color: "#03110a", boxShadow: "0 0 16px -6px rgba(34,197,94,.85)" }}
          aria-label="Enviar"
        >
          {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

