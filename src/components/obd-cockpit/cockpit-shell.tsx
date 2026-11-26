// CockpitShell — esqueleto "Mono Grid cockpit" do painel OBD.
// 4 zonas:
//   1. Status bar (conexão, VIN, latência) — 40px
//   2. Hero (1 bloco grande)
//   3. Grid 2 colunas com os demais blocos
//   4. Action bar (DTC, REC, EXPORT)
//
// O usuário entra em modo edição pelo botão de engrenagem na status bar.
// Em edição: drag/drop (toque + mouse), ocultar, promover a hero, adicionar
// blocos novos via sheet.
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";

import { useMemo, useState } from "react";
import {
  DndContext, DragOverlay, PointerSensor, TouchSensor, closestCenter,
  useSensor, useSensors, type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy } from "@dnd-kit/sortable";
import { AlertTriangle, Check, Disc, Download, Plus, Settings2 } from "lucide-react";

import { CockpitBlock } from "@/components/obd-cockpit/cockpit-block";
import { CockpitEditor } from "@/components/obd-cockpit/cockpit-editor";
import { COCKPIT_BLOCKS, type BlockContext, type BlockId } from "@/lib/obd/cockpit-blocks";
import { useObdLayout } from "@/hooks/use-obd-layout";

export type CockpitAction = { label: string; onClick: () => void; disabled?: boolean };

export function CockpitShell({
  vehicleId, ctx, actions,
}: {
  vehicleId: number;
  ctx: BlockContext;
  actions?: {
    dtc?: CockpitAction;
    record?: CockpitAction & { active?: boolean };
    export?: CockpitAction;
  };
}) {
  const { layout, setLayout, loaded } = useObdLayout({
    vehicleId,
    ctx: { hasEngine: ctx.hasEngine, hasBattery: ctx.hasBattery },
  });
  const [editing, setEditing] = useState(false);
  const [picker, setPicker] = useState(false);
  const [activeDrag, setActiveDrag] = useState<BlockId | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );

  const usedIds = useMemo(() => new Set<BlockId>([layout.hero as BlockId, ...layout.cells as BlockId[]]), [layout]);

  function handleDragStart(e: DragStartEvent) {
    setActiveDrag(e.active.id as BlockId);
  }

  function handleDragEnd(e: DragEndEvent) {
    setActiveDrag(null);
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const cells = layout.cells as BlockId[];
    const oldIdx = cells.indexOf(active.id as BlockId);
    const newIdx = cells.indexOf(over.id as BlockId);
    if (oldIdx < 0 || newIdx < 0) return;
    setLayout({ ...layout, cells: arrayMove(cells, oldIdx, newIdx) });
  }

  function hideBlock(id: BlockId) {
    if (id === layout.hero) return; // hero não pode ser ocultado sem ser substituído
    const cells = (layout.cells as BlockId[]).filter((c) => c !== id);
    const hidden = Array.from(new Set([...(layout.hidden ?? []), id])) as BlockId[];
    setLayout({ ...layout, cells, hidden });
  }

  function promoteHero(id: BlockId) {
    if (id === layout.hero) return;
    const oldHero = layout.hero as BlockId;
    const cells = (layout.cells as BlockId[]).filter((c) => c !== id);
    cells.unshift(oldHero);
    setLayout({ ...layout, hero: id, cells });
  }

  function addBlock(id: BlockId) {
    if (usedIds.has(id)) return;
    const cells = [...(layout.cells as BlockId[]), id];
    const hidden = (layout.hidden ?? []).filter((h) => h !== id);
    setLayout({ ...layout, cells, hidden });
  }

  return (
    <div
      data-obd-cockpit
      className="flex flex-col w-full"
      style={{
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        background: "var(--obd-bg)",
        color: "var(--obd-fg)",
        minHeight: "100%",
      }}
    >
      {/* 1. STATUS BAR */}
      <header
        className="h-10 px-4 flex items-center justify-between border-b text-[10px] tracking-tighter"
        style={{ borderColor: "var(--obd-border)" }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex items-center gap-1.5 shrink-0">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: ctx.connection.connected ? "#22c55e" : "#52525b" }}
            />
            <span className="font-bold" style={{ color: "var(--obd-fg)" }}>
              {ctx.connection.connected ? "OBDII_LINK" : "OFFLINE"}
            </span>
          </span>
          {ctx.vin ? (
            <span className="truncate" style={{ color: "var(--obd-fg-muted)" }}>
              VIN: …{ctx.vin.slice(-6)}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-3 shrink-0" style={{ color: "var(--obd-fg-muted)" }}>
          {typeof ctx.connection.latencyMs === "number" ? (
            <span>LAT: {Math.round(ctx.connection.latencyMs)}ms</span>
          ) : null}
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-label={editing ? "Concluir edição" : "Editar painel"}
            className="p-1 -mr-1"
            style={{ color: editing ? "var(--obd-accent)" : "var(--obd-fg-muted)" }}
          >
            {editing ? <Check className="w-3.5 h-3.5" /> : <Settings2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* 2 + 3. CONTEÚDO */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <main className="flex-1 p-3 space-y-3">
          {/* Banner discreto de edição */}
          {editing ? (
            <div
              className="px-3 py-2 text-[10px] uppercase tracking-widest rounded-[4px] border flex items-center justify-between"
              style={{
                borderColor: "var(--obd-accent)",
                color: "var(--obd-accent)",
                background: "color-mix(in oklab, var(--obd-accent) 8%, transparent)",
              }}
            >
              <span>Modo edição</span>
              <button
                type="button"
                onClick={() => setPicker(true)}
                className="flex items-center gap-1 font-bold"
              >
                <Plus className="w-3 h-3" /> Adicionar bloco
              </button>
            </div>
          ) : null}

          {/* HERO */}
          <CockpitBlock
            id={layout.hero as BlockId}
            ctx={ctx}
            editing={editing}
            isHero
          />

          {/* GRID */}
          <SortableContext items={layout.cells as BlockId[]} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-2 gap-3">
              {(layout.cells as BlockId[]).map((id) => (
                <CockpitBlock
                  key={id}
                  id={id}
                  ctx={ctx}
                  editing={editing}
                  onHide={editing ? () => hideBlock(id) : undefined}
                  onPromote={editing ? () => promoteHero(id) : undefined}
                />
              ))}
            </div>
          </SortableContext>

          {!loaded ? (
            <p className="text-[10px] uppercase tracking-widest text-center" style={{ color: "var(--obd-fg-muted)" }}>
              Sincronizando layout…
            </p>
          ) : null}
        </main>

        <DragOverlay>
          {activeDrag ? (
            <div className="opacity-90">
              <CockpitBlock id={activeDrag} ctx={ctx} editing isHero={false} dim />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* 4. ACTION BAR */}
      <footer
        className="h-20 px-6 border-t flex items-center justify-between"
        style={{ borderColor: "var(--obd-border)", background: "var(--obd-bg)" }}
      >
        <ActionButton
          icon={<AlertTriangle className="w-5 h-5" />}
          label="DTC"
          onClick={actions?.dtc?.onClick}
          disabled={actions?.dtc?.disabled || !actions?.dtc}
        />
        <ActionButton
          icon={<Disc className={["w-4 h-4 rounded-full", actions?.record?.active ? "animate-pulse" : ""].join(" ")} fill={actions?.record?.active ? "currentColor" : "none"} />}
          label={actions?.record?.active ? "REC •" : "REC"}
          tone={actions?.record?.active ? "rec" : "neutral"}
          onClick={actions?.record?.onClick}
          disabled={actions?.record?.disabled || !actions?.record}
        />
        <ActionButton
          icon={<Download className="w-5 h-5" />}
          label="EXPORT"
          onClick={actions?.export?.onClick}
          disabled={actions?.export?.disabled || !actions?.export}
        />
      </footer>

      <CockpitEditor
        open={picker}
        onOpenChange={setPicker}
        ctx={ctx}
        usedIds={usedIds}
        onAdd={addBlock}
      />
    </div>
  );
}

function ActionButton({
  icon, label, onClick, disabled, tone = "neutral",
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  tone?: "neutral" | "rec";
}) {
  const color = tone === "rec" ? "var(--obd-rec)" : "var(--obd-fg-muted)";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-1 disabled:opacity-40"
      style={{ color }}
    >
      <span
        className="w-10 h-10 border rounded-[4px] flex items-center justify-center"
        style={{
          borderColor: tone === "rec"
            ? "color-mix(in oklab, var(--obd-rec) 40%, transparent)"
            : "var(--obd-border)",
          background: tone === "rec"
            ? "color-mix(in oklab, var(--obd-rec) 8%, transparent)"
            : "transparent",
        }}
      >
        {icon}
      </span>
      <span className="text-[8px] font-bold uppercase tracking-tighter">{label}</span>
    </button>
  );
}
