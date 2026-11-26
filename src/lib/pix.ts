// PIX BR Code (EMV) generator — estático "Copia e Cola"
// Spec: BACEN — Manual do BR Code

function tlv(id: string, value: string): string {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}

function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function sanitize(s: string, max: number): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .toUpperCase()
    .slice(0, max);
}

export interface PixOptions {
  key: string;             // chave PIX (CNPJ só dígitos, e-mail, etc.)
  name: string;            // nome do beneficiário (até 25)
  city: string;            // cidade (até 15)
  amount?: number;         // valor opcional
  txid?: string;           // identificador (até 25, default ***)
  description?: string;    // descrição opcional
}

export function buildPixPayload(opts: PixOptions): string {
  const name = sanitize(opts.name, 25);
  const city = sanitize(opts.city, 15);
  const txid = (opts.txid ?? "***").replace(/[^a-zA-Z0-9]/g, "").slice(0, 25) || "***";

  const merchantAccount = tlv("00", "br.gov.bcb.pix") + tlv("01", opts.key) +
    (opts.description ? tlv("02", opts.description.slice(0, 40)) : "");

  let payload =
    tlv("00", "01") +
    tlv("26", merchantAccount) +
    tlv("52", "0000") +
    tlv("53", "986") +
    (opts.amount && opts.amount > 0 ? tlv("54", opts.amount.toFixed(2)) : "") +
    tlv("58", "BR") +
    tlv("59", name) +
    tlv("60", city) +
    tlv("62", tlv("05", txid));

  payload += "6304";
  return payload + crc16(payload);
}
