import { useEffect, useRef, useState } from "react";
import { Activity, Bluetooth, BluetoothOff, Cable, CircleDot, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  connectObd,
  disconnectObd,
  getObdConnection,
  isWebBluetoothSupported,
  isWebSerialSupported,
  subscribeObdStatus,
  type Elm327Connection,
} from "@/lib/obd/live-session";
import { ObdNativeSppButton, isNativeSppSupported } from "@/components/obd-native-spp-button";
import { ObdNativeBleButton, isNativeBleSupported } from "@/components/obd-native-ble-button";
import { getLastObdDevice, clearLastObdDevice, saveLastObdDevice } from "@/lib/obd/auto-reconnect";
import { isNative, isIOS } from "@/lib/native/platform";

export function ObdConnectCard({ vehicleId }: { vehicleId: number }) {
  const [bleSupported] = useState(() => isWebBluetoothSupported());
  const [serialSupported] = useState(() => isWebSerialSupported());
  const [connection, setConnection] = useState<Elm327Connection | null>(() => getObdConnection());
  const [connecting, setConnecting] = useState<"ble" | "serial" | null>(null);
  const [autoReconnecting, setAutoReconnecting] = useState(false);
  const autoTriedRef = useRef(false);

  useEffect(() => {
    const unsubscribe = subscribeObdStatus((_state, activeConnection) => setConnection(activeConnection));
    return () => { unsubscribe(); };
  }, []);

  // Reconexão automática silenciosa: só em nativo, só se há dispositivo
  // salvo, só na primeira montagem. Se falhar (dongle longe/desligado),
  // não mostra erro — apenas deixa o usuário conectar manualmente.
  useEffect(() => {
    if (autoTriedRef.current) return;
    if (connection) return;
    if (!isNative()) return;
    const last = getLastObdDevice();
    if (!last) return;
    autoTriedRef.current = true;
    setAutoReconnecting(true);
    (async () => {
      try {
        if (last.mode === "native-ble") {
          await connectObd({ mode: "native-ble", vehicleId, deviceId: last.deviceId, deviceName: last.deviceName });
          saveLastObdDevice({ mode: "native-ble", deviceId: last.deviceId, deviceName: last.deviceName });
          toast.success(`Reconectado: ${last.deviceName ?? "ELM327"}`);
        } else if (last.mode === "native-spp") {
          await connectObd({ mode: "native-spp", vehicleId, address: last.address, deviceName: last.deviceName });
          saveLastObdDevice({ mode: "native-spp", address: last.address, deviceName: last.deviceName });
          toast.success(`Reconectado: ${last.deviceName ?? "ELM327"}`);
        }
      } catch {
        /* silencioso — usuário conecta manualmente */
      } finally {
        setAutoReconnecting(false);
      }
    })();
  }, [connection, vehicleId]);

  async function handleConnect(mode: "ble" | "serial") {
    if (mode === "ble" && !bleSupported) {
      toast.error("Bluetooth Web não disponível. Use Chrome no Android ou Desktop.");
      return;
    }
    if (mode === "serial" && !serialSupported) {
      toast.error("Web Serial não disponível. Use Chrome/Edge no Desktop ou Android com USB-OTG.");
      return;
    }

    setConnecting(mode);
    try {
      toast.info("Abrindo conexão com o ELM327…");
      const result = await connectObd({ mode, vehicleId });
      setConnection(result.connection);
      toast.success(`Conectado: ${result.connection.deviceName}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao conectar OBD2.");
    } finally {
      setConnecting(null);
    }
  }

  async function handleDisconnect() {
    await disconnectObd();
    setConnection(null);
    clearLastObdDevice();
    toast.success("OBD2 desconectado.");
  }

  if (!bleSupported && !serialSupported && !isNativeSppSupported() && !isNativeBleSupported()) {
    return (
      <div
        className="rounded-2xl p-4 text-sm"
        style={{ background: "rgba(245,158,11,.12)", border: "1px solid rgba(245,158,11,.45)", color: "#f59e0b" }}
      >
        <div className="flex items-center gap-2 font-black mb-1">
          <BluetoothOff className="w-4 h-4" /> Conexão OBD2 indisponível
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>
          Use Chrome/Edge com Bluetooth BLE ou Serial/USB-OTG. Safari/iOS não suporta essa conexão direta.
        </p>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl p-4 space-y-3"
      style={{ background: "color-mix(in oklab, var(--obd-surface) 88%, transparent)", border: "1px solid var(--obd-border)" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.18em] font-black flex items-center gap-2" style={{ color: "var(--obd-fg-muted)" }}>
            <Activity className="w-3.5 h-3.5" /> Diagnóstico OBD2
          </p>
          <p className="text-[11px] mt-1 leading-relaxed" style={{ color: "var(--obd-fg-muted)" }}>
            ELM327 via Bluetooth BLE ou Serial/COM, igual ao painel da Garagem.
          </p>
        </div>
        {connection && (
          <span className="shrink-0 inline-flex items-center gap-1.5 text-[10px] font-black" style={{ color: "#22c55e" }}>
            <CircleDot className="w-3.5 h-3.5 animate-pulse" /> ON
          </span>
        )}
      </div>

      {connection ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 text-[11px] font-semibold" style={{ color: "var(--obd-fg)" }}>
            <span className="block truncate">{connection.deviceName}</span>
            <span style={{ color: "var(--obd-fg-muted)" }}>
              {connection.transport === "ble"
                ? "Bluetooth BLE"
                : connection.transport === "native-spp"
                ? "Bluetooth (App)"
                : connection.transport === "native-ble"
                ? "Bluetooth (iOS/App)"
                : "Serial / COM"}
            </span>
          </div>
          <Button size="sm" variant="outline" onClick={handleDisconnect} className="shrink-0">
            <BluetoothOff className="w-3.5 h-3.5 mr-1" /> Desconectar
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {autoReconnecting && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black px-3 py-1.5 rounded-lg" style={{ background: "rgba(59,130,246,.12)", color: "#60a5fa", border: "1px solid rgba(59,130,246,.4)" }}>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Reconectando ao último ELM327…
            </span>
          )}
          <ObdNativeBleButton vehicleId={vehicleId} disabled={!!connecting || autoReconnecting} />
          <ObdNativeSppButton vehicleId={vehicleId} disabled={!!connecting || autoReconnecting} />
          {bleSupported && (
            <Button size="sm" onClick={() => handleConnect("ble")} disabled={!!connecting} className="bg-blue-600 hover:bg-blue-700 text-white">
              {connecting === "ble" ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Bluetooth className="w-3.5 h-3.5 mr-1" />}
              {connecting === "ble" ? "Conectando…" : "Bluetooth BLE"}
            </Button>
          )}
          {serialSupported && (
            <Button size="sm" variant="outline" onClick={() => handleConnect("serial")} disabled={!!connecting}>
              {connecting === "serial" ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Cable className="w-3.5 h-3.5 mr-1" />}
              Serial / COM
            </Button>
          )}
        </div>
      )}

      {isNative() && (
        <p className="text-[10px] leading-relaxed pt-1" style={{ color: "var(--obd-fg-muted)" }}>
          Enquanto conectado, a tela do celular fica ativa. Leitura em segundo plano com o app totalmente fechado {isIOS() ? "não é permitida pelo iOS" : "é limitada no Android quando o app é encerrado pelo sistema"}.
        </p>
      )}
    </div>
  );
}