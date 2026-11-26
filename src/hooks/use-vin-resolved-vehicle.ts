// Resolve marca/modelo/ano REAIS a partir do VIN lido pelo OBD (Mode 09).
// Fallback: dados cadastrados na garagem. Importante para o Laboratório,
// onde a marca cadastrada pelo usuário pode estar errada (ex.: "Fiat" cadastrado,
// mas o VIN aponta Volkswagen). As decisões do scanner (allowed/blocked/agregados)
// devem usar a marca real do chassi.
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { subscribeObdIdentification } from "@/lib/obd/live-session";
import { decodeVin } from "@/lib/vin-decoder.functions";
import type { VinDecoded } from "@/lib/vin-decoder";

export type VinResolved = {
  /** Marca efetiva — VIN se disponível, senão garagem. */
  brand: string;
  /** Modelo efetivo — VIN se disponível, senão garagem. */
  model: string;
  /** Ano efetivo — VIN se disponível, senão garagem. */
  year: number | null;
  /** VIN lido (17 chars), quando disponível. */
  vin: string | null;
  /** Resultado completo do decoder, para UI auxiliar. */
  decoded: VinDecoded | null;
  /** "vin" quando os dados vieram do chassi; "garage" caso contrário. */
  source: "vin" | "garage";
  resolving: boolean;
};

export function useVinResolvedVehicle(args: {
  garageBrand: string;
  garageModel: string;
  garageYear: number | null;
}): VinResolved {
  const decodeVinFn = useServerFn(decodeVin);
  const [vin, setVin] = useState<string | null>(null);
  const [decoded, setDecoded] = useState<VinDecoded | null>(null);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    const unsub = subscribeObdIdentification((ident) => {
      setVin(ident?.vin ?? null);
    });
    return () => { unsub(); };
  }, []);

  useEffect(() => {
    if (!vin) { setDecoded(null); return; }
    let cancel = false;
    setResolving(true);
    decodeVinFn({ data: { vin } })
      .then((res) => { if (!cancel) setDecoded(res); })
      .catch(() => { if (!cancel) setDecoded(null); })
      .finally(() => { if (!cancel) setResolving(false); });
    return () => { cancel = true; };
  }, [vin, decodeVinFn]);

  const vinBrand = decoded?.make?.trim() ?? "";
  const vinModel = decoded?.model?.trim() ?? "";
  const vinYear = decoded?.year ?? null;

  if (vin && vinBrand) {
    return {
      brand: vinBrand,
      model: vinModel || args.garageModel,
      year: vinYear ?? args.garageYear,
      vin,
      decoded,
      source: "vin",
      resolving,
    };
  }
  return {
    brand: args.garageBrand,
    model: args.garageModel,
    year: args.garageYear,
    vin,
    decoded,
    source: "garage",
    resolving,
  };
}
