export type VehicleExtraData = {
  manualUrl?: string;
  consumption?: string;
  consumptionLabel?: string;
};

const vehicleData: Record<string, VehicleExtraData> = {
  "byd dolphin": {
    manualUrl: "https://www.byd.com/br/ownerclub.html",
    consumption: "15,1 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "byd seal": {
    manualUrl: "https://www.byd.com/br/ownerclub.html",
    consumption: "16,2 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "byd song plus": {
    manualUrl: "https://www.byd.com/br/ownerclub.html",
    consumption: "17,1 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "byd king": {
    manualUrl: "https://www.byd.com/br/ownerclub.html",
    consumption: "18,0 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "byd shark": {
    manualUrl: "https://www.byd.com/br/ownerclub.html",
    consumption: "6,2 L/100 km",
    consumptionLabel: "Consumo combinado (PHEV)",
  },
  "byd yuan plus": {
    manualUrl: "https://www.byd.com/br/ownerclub.html",
    consumption: "14,8 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "corolla cross hybrid": {
    manualUrl: "https://www.toyota.com.br/proprietarios",
    consumption: "5,8 L/100 km",
    consumptionLabel: "Consumo combinado",
  },
  "rav4 hybrid": {
    manualUrl: "https://www.toyota.com.br/proprietarios",
    consumption: "6,0 L/100 km",
    consumptionLabel: "Consumo combinado",
  },
  "ioniq 5": {
    manualUrl: "https://www.hyundai.com.br/proprietarios",
    consumption: "18,9 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "ioniq 6": {
    manualUrl: "https://www.hyundai.com.br/proprietarios",
    consumption: "15,7 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "ev6": {
    manualUrl: "https://www.kia.com/br/servicos.html",
    consumption: "18,4 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "ev9": {
    manualUrl: "https://www.kia.com/br/servicos.html",
    consumption: "21,0 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "xc40 recharge": {
    manualUrl: "https://www.volvocars.com/br/support",
    consumption: "21,0 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "c40 recharge": {
    manualUrl: "https://www.volvocars.com/br/support",
    consumption: "19,5 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "id.4": {
    manualUrl: "https://www.vw.com.br/pt/proprietarios.html",
    consumption: "17,5 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "id.3": {
    manualUrl: "https://www.vw.com.br/pt/proprietarios.html",
    consumption: "14,5 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "bolt ev": {
    manualUrl: "https://www.chevrolet.com.br/proprietarios",
    consumption: "17,4 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "bolt euv": {
    manualUrl: "https://www.chevrolet.com.br/proprietarios",
    consumption: "18,2 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "ix": {
    manualUrl: "https://www.bmw.com.br/pt/topics/offers-and-services/bmw-service.html",
    consumption: "18,5 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "i4": {
    manualUrl: "https://www.bmw.com.br/pt/topics/offers-and-services/bmw-service.html",
    consumption: "17,0 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "i7": {
    manualUrl: "https://www.bmw.com.br/pt/topics/offers-and-services/bmw-service.html",
    consumption: "19,5 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "renegade 4xe": {
    manualUrl: "https://www.jeep.com.br/servicos",
    consumption: "6,2 L/100 km",
    consumptionLabel: "Consumo combinado (PHEV)",
  },
  "compass 4xe": {
    manualUrl: "https://www.jeep.com.br/servicos",
    consumption: "5,8 L/100 km",
    consumptionLabel: "Consumo combinado (PHEV)",
  },
  "500e": {
    manualUrl: "https://www.fiat.com.br/proprietarios",
    consumption: "14,5 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "e208": {
    manualUrl: "https://www.peugeot.com.br/proprietarios.html",
    consumption: "15,5 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
  "e-2008": {
    manualUrl: "https://www.peugeot.com.br/proprietarios.html",
    consumption: "17,0 kWh/100 km",
    consumptionLabel: "Consumo elétrico",
  },
};

export function getVehicleExtraData(brandName: string, modelName: string): VehicleExtraData {
  const key = `${brandName.toLowerCase()} ${modelName.toLowerCase()}`;
  const modelKey = modelName.toLowerCase();

  for (const [k, data] of Object.entries(vehicleData)) {
    if (key.includes(k) || k.includes(modelKey) || modelKey.includes(k)) {
      return data;
    }
  }
  return {};
}

export function computeElectricConsumption(batteryKwh: number | null, rangeKm: number | null): string | null {
  if (!batteryKwh || !rangeKm || rangeKm === 0) return null;
  return `${((batteryKwh / rangeKm) * 100).toFixed(1)} kWh/100 km`;
}
