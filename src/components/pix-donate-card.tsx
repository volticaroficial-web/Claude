import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Copy, Check, Heart, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { buildPixPayload } from "@/lib/pix";

const PIX_KEY = "60609316000107"; // CNPJ
const BENEFICIARY = "Daiane Gauna de Carvalho Castro";
const CITY = "BRASIL";

const SUGGESTED = [5, 15, 50];

export function PixDonateCard({ compact = false }: { compact?: boolean }) {
  const [amount, setAmount] = useState<number | "">("");
  const [custom, setCustom] = useState("");
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState<string>("");

  const payload = useMemo(
    () =>
      buildPixPayload({
        key: PIX_KEY,
        name: BENEFICIARY,
        city: CITY,
        amount: typeof amount === "number" ? amount : undefined,
        description: "Apoio VoltiCar",
      }),
    [amount]
  );

  useEffect(() => {
    QRCode.toDataURL(payload, { width: 260, margin: 1, color: { dark: "#0f172a", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [payload]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      toast.success("Chave PIX copiada!");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Não foi possível copiar");
    }
  }

  return (
    <div className={`rounded-2xl border bg-card text-card-foreground ${compact ? "p-4" : "p-6"} shadow-sm`}>
      <div className="flex items-center gap-2 mb-1">
        <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
        <h3 className="font-bold text-base">Apoie a VoltiCar</h3>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Manter o app no ar tem custo real (servidores, APIs, mapa, OBD). Qualquer valor ajuda.
      </p>

      <div className="grid grid-cols-4 gap-2 mb-3">
        {SUGGESTED.map((v) => (
          <button
            key={v}
            onClick={() => { setAmount(v); setCustom(""); }}
            className={`py-2 rounded-lg border text-sm font-semibold transition-colors ${
              amount === v ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"
            }`}
          >
            R$ {v}
          </button>
        ))}
        <input
          type="number"
          min={1}
          inputMode="decimal"
          placeholder="Outro"
          value={custom}
          onChange={(e) => {
            setCustom(e.target.value);
            const n = parseFloat(e.target.value);
            setAmount(Number.isFinite(n) && n > 0 ? n : "");
          }}
          className="py-2 px-2 rounded-lg border text-sm text-center bg-background"
        />
      </div>

      <button
        onClick={() => { setAmount(""); setCustom(""); }}
        className="text-xs text-muted-foreground hover:text-foreground mb-4"
      >
        {amount === "" ? "Valor livre (você decide no app do banco)" : "Limpar valor"}
      </button>

      <div className="flex flex-col sm:flex-row gap-4 items-center">
        {qr && (
          <div className="shrink-0 p-2 bg-white rounded-xl border">
            <img src={qr} alt="QR Code PIX" className="w-[180px] h-[180px]" />
          </div>
        )}
        <div className="flex-1 w-full space-y-2">
          <div className="text-xs text-muted-foreground">Chave PIX (CNPJ)</div>
          <div className="font-mono text-sm bg-muted px-3 py-2 rounded-lg break-all">60.609.316/0001-07</div>
          <div className="text-xs text-muted-foreground">Beneficiário</div>
          <div className="text-sm font-medium">{BENEFICIARY}</div>
          <Button onClick={copy} className="w-full gap-2 mt-2">
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copiado!" : "Copiar PIX Copia e Cola"}
          </Button>
          <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
            <QrCode className="w-3 h-3" /> Abra o app do banco → PIX → Ler QR Code
          </p>
        </div>
      </div>
    </div>
  );
}

export function PixDonateButton({ className = "" }: { className?: string }) {
  return (
    <a
      href="/apoiar"
      className={`inline-flex items-center gap-1.5 text-sm font-medium text-rose-600 hover:text-rose-700 transition-colors ${className}`}
    >
      <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
      Apoiar o projeto
    </a>
  );
}
