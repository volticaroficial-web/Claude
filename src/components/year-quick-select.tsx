import { useState } from "react";
import { Input } from "@/components/ui/input";

const ALL_QUICK_YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];

interface Props {
  value: string;
  onChange: (year: string) => void;
  error?: string;
  minYear?: number;
}

export function YearQuickSelect({ value, onChange, error, minYear }: Props) {
  const [custom, setCustom] = useState(false);
  const [localError, setLocalError] = useState("");
  const selectedNum = value ? Number(value) : null;
  const min = minYear ?? 1980;

  const quickYears = ALL_QUICK_YEARS.filter((y) => y >= min).slice(0, 4);

  // Deixa digitar livremente (digitar "2" de "2022" não pode ser bloqueado).
  // A validação acontece só ao sair do campo.
  function handleChange(raw: string) {
    onChange(raw.replace(/\D/g, "").slice(0, 4));
  }

  function handleBlur() {
    if (!value) return;
    const num = Number(value);
    if (!Number.isFinite(num) || value.length < 4) {
      setLocalError(`Digite o ano com 4 dígitos (mín: ${min})`);
      return;
    }
    if (num < min) {
      setLocalError(`Ano mínimo: ${min}`);
      return;
    }
    if (num > 2030) {
      setLocalError("Ano máximo: 2030");
      return;
    }
    setLocalError("");
  }

  return (
    <div>
      {quickYears.length > 0 && (
        <div className="grid grid-cols-2 min-[390px]:grid-cols-4 gap-2 mb-2">
          {quickYears.map((y) => {
            const isActive = selectedNum === y;
            return (
              <button
                key={y}
                type="button"
                onClick={() => { onChange(String(y)); setCustom(false); }}
                className={`
                  py-2.5 rounded-xl text-sm font-semibold transition-all min-w-0
                  ${isActive
                    ? "bg-blue-500 text-white shadow-lg shadow-blue-500/25"
                    : "bg-gray-800 text-gray-300 hover:bg-gray-700 border border-gray-700"
                  }
                `}
              >
                {y}
              </button>
            );
          })}
        </div>
      )}
      <div>
        {custom ? (
          <Input
            type="text"
            inputMode="numeric"
            maxLength={4}
            placeholder={`Digite o ano (mín: ${min})`}
            value={value}
            onChange={(e) => { setLocalError(""); handleChange(e.target.value); }}
            onBlur={handleBlur}
            className={`bg-gray-800 border-gray-700 text-white text-center h-10 ${error || localError ? "border-red-500" : ""}`}
          />
        ) : (
          <button
            type="button"
            onClick={() => { setCustom(true); onChange(""); }}
            className={`w-full py-2 rounded-xl text-sm font-medium transition-all
              ${selectedNum && !quickYears.includes(selectedNum)
                ? "bg-blue-500/20 text-blue-400 border border-blue-500/40"
                : "bg-gray-800/50 text-gray-500 border border-gray-700 hover:bg-gray-800 hover:text-gray-300"
              }
            `}
          >
            {selectedNum && !quickYears.includes(selectedNum) ? `Outro: ${selectedNum}` : "Outro ano..."}
          </button>
        )}
      </div>
      {(error || localError) && <p className="text-red-400 text-xs mt-1.5">{error || localError}</p>}
      {minYear && (
        <p className="text-gray-600 text-xs mt-1">Ano mínimo: {minYear} (fabricação)</p>
      )}
    </div>
  );
}
