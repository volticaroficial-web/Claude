/**
 * Botão "Bluetooth (App)" — disponível APENAS dentro do app nativo Android.
 * Usa o plugin Capacitor `@e-is/capacitor-bluetooth-serial` para conectar a
 * dongles ELM327 v1.5 "placa dupla" (PIC18F25K80), Bluetooth Clássico (SPP),
 * que o Web Bluetooth não alcança.
 *
 * Fluxo:
 *  1. Verifica plataforma → renderiza null no site/iOS.
 *  2. Ao clicar: escaneia pareados → exibe lista → usuário escolhe.
 *  3. Conecta via `connectObd({ mode: "native-spp", ... })`.
 *
 * Erros são exibidos com mensagem real (sem mascarar com fallback).
 */
import { useState } from "react";
import { Bluetooth, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { connectObd } from "@/lib/obd/live-session";
import { scanNativeBluetoothDevices } from "@/lib/obd/elm327";
import { isAndroid, isNative } from "@/lib/native/platform";
import { saveLastObdDevice } from "@/lib/obd/auto-reconnect";

type Device = { name: string; address: string };

export function isNativeSppSupported(): boolean {
  return isNative() && isAndroid();
}

export function ObdNativeSppButton({
  vehicleId,
  disabled,
  variant = "default",
}: {
  vehicleId: number;
  disabled?: boolean;
  variant?: "default" | "outline";
}) {
  const [scanning, setScanning] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [open, setOpen] = useState(false);
  const [devices, setDevices] = useState<Device[]>([]);

  if (!isNativeSppSupported()) return null;

  async function handleScan() {
    setScanning(true);
    setOpen(true);
    try {
      const list = await scanNativeBluetoothDevices();
      setDevices(list);
      if (list.length === 0) {
        toast.error(
          "Nenhum dispositivo Bluetooth pareado. Pareie o ELM327 nas configurações do Android primeiro (PIN 1234 ou 0000).",
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao escanear Bluetooth.");
      setOpen(false);
    } finally {
      setScanning(false);
    }
  }

  async function handlePick(dev: Device) {
    setConnecting(true);
    try {
      toast.info(`Conectando ao ${dev.name}…`);
      const result = await connectObd({
        mode: "native-spp",
        vehicleId,
        address: dev.address,
        deviceName: dev.name,
      });
      saveLastObdDevice({ mode: "native-spp", address: dev.address, deviceName: dev.name });
      toast.success(`Conectado: ${result.connection.deviceName}`);
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao conectar.");
    } finally {
      setConnecting(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant={variant}
        onClick={handleScan}
        disabled={disabled || scanning || connecting}
        className={variant === "default" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}
      >
        {scanning ? (
          <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
        ) : (
          <Bluetooth className="w-3.5 h-3.5 mr-1" />
        )}
        Bluetooth (App)
      </Button>

      <Dialog open={open} onOpenChange={(o) => !connecting && setOpen(o)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Escolher dongle ELM327</DialogTitle>
            <DialogDescription>
              Dispositivos pareados no Android. Toque para conectar.
            </DialogDescription>
          </DialogHeader>
          {scanning ? (
            <div className="flex items-center gap-2 text-sm text-slate-500 py-4">
              <Loader2 className="w-4 h-4 animate-spin" /> Escaneando…
            </div>
          ) : devices.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Nenhum dispositivo pareado encontrado. Vá em Configurações &gt; Bluetooth no Android,
              pareie o ELM327 (PIN 1234 ou 0000) e tente de novo.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {devices.map((d) => (
                <li key={d.address}>
                  <button
                    onClick={() => handlePick(d)}
                    disabled={connecting}
                    className="w-full flex items-center justify-between gap-3 py-3 text-left disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{d.name}</p>
                      <p className="text-xs text-slate-500 font-mono">{d.address}</p>
                    </div>
                    {connecting ? (
                      <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                    ) : (
                      <Bluetooth className="w-4 h-4 text-emerald-600" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
