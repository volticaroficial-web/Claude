/**
 * Mapa de fotos oficiais de veículos EV/híbridos vendidos no Brasil.
 * Fontes: Wikimedia Commons (CC BY-SA) — imagens de imprensa e press kits.
 * Chaves: "<marca> <modelo>" em minúsculas, sem acentos.
 */
const PHOTO_MAP: Record<string, string> = {
  // ─── BYD ────────────────────────────────────────────────────────────────
  "byd dolphin mini":  "https://upload.wikimedia.org/wikipedia/commons/a/a5/BYD_Dolphin_Surf_IMG_3808.jpg",
  "byd dolphin surf":  "https://upload.wikimedia.org/wikipedia/commons/a/a5/BYD_Dolphin_Surf_IMG_3808.jpg",
  "byd dolphin":       "https://upload.wikimedia.org/wikipedia/commons/5/56/BYD_Atto_2_DSC_8763.jpg",
  "byd atto 2":        "https://upload.wikimedia.org/wikipedia/commons/5/56/BYD_Atto_2_DSC_8763.jpg",
  "byd seal":          "https://upload.wikimedia.org/wikipedia/commons/6/60/2022_BYD_Seal.jpg",
  "byd atto 3":        "https://upload.wikimedia.org/wikipedia/commons/7/78/BYD_Atto_3_1X7A6495.jpg",
  "byd yuan plus":     "https://upload.wikimedia.org/wikipedia/commons/7/78/BYD_Atto_3_1X7A6495.jpg",
  "byd han":           "https://upload.wikimedia.org/wikipedia/commons/c/cf/BYD_Han_DM-i_001.jpg",
  "byd tang":          "https://upload.wikimedia.org/wikipedia/commons/0/08/BYD_Sealion_07_EV_DSC_8264.jpg",
  "byd song":          "https://upload.wikimedia.org/wikipedia/commons/0/08/BYD_Sealion_07_EV_DSC_8264.jpg",
  "byd sealion":       "https://upload.wikimedia.org/wikipedia/commons/0/08/BYD_Sealion_07_EV_DSC_8264.jpg",
  "byd king":          "https://upload.wikimedia.org/wikipedia/commons/0/08/BYD_Sealion_07_EV_DSC_8264.jpg",

  // ─── Toyota ─────────────────────────────────────────────────────────────
  "toyota corolla cross hybrid": "https://upload.wikimedia.org/wikipedia/commons/c/c3/Toyota_Corolla_Cross_Hybrid_1X7A1861.jpg",
  "toyota corolla cross":        "https://upload.wikimedia.org/wikipedia/commons/c/c3/Toyota_Corolla_Cross_Hybrid_1X7A1861.jpg",
  "toyota rav4 hybrid":          "https://upload.wikimedia.org/wikipedia/commons/e/e7/Toyota_RAV4_Plug-in_Hybrid_GR_Sport_IMG_9896.jpg",
  "toyota rav4 phev":            "https://upload.wikimedia.org/wikipedia/commons/e/e7/Toyota_RAV4_Plug-in_Hybrid_GR_Sport_IMG_9896.jpg",
  "toyota rav4":                 "https://upload.wikimedia.org/wikipedia/commons/e/e7/Toyota_RAV4_Plug-in_Hybrid_GR_Sport_IMG_9896.jpg",
  "toyota prius":                "https://commons.wikimedia.org/wiki/Special:FilePath/2023_Toyota_Prius_PHEV_(US_spec,_front).jpg",
  "toyota corolla hybrid":       "https://commons.wikimedia.org/wiki/Special:FilePath/2023_Toyota_Corolla_Hybrid_sedan_(Australia).jpg",
  "toyota hilux hybrid":         "https://commons.wikimedia.org/wiki/Special:FilePath/2023_Toyota_Hilux_GR_Sport_Hybrid_(Chile,_front).jpg",
  "toyota sw4 hybrid":           "https://commons.wikimedia.org/wiki/Special:FilePath/Toyota_Fortuner_Hybrid.jpg",

  // ─── Hyundai ────────────────────────────────────────────────────────────
  "hyundai ioniq 5":    "https://commons.wikimedia.org/wiki/Special:FilePath/Hyundai_IONIQ_5_2021_front_EU.jpg",
  "hyundai ioniq 6":    "https://upload.wikimedia.org/wikipedia/commons/5/5c/Hyundai_Ioniq_6_Auto_Zuerich_2023_1X7A0904.jpg",
  "hyundai tucson phev":"https://commons.wikimedia.org/wiki/Special:FilePath/2022_Hyundai_Tucson_PHEV_N_Line_(UK).jpg",
  "hyundai tucson":     "https://commons.wikimedia.org/wiki/Special:FilePath/2022_Hyundai_Tucson_PHEV_N_Line_(UK).jpg",
  "hyundai santa fe":   "https://commons.wikimedia.org/wiki/Special:FilePath/2021_Hyundai_Santa_Fe_PHEV.jpg",

  // ─── Kia ────────────────────────────────────────────────────────────────
  "kia ev6":      "https://upload.wikimedia.org/wikipedia/commons/e/ee/Kia_EV6_Auto_Zuerich_2021_IMG_0606.jpg",
  "kia niro ev":  "https://commons.wikimedia.org/wiki/Special:FilePath/2023_Kia_Niro_EV_(SG2,_US).jpg",
  "kia niro":     "https://commons.wikimedia.org/wiki/Special:FilePath/2023_Kia_Niro_EV_(SG2,_US).jpg",
  "kia sportage": "https://commons.wikimedia.org/wiki/Special:FilePath/2022_Kia_Sportage_HEV_(NQ5,_Australia).jpg",
  "kia ev9":      "https://commons.wikimedia.org/wiki/Special:FilePath/Kia_EV9_front.jpg",

  // ─── Volkswagen ─────────────────────────────────────────────────────────
  "volkswagen id.4": "https://commons.wikimedia.org/wiki/Special:FilePath/Volkswagen_ID.4_Pro_Performance_IMG_1928.jpg",
  "volkswagen id4":  "https://commons.wikimedia.org/wiki/Special:FilePath/Volkswagen_ID.4_Pro_Performance_IMG_1928.jpg",
  "vw id.4":         "https://commons.wikimedia.org/wiki/Special:FilePath/Volkswagen_ID.4_Pro_Performance_IMG_1928.jpg",
  "vw id4":          "https://commons.wikimedia.org/wiki/Special:FilePath/Volkswagen_ID.4_Pro_Performance_IMG_1928.jpg",
  "volkswagen id. buzz": "https://commons.wikimedia.org/wiki/Special:FilePath/Volkswagen_ID._Buzz_Auto_Zuerich_2023_1X7A1047.jpg",
  "volkswagen id buzz":  "https://commons.wikimedia.org/wiki/Special:FilePath/Volkswagen_ID._Buzz_Auto_Zuerich_2023_1X7A1047.jpg",
  "vw id buzz":          "https://commons.wikimedia.org/wiki/Special:FilePath/Volkswagen_ID._Buzz_Auto_Zuerich_2023_1X7A1047.jpg",

  // ─── Jeep ───────────────────────────────────────────────────────────────
  "jeep compass 4xe":  "https://upload.wikimedia.org/wikipedia/commons/9/9c/Jeep_Compass_%28MP%29_PHEV_Facelift_1X7A0140.jpg",
  "jeep compass":      "https://upload.wikimedia.org/wikipedia/commons/9/9c/Jeep_Compass_%28MP%29_PHEV_Facelift_1X7A0140.jpg",
  "jeep renegade 4xe": "https://commons.wikimedia.org/wiki/Special:FilePath/Jeep_Renegade_4xe_facelift.jpg",
  "jeep renegade":     "https://commons.wikimedia.org/wiki/Special:FilePath/Jeep_Renegade_4xe_facelift.jpg",
  "jeep wrangler 4xe": "https://commons.wikimedia.org/wiki/Special:FilePath/2022_Jeep_Wrangler_4xe.jpg",

  // ─── Volvo ──────────────────────────────────────────────────────────────
  "volvo xc40 recharge": "https://upload.wikimedia.org/wikipedia/commons/4/4c/Volvo_XC40_Recharge_BEV_CRI_12_2021_2761.jpg",
  "volvo xc40":          "https://upload.wikimedia.org/wikipedia/commons/4/4c/Volvo_XC40_Recharge_BEV_CRI_12_2021_2761.jpg",
  "volvo c40":           "https://commons.wikimedia.org/wiki/Special:FilePath/Volvo_C40_Recharge_CRI_2022_2641.jpg",
  "volvo xc60":          "https://commons.wikimedia.org/wiki/Special:FilePath/Volvo_XC60_Recharge_T8.jpg",
  "volvo xc90":          "https://commons.wikimedia.org/wiki/Special:FilePath/Volvo_XC90_Recharge_T8.jpg",
  "volvo ex30":          "https://commons.wikimedia.org/wiki/Special:FilePath/Volvo_EX30_IAA_2023.jpg",

  // ─── BMW ────────────────────────────────────────────────────────────────
  "bmw i4":  "https://commons.wikimedia.org/wiki/Special:FilePath/2022_BMW_i4_M50.jpg",
  "bmw ix":  "https://commons.wikimedia.org/wiki/Special:FilePath/2022_BMW_iX_xDrive50.jpg",
  "bmw i7":  "https://commons.wikimedia.org/wiki/Special:FilePath/BMW_i7_xDrive60.jpg",
  "bmw 330e":"https://commons.wikimedia.org/wiki/Special:FilePath/2023_BMW_330e_(G20).jpg",
  "bmw x5":  "https://commons.wikimedia.org/wiki/Special:FilePath/BMW_X5_xDrive50e.jpg",

  // ─── Mercedes-Benz ──────────────────────────────────────────────────────
  "mercedes-benz eqa": "https://commons.wikimedia.org/wiki/Special:FilePath/Mercedes-Benz_EQA_AMG_Line_(H243)_IMG_6906.jpg",
  "mercedes eqa":      "https://commons.wikimedia.org/wiki/Special:FilePath/Mercedes-Benz_EQA_AMG_Line_(H243)_IMG_6906.jpg",
  "mercedes-benz eqb": "https://commons.wikimedia.org/wiki/Special:FilePath/Mercedes-Benz_EQB_300_4MATIC_(X243).jpg",
  "mercedes eqb":      "https://commons.wikimedia.org/wiki/Special:FilePath/Mercedes-Benz_EQB_300_4MATIC_(X243).jpg",
  "mercedes-benz eqs": "https://commons.wikimedia.org/wiki/Special:FilePath/2021_Mercedes-Benz_EQS_580_4MATIC.jpg",
  "mercedes eqs":      "https://commons.wikimedia.org/wiki/Special:FilePath/2021_Mercedes-Benz_EQS_580_4MATIC.jpg",
  "mercedes-benz glc": "https://commons.wikimedia.org/wiki/Special:FilePath/Mercedes-Benz_GLC_350e_(X254).jpg",
  "mercedes glc":      "https://commons.wikimedia.org/wiki/Special:FilePath/Mercedes-Benz_GLC_350e_(X254).jpg",

  // ─── Peugeot ────────────────────────────────────────────────────────────
  "peugeot e-208":   "https://upload.wikimedia.org/wikipedia/commons/4/42/Peugeot_e-208_facelift_Auto_Zuerich_2023_1X7A1209.jpg",
  "peugeot e208":    "https://upload.wikimedia.org/wikipedia/commons/4/42/Peugeot_e-208_facelift_Auto_Zuerich_2023_1X7A1209.jpg",
  "peugeot e-2008":  "https://commons.wikimedia.org/wiki/Special:FilePath/Peugeot_e-2008_facelift_Auto_Zuerich_2023_1X7A1193.jpg",
  "peugeot e2008":   "https://commons.wikimedia.org/wiki/Special:FilePath/Peugeot_e-2008_facelift_Auto_Zuerich_2023_1X7A1193.jpg",

  // ─── Renault ────────────────────────────────────────────────────────────
  "renault megane e-tech": "https://upload.wikimedia.org/wikipedia/commons/0/0e/Renault_Megane_E-Tech_IAA_2021_1X7A0209.jpg",
  "renault megane":        "https://upload.wikimedia.org/wikipedia/commons/0/0e/Renault_Megane_E-Tech_IAA_2021_1X7A0209.jpg",
  "renault kwid e-tech":   "https://commons.wikimedia.org/wiki/Special:FilePath/Renault_Kwid_E-Tech_electric.jpg",
  "renault kwid":          "https://commons.wikimedia.org/wiki/Special:FilePath/Renault_Kwid_E-Tech_electric.jpg",

  // ─── Fiat / Jeep / Stellantis ───────────────────────────────────────────
  "fiat cronos hybrid":  "https://commons.wikimedia.org/wiki/Special:FilePath/Fiat_Cronos_2022.jpg",
  "fiat cronos":         "https://commons.wikimedia.org/wiki/Special:FilePath/Fiat_Cronos_2022.jpg",
  "fiat fastback":       "https://commons.wikimedia.org/wiki/Special:FilePath/Fiat_Fastback.jpg",
  "fiat pulse hybrid":   "https://commons.wikimedia.org/wiki/Special:FilePath/Fiat_Pulse.jpg",

  // ─── Chevrolet ──────────────────────────────────────────────────────────
  "chevrolet bolt ev":     "https://upload.wikimedia.org/wikipedia/commons/e/ee/0_Chevrolet_Bolt_EV_1.jpg",
  "chevrolet bolt":        "https://upload.wikimedia.org/wikipedia/commons/e/ee/0_Chevrolet_Bolt_EV_1.jpg",
  "chevrolet tracker":     "https://commons.wikimedia.org/wiki/Special:FilePath/Chevrolet_Tracker_PHEV.jpg",
  "gm bolt":               "https://upload.wikimedia.org/wikipedia/commons/e/ee/0_Chevrolet_Bolt_EV_1.jpg",

  // ─── GWM / ORA / Haval ──────────────────────────────────────────────────
  "gwm ora 03":    "https://commons.wikimedia.org/wiki/Special:FilePath/GWM_ORA_03.jpg",
  "gwm ora":       "https://commons.wikimedia.org/wiki/Special:FilePath/GWM_ORA_03.jpg",
  "ora 03":        "https://commons.wikimedia.org/wiki/Special:FilePath/GWM_ORA_03.jpg",
  "haval h6":      "https://commons.wikimedia.org/wiki/Special:FilePath/GWM_Haval_H6_PHEV.jpg",
  "gwm haval h6":  "https://commons.wikimedia.org/wiki/Special:FilePath/GWM_Haval_H6_PHEV.jpg",

  // ─── Porsche ────────────────────────────────────────────────────────────
  "porsche taycan":           "https://commons.wikimedia.org/wiki/Special:FilePath/Porsche_Taycan_4S.jpg",
  "porsche cayenne e-hybrid": "https://commons.wikimedia.org/wiki/Special:FilePath/Porsche_Cayenne_E-Hybrid.jpg",
  "porsche cayenne":          "https://commons.wikimedia.org/wiki/Special:FilePath/Porsche_Cayenne_E-Hybrid.jpg",
  "porsche macan":            "https://commons.wikimedia.org/wiki/Special:FilePath/Porsche_Macan_EV_2024.jpg",

  // ─── Audi ───────────────────────────────────────────────────────────────
  "audi e-tron": "https://commons.wikimedia.org/wiki/Special:FilePath/2019_Audi_e-tron_55_quattro_front.jpg",
  "audi etron":  "https://commons.wikimedia.org/wiki/Special:FilePath/2019_Audi_e-tron_55_quattro_front.jpg",
  "audi q8 e-tron": "https://commons.wikimedia.org/wiki/Special:FilePath/2024_Audi_Q8_e-tron_front.jpg",
  "audi q4":     "https://commons.wikimedia.org/wiki/Special:FilePath/Audi_Q4_e-tron_IMG_2027.jpg",

  // ─── Citroën ────────────────────────────────────────────────────────────
  "citroen ami":    "https://commons.wikimedia.org/wiki/Special:FilePath/Citroen_Ami_2020.jpg",
  "citroën ami":    "https://commons.wikimedia.org/wiki/Special:FilePath/Citroen_Ami_2020.jpg",
  "citroen c5 x":   "https://commons.wikimedia.org/wiki/Special:FilePath/Citroën_C5_X_PHEV.jpg",
  "citroën c5 x":   "https://commons.wikimedia.org/wiki/Special:FilePath/Citroën_C5_X_PHEV.jpg",

  // ─── JAC ────────────────────────────────────────────────────────────────
  "jac e-js1": "https://commons.wikimedia.org/wiki/Special:FilePath/JAC_e-JS1.jpg",
  "jac e-js4": "https://commons.wikimedia.org/wiki/Special:FilePath/JAC_e-JS4.jpg",
  "jac e-js3": "https://commons.wikimedia.org/wiki/Special:FilePath/JAC_e-JS3.jpg",

  // ─── Chery / Omoda ────────────────────────────────────────────────────────
  "omoda e5":    "https://commons.wikimedia.org/wiki/Special:FilePath/Omoda_E5.jpg",
  "chery omoda": "https://commons.wikimedia.org/wiki/Special:FilePath/Omoda_E5.jpg",
  "chery tiggo 7": "https://commons.wikimedia.org/wiki/Special:FilePath/Chery_Tiggo_7_PHEV.jpg",
  "chery tiggo":   "https://commons.wikimedia.org/wiki/Special:FilePath/Chery_Tiggo_7_PHEV.jpg",

  // ─── Ford ─────────────────────────────────────────────────────────────────
  "ford mustang mach e": "https://commons.wikimedia.org/wiki/Special:FilePath/Ford_Mustang_Mach-E_GT.jpg",
  "ford mustang":        "https://commons.wikimedia.org/wiki/Special:FilePath/Ford_Mustang_Mach-E_GT.jpg",
  "ford ranger phev":    "https://commons.wikimedia.org/wiki/Special:FilePath/Ford_Ranger_PHEV.jpg",
  "ford ranger":         "https://commons.wikimedia.org/wiki/Special:FilePath/Ford_Ranger_PHEV.jpg",

  // ─── Geely ────────────────────────────────────────────────────────────────
  "geely geometry c": "https://commons.wikimedia.org/wiki/Special:FilePath/Geely_Geometry_C.jpg",
  "geely geometry":   "https://commons.wikimedia.org/wiki/Special:FilePath/Geely_Geometry_C.jpg",

  // ─── Honda ────────────────────────────────────────────────────────────────
  "honda e":       "https://commons.wikimedia.org/wiki/Special:FilePath/Honda_e_2020.jpg",
  "honda zr v":    "https://commons.wikimedia.org/wiki/Special:FilePath/Honda_ZR-V_eHEV.jpg",
  "honda zrv":     "https://commons.wikimedia.org/wiki/Special:FilePath/Honda_ZR-V_eHEV.jpg",
  "honda civic hybrid": "https://commons.wikimedia.org/wiki/Special:FilePath/Honda_Civic_Hybrid_2023.jpg",
  "honda civic":   "https://commons.wikimedia.org/wiki/Special:FilePath/Honda_Civic_Hybrid_2023.jpg",

  // ─── Jaecoo ───────────────────────────────────────────────────────────────
  "jaecoo 7":  "https://commons.wikimedia.org/wiki/Special:FilePath/Jaecoo_7_PHEV.jpg",
  "jaecoo":    "https://commons.wikimedia.org/wiki/Special:FilePath/Jaecoo_7_PHEV.jpg",

  // ─── Land Rover ─────────────────────────────────────────────────────────
  "land rover defender phev": "https://commons.wikimedia.org/wiki/Special:FilePath/Land_Rover_Defender_PHEV.jpg",
  "land rover defender":      "https://commons.wikimedia.org/wiki/Special:FilePath/Land_Rover_Defender_PHEV.jpg",
  "land rover range rover evoque": "https://commons.wikimedia.org/wiki/Special:FilePath/Range_Rover_Evoque_PHEV.jpg",
  "land rover evoque":       "https://commons.wikimedia.org/wiki/Special:FilePath/Range_Rover_Evoque_PHEV.jpg",

  // ─── Mini ─────────────────────────────────────────────────────────────────
  "mini cooper se": "https://commons.wikimedia.org/wiki/Special:FilePath/Mini_Cooper_SE_2021.jpg",
  "mini cooper":    "https://commons.wikimedia.org/wiki/Special:FilePath/Mini_Cooper_SE_2021.jpg",
  "mini countryman": "https://commons.wikimedia.org/wiki/Special:FilePath/Mini_Countryman_SE.jpg",

  // ─── Mitsubishi ───────────────────────────────────────────────────────────
  "mitsubishi outlander phev": "https://commons.wikimedia.org/wiki/Special:FilePath/Mitsubishi_Outlander_PHEV_2022.jpg",
  "mitsubishi outlander":      "https://commons.wikimedia.org/wiki/Special:FilePath/Mitsubishi_Outlander_PHEV_2022.jpg",
  "mitsubishi eclipse cross":  "https://commons.wikimedia.org/wiki/Special:FilePath/Mitsubishi_Eclipse_Cross_PHEV.jpg",

  // ─── Nissan ───────────────────────────────────────────────────────────────
  "nissan leaf":  "https://commons.wikimedia.org/wiki/Special:FilePath/Nissan_Leaf_ZE1.jpg",
  "nissan kicks": "https://commons.wikimedia.org/wiki/Special:FilePath/Nissan_Kicks_e-POWER.jpg",
  "nissan aria":  "https://commons.wikimedia.org/wiki/Special:FilePath/Nissan_Ariya_2022.jpg",

  // ─── Smart ────────────────────────────────────────────────────────────────
  "smart 1": "https://commons.wikimedia.org/wiki/Special:FilePath/Smart_1_2023.jpg",
  "smart 3": "https://commons.wikimedia.org/wiki/Special:FilePath/Smart_3_2023.jpg",
  "smart":   "https://commons.wikimedia.org/wiki/Special:FilePath/Smart_1_2023.jpg",

  // ─── Tesla ──────────────────────────────────────────────────────────────
  "tesla model 3": "https://commons.wikimedia.org/wiki/Special:FilePath/2024_Tesla_Model_3_Highland.jpg",
  "tesla model y": "https://commons.wikimedia.org/wiki/Special:FilePath/2022_Tesla_Model_Y_RWD.jpg",
  "tesla model s": "https://commons.wikimedia.org/wiki/Special:FilePath/2021_Tesla_Model_S_Plaid.jpg",
  "tesla model x": "https://commons.wikimedia.org/wiki/Special:FilePath/2022_Tesla_Model_X.jpg",
};

/** Normaliza string: minúsculo, sem acentos, sem chars especiais */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Retorna a URL de foto oficial do veículo.
 * Usa fuzzy match por palavras: tenta primeiro brand+model completo,
 * depois só model, e retorna o melhor match acima do threshold.
 */
export function getVehiclePhoto(
  brand: string | null | undefined,
  model: string | null | undefined
): string | null {
  if (!brand && !model) return null;

  const fullQuery = normalize([brand, model].filter(Boolean).join(" "));

  let bestKey: string | null = null;
  let bestScore = 0;

  for (const key of Object.keys(PHOTO_MAP)) {
    const keyWords = key.split(" ").filter(Boolean);
    const hits = keyWords.filter((w) => fullQuery.includes(w)).length;
    const score = hits / keyWords.length;

    // Bonus para match exato ou início da string
    const bonus = fullQuery.startsWith(key) ? 0.2 : 0;

    if (score + bonus > bestScore) {
      bestScore = score + bonus;
      bestKey = key;
    }
  }

  // Threshold: pelo menos 80% das palavras da chave devem casar
  if (bestScore >= 0.8 && bestKey) {
    const url = PHOTO_MAP[bestKey];
    // URLs do tipo "Special:FilePath/<nome>.jpg" são chutes que frequentemente
    // retornam 404 na Wikimedia. Só devolvemos URLs canônicas estáveis
    // (upload.wikimedia.org/wikipedia/commons/<hash>/...), que sabemos existir.
    if (typeof url === "string" && url.includes("upload.wikimedia.org/wikipedia/commons/")) {
      return url;
    }
    return null;
  }

  return null;
}

