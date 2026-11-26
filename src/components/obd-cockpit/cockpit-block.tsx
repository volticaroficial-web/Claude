// Wrapper sortable de um bloco do cockpit. Renderiza o conteúdo do bloco
// com tipografia mono e bordas técnicas (Mono Grid cockpit). Em modo
// edição mostra handle, X (ocultar) e seta para promover a hero.
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowUp, GripVertical, X } from "lucide-react";
import { COCKPIT_BLOCKS, TONE_VAR, type BlockContext, type BlockId } from "@/lib/obd/cockpit-blocks";

export function CockpitBlock({
  id, ctx, editing, isHero, onHide, onPromote, dim,
}: {
  id: BlockId;
  ctx: BlockContext;
  editing: boolean;
  isHero?: boolean;
  onHide?: () => void;
  onPromote?: () => void;
  /** Esmaece o conteúdo (usado em ghost de drag). */
  dim?: boolean;
}) {
  const def = COCKPIT_BLOCKS[id];
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id, disabled: !editing,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging || dim ? 0.4 : 1,
  };
  if (!def) return null;
  const val = def.resolve(ctx);
  const tone = TONE_VAR[val.tone ?? "neutral"];
  const Icon = def.icon;

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-editing={editing || undefined}
      data-hero={isHero || undefined}
      className={[
        "relative flex flex-col select-none",
        "border rounded-[6px] bg-[var(--obd-surface)]",
        editing
          ? "border-[var(--obd-accent)] border-dashed"
          : "border-[var(--obd-border)]",
        isHero ? "p-4" : "p-3 aspect-square",
      ].join(" ")}
    >
      {/* Header do bloco */}
      <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.18em] text-[var(--obd-fg-muted)]">
        <span className="flex items-center gap-1.5 font-bold">
          <Icon className="w-3 h-3" />
          {def.short}
        </span>
        {editing ? (
          <div className="flex items-center gap-1">
            {!isHero && onPromote && (
              <button
                type="button"
                onClick={onPromote}
                aria-label="Promover a principal"
                className="p-0.5 text-[var(--obd-accent)]"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
            )}
            {onHide && (
              <button
                type="button"
                onClick={onHide}
                aria-label="Ocultar bloco"
                className="p-0.5 text-[var(--obd-fg-muted)]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label="Arrastar bloco"
              className="p-0.5 text-[var(--obd-fg-muted)] cursor-grab active:cursor-grabbing touch-none"
            >
              <GripVertical className="w-3 h-3" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Conteúdo principal */}
      <div className={["flex flex-col items-start justify-end flex-1", isHero ? "mt-2" : "mt-1"].join(" ")}>
        <div className="flex items-baseline gap-1.5 leading-none">
          <span
            className="font-bold tracking-tight"
            style={{ color: tone, fontSize: isHero ? "3.5rem" : "1.5rem", fontVariantNumeric: "tabular-nums" }}
          >
            {val.display}
          </span>
          {val.unit ? (
            <span className="text-[10px] uppercase text-[var(--obd-fg-muted)] tracking-wider">{val.unit}</span>
          ) : null}
        </div>
        {val.hint ? (
          <span className="mt-1 text-[9px] uppercase tracking-widest text-[var(--obd-fg-muted)] truncate w-full">
            {val.hint}
          </span>
        ) : (
          <span className="mt-1 text-[9px] uppercase tracking-widest text-[var(--obd-fg-muted)] truncate w-full">
            {def.label}
          </span>
        )}
      </div>
    </div>
  );
}
