import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Loader2, RefreshCcw, AlertCircle, BookOpen, User2 } from "lucide-react";
import {
  subscribeObdMode22,
  subscribeObdIdentification,
  probeObdMode22,
  type Mode22Reading,
  type ObdVehicleIdentification,
} from "@/lib/obd/live-session";
import { listCustomPids } from "@/lib/obd/custom-pids.functions";
import { wmiToBrand } from "@/lib/obd/manufacturer-protocols";

type Props = {
  brandText?: string | null;
  vehicleId?: number | null;
};

export function ExtendedReadingsCard({ brandText, vehicleId }: Props) {
  const fetchCustoms = useServerFn(listCustomPids);
  const [rows, setRows] = useState<Mode22Reading[]>([]);
  const [ident, setIdent] = useState<ObdVehicleIdentification | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubRows = subscribeObdMode22(setRows);
    const unsubIdent = subscribeObdIdentification(setIdent);
    return () => { unsubRows(); unsubIdent(); };
  }, []);

  const handleProbe = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetchCustoms({ data: { vehicleId: vehicleId ?? null } });
      const customs = (res.items ?? []).filter((p) => p.active);
      const brandFromVin = ident?.vin ? wmiToBrand(ident.vin)?.brand : null;
      const brand = brandFromVin ?? (brandText?.toLowerCase().trim() || null);
      await probeObdMode22({ brand, customs });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [fetchCustoms, vehicleId, ident, brandText]);

  const catalogRows = rows.filter((r) => r.origin === "catalog");
  const customRows = rows.filter((r) => r.origin === "custom");

  return (
    <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-card)", border: "1px solid var(--obd-border)" }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4" style={{ color: "var(--obd-accent)" }} />
          <h3 className="text-sm font-bold" style={{ color: "var(--obd-fg)" }}>Dados estendidos (Mode 22)</h3>
        </div>
        <button
          type="button"
          onClick={handleProbe}
          disabled={busy}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full transition-opacity disabled:opacity-50"
          style={{ background: "var(--obd-accent-soft)", color: "var(--obd-accent)" }}
        >
          {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCcw className="w-3 h-3" />}
          {busy ? "Lendo..." : "Ler agora"}
        </button>
      </div>

      {error && (
        <div className="flex gap-2 items-start text-xs p-2 rounded-lg" style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}>
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {rows.length === 0 && !busy && (
        <p className="text-xs leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>
          Mode 22 lê PIDs proprietários do fabricante (SoH de bateria, temperaturas
          internas, etc). Toque em <strong>Ler agora</strong> para tentar com o
          catálogo da marca e seus PIDs customizados.
        </p>
      )}

      {catalogRows.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--obd-fg-muted)" }}>
            <BookOpen className="w-3 h-3" />
            Catálogo da marca
          </div>
          {catalogRows.map((r) => <ReadingRow key={r.key} r={r} />)}
        </div>
      )}

      {customRows.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--obd-fg-muted)" }}>
            <User2 className="w-3 h-3" />
            Customizado por você
          </div>
          {customRows.map((r) => <ReadingRow key={r.key} r={r} />)}
        </div>
      )}
    </div>
  );
}

function ReadingRow({ r }: { r: Mode22Reading }) {
  return (
    <div className="flex items-center justify-between gap-2 p-2 rounded-lg" style={{ background: "var(--obd-surface)" }}>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-xs font-semibold truncate" style={{ color: "var(--obd-fg)" }}>{r.label}</span>
          <span className="text-[10px] font-mono" style={{ color: "var(--obd-fg-muted)" }}>{r.cmd}</span>
        </div>
        {r.source && (
          <p className="text-[10px] truncate" style={{ color: "var(--obd-fg-muted)" }}>{r.source}</p>
        )}
      </div>
      <div className="text-right shrink-0">
        {r.notAvailable || r.value == null ? (
          <span className="text-[11px] font-medium" style={{ color: "var(--obd-fg-muted)" }}>Não suportado</span>
        ) : (
          <>
            <span className="text-base font-bold tabular-nums" style={{ color: "var(--obd-fg)" }}>
              {r.value.toFixed(r.value % 1 === 0 ? 0 : 2)}
            </span>
            {r.unit && <span className="text-[11px] ml-1" style={{ color: "var(--obd-fg-muted)" }}>{r.unit}</span>}
          </>
        )}
      </div>
    </div>
  );
}
