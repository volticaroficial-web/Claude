/**
 * Detecta se estamos rodando dentro do app nativo (Capacitor) ou no navegador.
 * Usado para esconder/mostrar features conforme a plataforma.
 *
 * No web build, Capacitor.isNativePlatform() retorna false sem erros.
 */
import { Capacitor } from "@capacitor/core";

export const isNative = (): boolean => Capacitor.isNativePlatform();
export const isIOS = (): boolean => Capacitor.getPlatform() === "ios";
export const isAndroid = (): boolean => Capacitor.getPlatform() === "android";
export const platform = (): "ios" | "android" | "web" =>
  Capacitor.getPlatform() as "ios" | "android" | "web";
