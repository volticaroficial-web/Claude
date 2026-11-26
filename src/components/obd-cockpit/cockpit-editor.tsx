// Sheet de edição do cockpit: lista todos os blocos disponíveis (não no
// layout), filtra por aplicabilidade do powertrain e adiciona ao grid.
import { Plus } from "lucide-react";
import { COCKPIT_BLOCKS, ALL_BLOCK_IDS, type BlockContext, type BlockId } from "@/lib/obd/cockpit-blocks";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";

export function CockpitEditor({
  open, onOpenChange, ctx, usedIds, onAdd,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  ctx: BlockContext;
  /** IDs já presentes no layout (hero + cells). Não aparecem na lista. */
  usedIds: Set<BlockId>;
  onAdd: (id: BlockId) => void;
}) {
  const available = ALL_BLOCK_IDS
    .filter((id) => !usedIds.has(id))
    .filter((id) => (COCKPIT_BLOCKS[id].appliesTo?.(ctx) ?? true));

  const byCategory = new Map<string, BlockId[]>();
  for (const id of available) {
    const cat = COCKPIT_BLOCKS[id].category;
    const arr = byCategory.get(cat) ?? [];
    arr.push(id);
    byCategory.set(cat, arr);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="bg-black border-t border-zinc-800 text-zinc-100 p-0">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-zinc-100 text-sm uppercase tracking-widest font-bold" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
            Adicionar bloco
          </SheetTitle>
          <SheetDescription className="text-zinc-500 text-xs">
            Toque para incluir no painel. Aplicáveis ao seu veículo.
          </SheetDescription>
        </SheetHeader>

        <div className="px-5 pb-8 max-h-[60vh] overflow-y-auto space-y-5" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
          {available.length === 0 ? (
            <p className="text-xs text-zinc-500 py-8 text-center uppercase tracking-widest">
              Todos os blocos já estão no painel.
            </p>
          ) : (
            Array.from(byCategory.entries()).map(([cat, ids]) => (
              <section key={cat}>
                <h4 className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 mb-2 font-bold">
                  {cat}
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {ids.map((id) => {
                    const def = COCKPIT_BLOCKS[id];
                    const Icon = def.icon;
                    return (
                      <button
                        type="button"
                        key={id}
                        onClick={() => { onAdd(id); onOpenChange(false); }}
                        className="flex items-center gap-2 border border-zinc-800 rounded-[6px] px-3 py-3 text-left hover:border-zinc-600 transition-colors active:scale-[0.98]"
                      >
                        <Icon className="w-4 h-4 text-zinc-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold text-zinc-100 truncate">{def.label}</p>
                          <p className="text-[9px] uppercase tracking-widest text-zinc-600 truncate">{def.short}</p>
                        </div>
                        <Plus className="w-3.5 h-3.5 text-zinc-500" />
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
