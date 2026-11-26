import { useState } from "react";
import { Check, Car, ChevronDown } from "lucide-react";

export const VEHICLE_COLORS: { name: string; hex: string; ring?: boolean; group: "popular" | "outras" }[] = [
  { name: "Branco", hex: "#F8FAFC", ring: true, group: "popular" },
  { name: "Preto", hex: "#0A0A0A", group: "popular" },
  { name: "Prata", hex: "#C7CCD1", ring: true, group: "popular" },
  { name: "Cinza", hex: "#6B7280", group: "popular" },
  { name: "Azul", hex: "#1D4ED8", group: "popular" },
  { name: "Vermelho", hex: "#DC2626", group: "popular" },
  { name: "Verde", hex: "#15803D", group: "outras" },
  { name: "Marrom", hex: "#78350F", group: "outras" },
  { name: "Bege", hex: "#D9C9A8", ring: true, group: "outras" },
  { name: "Amarelo", hex: "#EAB308", ring: true, group: "outras" },
  { name: "Laranja", hex: "#EA580C", group: "outras" },
  { name: "Dourado", hex: "#B8860B", group: "outras" },
  { name: "Vinho", hex: "#6B1A2A", group: "outras" },
  { name: "Outra", hex: "#E2E8F0", group: "outras" },
];

interface Props {
  value: string;
  onChange: (color: string) => void;
  className?: string;
}

export function VehicleColorSelect({ value, onChange, className = "" }: Props) {
  const [showMore, setShowMore] = useState(false);
  const selected = VEHICLE_COLORS.find((c) => c.name === value);
  const popular = VEHICLE_COLORS.filter((c) => c.group === "popular");
  const outras = VEHICLE_COLORS.filter((c) => c.group === "outras");

  return (
    <div className={`space-y-2.5 sm:space-y-3 ${className}`}>
      {/* Preview do carro com cor selecionada */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center transition-colors shrink-0"
          style={{ background: selected ? `${selected.hex}20` : "#374151" }}
        >
          <Car
            className="w-5 h-5 sm:w-6 sm:h-6 transition-colors"
            style={{ color: selected?.hex ?? "#94a3b8" }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white text-sm font-medium">
            {selected ? selected.name : "Selecione uma cor"}
          </p>
          {selected && selected.name !== "Outra" && (
            <p className="text-gray-400 text-xs">
              Cor identificada pelo sistema
            </p>
          )}
        </div>
      </div>

      {/* Cores populares */}
      <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
        {popular.map((c) => (
          <ColorSwatch
            key={c.name}
            color={c}
            selected={value === c.name}
            onClick={() => onChange(c.name)}
          />
        ))}
      </div>

      {/* Cores adicionais */}
      {showMore && (
        <div className="grid grid-cols-6 gap-2 sm:gap-2.5 animate-in fade-in slide-in-from-top-2 duration-200">
          {outras.map((c) => (
            <ColorSwatch
              key={c.name}
              color={c}
              selected={value === c.name}
              onClick={() => onChange(c.name)}
            />
          ))}
        </div>
      )}

      {/* Toggle mais cores */}
      <button
        type="button"
        onClick={() => setShowMore((v) => !v)}
        className="flex items-center gap-1 text-gray-400 text-xs hover:text-white transition-colors"
      >
        <ChevronDown className={`w-3 h-3 transition-transform ${showMore ? "rotate-180" : ""}`} />
        {showMore ? "Menos cores" : "Mais cores"}
      </button>
    </div>
  );
}

function ColorSwatch({
  color,
  selected,
  onClick,
}: {
  color: (typeof VEHICLE_COLORS)[0];
  selected: boolean;
  onClick: () => void;
}) {
  const isLight = color.ring || color.name === "Bege" || color.name === "Amarelo";
  return (
    <button
      type="button"
      title={color.name}
      aria-label={color.name}
      aria-pressed={selected}
      onClick={onClick}
      className={`relative aspect-square min-h-8 rounded-full transition-all duration-150 ${
        selected
          ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-background scale-110"
          : "ring-1 ring-border/60 hover:scale-105"
      } ${isLight ? "border border-border" : ""}`}
      style={{ background: color.hex }}
    >
      {selected && (
        <Check
          className={`absolute inset-0 m-auto w-3.5 h-3.5 ${
            isLight ? "text-gray-900" : "text-white"
          }`}
        />
      )}
    </button>
  );
}
