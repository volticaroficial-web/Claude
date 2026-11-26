/**
 * Botão "Bluetooth (iOS/App)" — disponível no app nativo (iOS e Android)
 * usando @capacitor-community/bluetooth-le. Necessário no iOS porque Web
 * Bluetooth não existe no iOS (Safari/WKWebView).
 *
 * Fluxo:
 *  1. Se não estamos em nativo, renderiza null.
 *  2. Ao clicar: inicializa BLE, escaneia por 6s filtrando serviços ELM327.
 *  3. Usuário escolhe → connectObd({ mode: "native-ble", ... }).
 *
 * Erros propagam com a mensagem real — sem fallback silencioso (regra OBD
 * profissional).
 */
import { useState } from "react";
import { Bluetooth, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { connectObd } from "@/lib/obd/live-session";
import { scanNativeBleDevices } from "@/lib/obd/elm327";
import { isNative, isIOS } from "@/lib/native/platform";
import { saveLastObdDevice } from "@/lib/obd/auto-reconnect";

type BleDevice = { deviceId: string; name: string };

export function isNativeBleSupported(): boolean {
  // iOS: sempre (não tem alternativa Web Bluetooth).
  // Android: também expomos, para dongles BLE-only (Vgate iCar Pro BLE etc).
  return isNative();
}

export function ObdNativeBleButton({
  vehicleId,
  disabled,
}: {
  vehicleId: number;
  disabled?: boolean;
}) {
  const [scanning, setScanning] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [open, setOpen] = useState(false);
  const [devices, setDevices] = useState<BleDevice[]>([]);
  const [progress, setProgress] = useState(0);

  if (!isNativeBleSupported()) return null;

  async function handleScan() {
    setScanning(true);
    setOpen(true);
    setDevices([]);
    setProgress(0);
    try {
      const list = await scanNativeBleDevices((n) => setProgress(n), 6000);
      setDevices(list);
      if (list.length === 0) {
        toast.error(
          "Nenhum dongle ELM327 BLE encontrado. Verifique se o dongle está ligado, próximo, e não está pareado em outro app.",
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao escanear Bluetooth.");
      setOpen(false);
    } finally {
      setScanning(false);
    }
  }

  async function handlePick(dev: BleDevice) {
    setConnecting(true);
    try {
      toast.info(`Conectando ao ${dev.name}…`);
      const result = await connectObd({
        mode: "native-ble",
        vehicleId,
        deviceId: dev.deviceId,
        deviceName: dev.name,
      });
      saveLastObdDevice({ mode: "native-ble", deviceId: dev.deviceId, deviceName: dev.name });
      toast.success(`Conectado: ${result.connection.deviceName}`);
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao conectar.");
    } finally {
      setConnecting(false);
    }
  }

  const buttonLabel = isIOS() ? "Bluetooth (iOS)" : "Bluetooth BLE (App)";

  return (
    <>
      <Button
        size="sm"
        onClick={handleScan}
        disabled={disabled || scanning || connecting}
        className="bg-blue-600 hover:bg-blue-700 text-white"
      >
        {scanning ? (
          <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
        ) : (
          <Bluetooth className="w-3.5 h-3.5 mr-1" />
        )}
        {buttonLabel}
      </Button>

      <Dialog open={open} onOpenChange={(o) => !connecting && !scanning && setOpen(o)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Dongles BLE por perto</DialogTitle>
            <DialogDescription>
              {scanning
                ? `Escaneando… ${progress} encontrado${progress === 1 ? "" : "s"}`
                : "Toque em um dispositivo para conectar."}
            </DialogDescription>
          </DialogHeader>
          {scanning ? (
            <div className="flex items-center gap-2 text-sm text-slate-500 py-4">
              <Loader2 className="w-4 h-4 animate-spin" /> Aguarde…
            </div>
          ) : devices.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Nenhum dispositivo encontrado. Confirme que o ELM327 está ligado, próximo do celular,
              e não está aberto em outro app (Torque, Car Scanner, etc).
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {devices.map((d) => (
                <li key={d.deviceId}>
                  <button
                    onClick={() => handlePick(d)}
                    disabled={connecting}
                    className="w-full flex items-center justify-between gap-3 py-3 text-left disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{d.name}</p>
                      <p className="text-xs text-slate-500 font-mono truncate">{d.deviceId}</p>
                    </div>
                    {connecting ? (
                      <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                    ) : (
                      <Bluetooth className="w-4 h-4 text-blue-600" />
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