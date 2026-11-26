import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export interface HorarioGroup {
  open: boolean;
  from: string;
  to: string;
}

export interface HorarioValue {
  weekdays: HorarioGroup;
  saturday: HorarioGroup;
  sunday: HorarioGroup;
}

export function defaultHorario(): HorarioValue {
  return {
    weekdays: { open: true, from: "08:00", to: "18:00" },
    saturday: { open: true, from: "08:00", to: "13:00" },
    sunday: { open: false, from: "09:00", to: "13:00" },
  };
}

export function horarioToString(h: HorarioValue): string {
  const parts: string[] = [];
  if (h.weekdays.open) parts.push(`Seg-Sex: ${h.weekdays.from}–${h.weekdays.to}`);
  if (h.saturday.open) parts.push(`Sáb: ${h.saturday.from}–${h.saturday.to}`);
  if (h.sunday.open) parts.push(`Dom/Fer: ${h.sunday.from}–${h.sunday.to}`);
  if (parts.length === 0) return "Fechado";
  return parts.join(" | ");
}

export function parseHorario(raw: string | null | undefined): HorarioValue {
  if (!raw) return defaultHorario();
  try {
    const parsed = JSON.parse(raw) as HorarioValue;
    if (parsed && typeof parsed === "object" && "weekdays" in parsed) return parsed;
  } catch {
    // not JSON — legacy string format, return default
  }
  return defaultHorario();
}

const TIMES = Array.from({ length: 28 }, (_, i) => {
  const totalMin = i * 30 + 6 * 60; // starts at 06:00
  const h = Math.floor(totalMin / 60) % 24;
  const m = totalMin % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
});

interface GroupRowProps {
  label: string;
  value: HorarioGroup;
  onChange: (g: HorarioGroup) => void;
}

function GroupRow({ label, value, onChange }: GroupRowProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 py-3 border-b last:border-0">
      <div className="flex items-center gap-3 min-w-[160px]">
        <Switch
          checked={value.open}
          onCheckedChange={(v) => onChange({ ...value, open: v })}
        />
        <Label className="text-sm font-medium w-32">{label}</Label>
      </div>
      {value.open ? (
        <div className="flex items-center gap-2 ml-1">
          <select
            value={value.from}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            {TIMES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <span className="text-muted-foreground text-sm">até</span>
          <select
            value={value.to}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            {TIMES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      ) : (
        <span className="text-sm text-muted-foreground ml-1">Fechado</span>
      )}
    </div>
  );
}

interface HorarioSelectorProps {
  value: HorarioValue;
  onChange: (v: HorarioValue) => void;
}

export function HorarioSelector({ value, onChange }: HorarioSelectorProps) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <GroupRow
        label="Segunda a Sexta"
        value={value.weekdays}
        onChange={(g) => onChange({ ...value, weekdays: g })}
      />
      <GroupRow
        label="Sábado"
        value={value.saturday}
        onChange={(g) => onChange({ ...value, saturday: g })}
      />
      <GroupRow
        label="Dom. e Feriados"
        value={value.sunday}
        onChange={(g) => onChange({ ...value, sunday: g })}
      />
    </div>
  );
}
