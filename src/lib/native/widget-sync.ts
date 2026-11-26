// Sincronização do widget Android com o app.
// Escreve via @capacitor/preferences nas mesmas chaves que o
// AppWidgetProvider nativo (br.com.volticar.hub.widget.VolticarWidget) lê
// do arquivo SharedPreferences "CapacitorStorage".
//
// Em iOS / web é no-op (não há widget nativo configurado).
import { Preferences } from "@capacitor/preferences";
import { Capacitor } from "@capacitor/core";

export type WidgetPayload = {
  /** Rótulo curto: ex. "Bateria 12V" ou "SoC" */
  label: string;
  /** Valor formatado: ex. "12.6V" ou "78%" */
  value: string;
  /** Veículo: ex. "HB20 ABC1D23" */
  vehicle: string;
};

function nowStamp(): string {
  const d = new Date();
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

/** Atualiza o widget com o último valor lido. Best-effort: erros não bloqueiam. */
export async function syncWidgetValue(p: WidgetPayload): Promise<void> {
  if (Capacitor.getPlatform() !== "android") return;
  try {
    await Promise.all([
      Preferences.set({ key: "widget_value",   value: p.value }),
      Preferences.set({ key: "widget_label",   value: p.label }),
      Preferences.set({ key: "widget_vehicle", value: p.vehicle }),
      Preferences.set({ key: "widget_updated", value: nowStamp() }),
    ]);
  } catch {
    /* Best-effort — widget só atualiza quando o sistema pede. */
  }
}

/** Limpa o widget (ao deslogar / remover veículo). */
export async function clearWidgetValue(): Promise<void> {
  if (Capacitor.getPlatform() !== "android") return;
  try {
    await Promise.all([
      Preferences.set({ key: "widget_value",   value: "—" }),
      Preferences.set({ key: "widget_label",   value: "VoltiCar" }),
      Preferences.set({ key: "widget_vehicle", value: "Conecte o ELM327" }),
      Preferences.set({ key: "widget_updated", value: "" }),
    ]);
  } catch {
    /* no-op */
  }
}
