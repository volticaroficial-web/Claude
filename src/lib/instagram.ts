/** Normaliza "@perfil", "perfil" ou link do Instagram para { handle, url }. */
export function instagramLink(raw: string | null | undefined): { handle: string; url: string } | null {
  if (!raw) return null;
  let v = raw.trim();
  const m = v.match(/instagram\.com\/([^/?#\s]+)/i);
  if (m?.[1]) v = m[1];
  v = v.replace(/^@+/, "").replace(/\/+$/, "");
  if (!/^[A-Za-z0-9._]{1,30}$/.test(v)) return null;
  return { handle: v, url: `https://www.instagram.com/${v}/` };
}
