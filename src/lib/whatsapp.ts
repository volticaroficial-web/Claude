// Utilitário para gerar links de WhatsApp consistentes em toda a plataforma.
// - Remove tudo que não é dígito (corrige links com máscaras tipo "(11) 9...")
// - Adiciona código do país (55 por padrão) se necessário
// - Anexa mensagem padrão indicando que o contato veio pela VoltiCar
// - Usa wa.me — no mobile (Android/iOS) o sistema intercepta e abre o
//   app nativo do WhatsApp; no desktop abre o WhatsApp Web. Isso resolve
//   o problema de o link sempre cair no navegador no app nativo.

export function normalizeWhatsapp(
  phone: string | null | undefined,
  defaultCountry = "55",
): string | null {
  if (!phone) return null;
  let digits = String(phone).replace(/\D/g, "");
  if (!digits) return null;
  // Se já tem 12+ dígitos (com DDI) mantém; senão prefixa o país.
  if (digits.length <= 11) digits = defaultCountry + digits;
  return digits;
}

export function waLink(
  phone: string | null | undefined,
  message: string,
  defaultCountry = "55",
): string | null {
  const digits = normalizeWhatsapp(phone, defaultCountry);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function waShareLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export const waMessages = {
  classificado: (
    marca?: string | null,
    modelo?: string | null,
    ano?: number | string | null,
  ) =>
    `Olá! Vi o anúncio do ${marca ?? ""} ${modelo ?? ""}${ano ? ` (${ano})` : ""} na VoltiCar e tenho interesse. Ainda está disponível?`
      .replace(/\s+/g, " ")
      .trim(),
  oficina: (nome?: string | null) =>
    `Olá! Vim pela VoltiCar e gostaria de mais informações sobre a oficina ${nome ?? ""}.`.trim(),
  posto: (nome?: string | null) =>
    `Olá! Vim pela VoltiCar e gostaria de mais informações sobre o posto de recarga ${nome ?? ""}.`.trim(),
};
