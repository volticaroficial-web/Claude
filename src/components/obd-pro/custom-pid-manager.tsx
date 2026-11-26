import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2, Save, X, Loader2, Settings2, Play, FlaskConical } from "lucide-react";
import {
  listCustomPids,
  upsertCustomPid,
  deleteCustomPid,
  toggleCustomPid,
} from "@/lib/obd/custom-pids.functions";
import { compileFormula } from "@/lib/obd/formula-eval";
import { getObdConnection } from "@/lib/obd/live-session";

type CustomPid = {
  id: string;
  vehicle_id: number | null;
  name: string;
  command: string;
  formula_expr: string;
  unit: string;
  range_min: number;
  range_max: number;
  bytes_expected: number;
  active: boolean;
  source_note: string | null;
};

type FormState = {
  id?: string;
  name: string;
  command: string;
  formula_expr: string;
  unit: string;
  range_min: string;
  range_max: string;
  bytes_expected: string;
  source_note: string;
};

const EMPTY: FormState = {
  name: "",
  command: "22",
  formula_expr: "",
  unit: "",
  range_min: "0",
  range_max: "100",
  bytes_expected: "4",
  source_note: "",
};

export function CustomPidManager({ vehicleId }: { vehicleId?: number | null }) {
  const fetchPids = useServerFn(listCustomPids);
  const upsert = useServerFn(upsertCustomPid);
  const remove = useServerFn(deleteCustomPid);
  const toggle = useServerFn(toggleCustomPid);

  const [items, setItems] = useState<CustomPid[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<FormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ raw: string; value: number | null; bytes: string } | null>(null);
  const [testing, setTesting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetchPids({ data: { vehicleId: vehicleId ?? null } });
      setItems((res.items ?? []) as CustomPid[]);
    } finally {
      setLoading(false);
    }
  }, [fetchPids, vehicleId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const handleSave = async () => {
    if (!editing) return;
    setFormError(null);
    const compiled = compileFormula(editing.formula_expr);
    if (!compiled.ok) { setFormError(compiled.error); return; }
    const rmin = Number(editing.range_min);
    const rmax = Number(editing.range_max);
    if (!Number.isFinite(rmin) || !Number.isFinite(rmax) || rmax <= rmin) {
      setFormError("Range inválido."); return;
    }
    try {
      await upsert({
        data: {
          id: editing.id,
          vehicle_id: vehicleId ?? null,
          name: editing.name.trim(),
          command: editing.command.toUpperCase().trim(),
          formula_expr: editing.formula_expr.trim(),
          unit: editing.unit.trim(),
          range_min: rmin,
          range_max: rmax,
          bytes_expected: Number(editing.bytes_expected) || 4,
          active: true,
          source_note: editing.source_note.trim() || null,
        },
      });
      setEditing(null);
      setTestResult(null);
      await refresh();
    } catch (e) {
      setFormError((e as Error).message);
    }
  };

  const handleTest = async () => {
    if (!editing) return;
    const conn = getObdConnection();
    if (!conn) { setFormError("Conecte o OBD primeiro para testar."); return; }
    const compiled = compileFormula(editing.formula_expr);
    if (!compiled.ok) { setFormError(compiled.error); return; }
    setTesting(true);
    setFormError(null);
    try {
      const r = await conn.readMode22(editing.command.toUpperCase().trim());
      const v = r.notAvailable ? null : compiled.evaluate(r.bytes);
      setTestResult({
        raw: r.raw,
        value: v,
        bytes: r.bytes.map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join(" "),
      });
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="rounded-2xl p-4 space-y-3" style={{ background: "var(--obd-card)", border: "1px solid var(--obd-border)" }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Settings2 className="w-4 h-4" style={{ color: "var(--obd-accent)" }} />
          <h3 className="text-sm font-bold" style={{ color: "var(--obd-fg)" }}>PIDs customizados</h3>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => { setEditing({ ...EMPTY }); setTestResult(null); setFormError(null); }}
            className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full"
            style={{ background: "var(--obd-accent-soft)", color: "var(--obd-accent)" }}
          >
            <Plus className="w-3 h-3" /> Novo
          </button>
        )}
      </div>

      <p className="text-[11px] leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>
        Para PIDs que não têm fonte pública confiável (ex: Honda L15), cadastre você mesmo
        com fórmula vinda de manual oficial ou Torque CSV. Cada byte do payload vira uma letra:
        <code className="ml-1 font-mono">A B C D...</code>. Ex: <code className="font-mono">A*0.1 - 40</code>.
      </p>

      {editing && (
        <div className="space-y-2 p-3 rounded-xl" style={{ background: "var(--obd-surface)" }}>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Nome">
              <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="Pressão de turbo" className={inputClass} maxLength={60} />
            </Field>
            <Field label="Comando hex">
              <input value={editing.command} onChange={(e) => setEditing({ ...editing, command: e.target.value.toUpperCase() })}
                placeholder="221101" className={inputClass + " font-mono"} maxLength={6} />
            </Field>
            <Field label="Fórmula">
              <input value={editing.formula_expr} onChange={(e) => setEditing({ ...editing, formula_expr: e.target.value })}
                placeholder="A*0.1 - 40" className={inputClass + " font-mono"} maxLength={80} />
            </Field>
            <Field label="Unidade">
              <input value={editing.unit} onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                placeholder="kPa" className={inputClass} maxLength={16} />
            </Field>
            <Field label="Mín. válido">
              <input value={editing.range_min} onChange={(e) => setEditing({ ...editing, range_min: e.target.value })}
                type="number" className={inputClass} />
            </Field>
            <Field label="Máx. válido">
              <input value={editing.range_max} onChange={(e) => setEditing({ ...editing, range_max: e.target.value })}
                type="number" className={inputClass} />
            </Field>
          </div>
          <Field label="Fonte (de onde tirou esta fórmula)">
            <input value={editing.source_note} onChange={(e) => setEditing({ ...editing, source_note: e.target.value })}
              placeholder="Manual Honda §3.2 / Torque CSV / Fórum X" className={inputClass} maxLength={200} />
          </Field>

          {formError && (
            <p className="text-xs p-2 rounded-lg" style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}>
              {formError}
            </p>
          )}

          {testResult && (
            <div className="p-2 rounded-lg space-y-1 text-xs" style={{ background: "rgba(34,211,238,0.08)" }}>
              <div><span className="font-bold" style={{ color: "var(--obd-fg)" }}>Resposta crua:</span> <span className="font-mono" style={{ color: "var(--obd-fg-muted)" }}>{testResult.raw || "(vazia)"}</span></div>
              <div><span className="font-bold" style={{ color: "var(--obd-fg)" }}>Bytes payload:</span> <span className="font-mono" style={{ color: "var(--obd-fg-muted)" }}>{testResult.bytes || "(nenhum)"}</span></div>
              <div><span className="font-bold" style={{ color: "var(--obd-fg)" }}>Valor calculado:</span> <span style={{ color: "var(--obd-accent)" }}>{testResult.value ?? "n/a"} {editing.unit}</span></div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button type="button" onClick={handleTest} disabled={testing}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-50"
              style={{ background: "rgba(34,211,238,0.15)", color: "#06b6d4" }}>
              {testing ? <Loader2 className="w-3 h-3 animate-spin" /> : <FlaskConical className="w-3 h-3" />}
              Testar agora
            </button>
            <button type="button" onClick={handleSave}
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg"
              style={{ background: "var(--obd-accent)", color: "#0a0a0a" }}>
              <Save className="w-3 h-3" /> Salvar
            </button>
            <button type="button" onClick={() => { setEditing(null); setTestResult(null); setFormError(null); }}
              className="flex items-center gap-1 text-xs font-medium px-3 py-2 rounded-lg"
              style={{ color: "var(--obd-fg-muted)" }}>
              <X className="w-3 h-3" /> Cancelar
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-xs text-center py-3" style={{ color: "var(--obd-fg-muted)" }}>Carregando…</p>
      ) : items.length === 0 && !editing ? (
        <p className="text-xs text-center py-3" style={{ color: "var(--obd-fg-muted)" }}>Nenhum PID custom cadastrado.</p>
      ) : (
        <div className="space-y-1.5">
          {items.map((p) => (
            <div key={p.id} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "var(--obd-surface)" }}>
              <button type="button"
                onClick={async () => { await toggle({ data: { id: p.id, active: !p.active } }); refresh(); }}
                className="w-8 h-5 rounded-full relative shrink-0 transition-colors"
                style={{ background: p.active ? "var(--obd-accent)" : "rgba(255,255,255,0.1)" }}>
                <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
                  style={{ left: p.active ? "calc(100% - 18px)" : "2px" }} />
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-semibold truncate" style={{ color: "var(--obd-fg)" }}>{p.name}</span>
                  <span className="text-[10px] font-mono" style={{ color: "var(--obd-fg-muted)" }}>{p.command}</span>
                </div>
                <div className="text-[10px] font-mono truncate" style={{ color: "var(--obd-fg-muted)" }}>
                  {p.formula_expr} {p.unit && `→ ${p.unit}`}
                </div>
              </div>
              <button type="button" onClick={() => {
                setEditing({
                  id: p.id, name: p.name, command: p.command, formula_expr: p.formula_expr,
                  unit: p.unit, range_min: String(p.range_min), range_max: String(p.range_max),
                  bytes_expected: String(p.bytes_expected), source_note: p.source_note ?? "",
                });
                setTestResult(null); setFormError(null);
              }} className="p-1.5 rounded-md" style={{ color: "var(--obd-fg-muted)" }}>
                <Play className="w-3.5 h-3.5" />
              </button>
              <button type="button"
                onClick={async () => { if (confirm(`Apagar "${p.name}"?`)) { await remove({ data: { id: p.id } }); refresh(); } }}
                className="p-1.5 rounded-md" style={{ color: "#ef4444" }}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const inputClass = "w-full text-xs px-2.5 py-1.5 rounded-md bg-black/30 border border-white/10 focus:border-white/30 outline-none text-white placeholder:text-white/30";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--obd-fg-muted)" }}>{label}</span>
      {children}
    </label>
  );
}
