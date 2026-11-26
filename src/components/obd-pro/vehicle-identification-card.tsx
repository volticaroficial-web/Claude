import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  subscribeObdIdentification,
  type ObdVehicleIdentification,
} from "@/lib/obd/live-session";
import { decodeVin } from "@/lib/vin-decoder.functions";
import type { VinDecoded } from "@/lib/vin-decoder";

/**
 * Identificação estática do veículo via SAE J1979 Modo 09 + decodificação de VIN.
 *
 * Mostra apenas dados REAIS retornados pela ECU (VIN, ECU Name, Calibration ID,
 * CVN). Quando o VIN é válido, dispara `decodeVin` (server fn que combina
 * parser local ISO 3779 com NHTSA) e exibe marca/ano/país.
 *
 * Nada é inventado: se o WMI não está catalogado ou o NHTSA não devolve,
 * mostramos "—" explícito (regra de seriedade do módulo OBD).
 */
export function VehicleIdentificationCard({ compact = false }: { compact?: boolean }) {
  const [ident, setIdent] = useState<ObdVehicleIdentification | null>(null);
  const [decoded, setDecoded] = useState<VinDecoded | null>(null);
  const [decoding, setDecoding] = useState(false);
  const decodeVinFn = useServerFn(decodeVin);

  useEffect(() => {
    const unsub = subscribeObdIdentification(setIdent);
    return () => { unsub(); };
  }, []);

  // Decodifica VIN sempre que mudar. Cache implícito por VIN: evita re-fetch
  // quando o mesmo carro reconecta.
  useEffect(() => {
    const vin = ident?.vin?.trim();
    if (!vin) { setDecoded(null); return; }
    if (decoded?.vin === vin.toUpperCase()) return;
    let cancelled = false;
    setDecoding(true);
    decodeVinFn({ data: { vin } })
      .then((res) => { if (!cancelled) setDecoded(res); })
      .catch(() => { if (!cancelled) setDecoded(null); })
      .finally(() => { if (!cancelled) setDecoding(false); });
    return () => { cancelled = true; };
  }, [ident?.vin, decodeVinFn, decoded?.vin]);

  const hasAny =
    !!ident && (ident.vin || ident.ecuName || ident.calId || ident.cvn);

  if (!ident || !hasAny) return null;

  const rows: Array<{ label: string; value: string | null; mono?: boolean }> = [
    { label: "VIN (chassi)", value: ident.vin, mono: true },
    { label: "ECU", value: ident.ecuName },
    { label: "Calibration ID", value: ident.calId, mono: true },
    { label: "CVN", value: ident.cvn, mono: true },
  ];

  const showDecoded = !!decoded?.valid && (decoded.make || decoded.model || decoded.year || decoded.country);

  return (
    <div
      className="rounded-2xl border p-4"
      style={{
        background: "rgba(15,23,42,0.55)",
        borderColor: "rgba(148,163,184,0.18)",
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
            Identificação do veículo
          </p>
          <p className="text-[10px] text-slate-500">SAE J1979 — Modo 09</p>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
          ECU
        </span>
      </div>

      {showDecoded && decoded && (
        <div
          className="mb-3 rounded-xl border p-3"
          style={{ background: "rgba(16,185,129,0.06)", borderColor: "rgba(16,185,129,0.25)" }}
        >
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <p className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
              Veículo reconhecido
            </p>
            <span className="text-[9px] text-slate-500">
              {decoded.source === "consultarplaca"
                ? "ConsultarPlaca"
                : decoded.source === "local"
                  ? "WMI ISO 3779"
                  : decoded.source === "nhtsa"
                    ? "NHTSA vPIC"
                    : "WMI + NHTSA"}
            </span>
          </div>
          <p className="text-base font-semibold text-slate-100">
            {[decoded.make, decoded.model, decoded.version, decoded.year].filter(Boolean).join(" ") || "—"}
          </p>
          {(decoded.displacementCc || decoded.powerHp || decoded.fuel) && (
            <p className="text-[11px] text-slate-300 mt-0.5">
              {[
                decoded.displacementCc ? `${(decoded.displacementCc / 1000).toFixed(1)}L` : null,
                decoded.fuel,
                decoded.powerHp ? `${decoded.powerHp}cv` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {(decoded.color || decoded.plate || decoded.city) && (
            <p className="text-[11px] text-slate-400 mt-0.5">
              {[
                decoded.color,
                decoded.plate,
                decoded.city && decoded.uf ? `${decoded.city}/${decoded.uf}` : decoded.city,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {decoded.country && decoded.source !== "consultarplaca" && (
            <p className="text-[11px] text-slate-400 mt-0.5">Origem: {decoded.country}</p>
          )}
          {!decoded.make && !decoded.model && (
            <p className="text-[11px] text-amber-300/80 mt-1">
              WMI {decoded.vin.slice(0, 3)} não catalogado — só foi possível decodificar ano e país.
            </p>
          )}
        </div>
      )}
      {decoding && !decoded && (
        <p className="mb-3 text-[11px] text-slate-500">Decodificando VIN…</p>
      )}

      <div className={compact ? "space-y-2" : "grid grid-cols-1 sm:grid-cols-2 gap-3"}>
        {rows.map((r) => (
          <div key={r.label}>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">
              {r.label}
            </p>
            <p
              className={`text-sm text-slate-100 break-all ${r.mono ? "font-mono" : "font-semibold"}`}
            >
              {r.value ?? <span className="text-slate-600">—</span>}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
