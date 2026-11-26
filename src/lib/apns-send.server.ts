/**
 * Envio direto para a APNs (Apple Push Notification service) usando token
 * provider JWT (chave .p8 ES256). Usado quando o aparelho iOS registrou um
 * token APNs cru (provider = "apns"), sem a ponte Firebase.
 *
 * Secrets necessários:
 *   APNS_KEY_P8   — conteúdo da chave .p8 (PEM completo)
 *   APNS_KEY_ID   — Key ID da chave
 *   APNS_TEAM_ID  — Apple Team ID
 *   APNS_TOPIC    — bundle id do app (ex.: br.com.volticar.hub)
 *   APNS_ENV      — "production" (padrão) ou "sandbox"
 */

export type ApnsSendResult = {
  ok: boolean;
  status?: number;
  error?: string;
  reason?: string;
  apnsId?: string;
  environment: "production" | "sandbox";
  topic: string;
};

let cachedJwt: { token: string; issuedAt: number } | null = null;

function b64url(input: ArrayBuffer | Uint8Array | string): string {
  const bytes = typeof input === "string" ? Buffer.from(input) : Buffer.from(new Uint8Array(input));
  return bytes
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function pemToPkcs8(pem: string): ArrayBuffer {
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");
  const bytes = Buffer.from(base64, "base64");
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

export function apnsConfigured(): boolean {
  return Boolean(
    process.env.APNS_KEY_P8 &&
      process.env.APNS_KEY_ID &&
      process.env.APNS_TEAM_ID &&
      process.env.APNS_TOPIC,
  );
}

async function getProviderJwt(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  // Apple recomenda reaproveitar o token por até 1h (mín. 20min entre gerações).
  if (cachedJwt && now - cachedJwt.issuedAt < 2400) return cachedJwt.token;

  const keyId = process.env.APNS_KEY_ID;
  const teamId = process.env.APNS_TEAM_ID;
  const p8Value = process.env.APNS_KEY_P8;
  if (!keyId || !teamId || !p8Value) {
    throw new Error("APNs provider key incompleta");
  }
  const p8 = p8Value.replace(/\\n/g, "\n");

  const header = b64url(JSON.stringify({ alg: "ES256", kid: keyId }));
  const claims = b64url(JSON.stringify({ iss: teamId, iat: now }));
  const unsigned = `${header}.${claims}`;

  // Web Crypto é suportado nativamente no runtime publicado. Para ECDSA P-256,
  // subtle.sign devolve a assinatura JOSE raw r||s (64 bytes), exatamente o
  // formato exigido pelo JWT provider da APNs.
  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToPkcs8(p8),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(unsigned),
  );
  const jwt = `${unsigned}.${b64url(signature)}`;
  cachedJwt = { token: jwt, issuedAt: now };
  return jwt;
}

export async function sendApnsToToken(
  deviceToken: string,
  input: {
    title: string;
    body: string;
    link?: string | null;
    badge?: number;
    data?: Record<string, string>;
  },
): Promise<ApnsSendResult> {
  const preferred: "production" | "sandbox" =
    (process.env.APNS_ENV ?? "production") === "sandbox" ? "sandbox" : "production";
  const topic = process.env.APNS_TOPIC ?? "";
  if (!apnsConfigured()) {
    return {
      ok: false,
      error: "APNS não configurado (APNS_KEY_P8/KEY_ID/TEAM_ID/TOPIC)",
      reason: "MissingConfiguration",
      environment: preferred,
      topic,
    };
  }
  // Tenta o ambiente preferido e, se a Apple indicar ambiente errado para o
  // token/chave, repete automaticamente no outro ambiente.
  const order: Array<"production" | "sandbox"> =
    preferred === "sandbox" ? ["sandbox", "production"] : ["production", "sandbox"];
  let last: ApnsSendResult | null = null;
  for (const environment of order) {
    const host =
      environment === "sandbox"
        ? "https://api.sandbox.push.apple.com"
        : "https://api.push.apple.com";
    last = await sendOnce(host, environment, topic, deviceToken, input);
    if (last.ok) return last;
    if (
      last.reason !== "BadEnvironmentKeyInToken" &&
      last.reason !== "BadDeviceToken" &&
      last.reason !== "DeviceTokenNotForTopic"
    ) {
      return last;
    }
  }
  return last as ApnsSendResult;
}

async function sendOnce(
  host: string,
  environment: "production" | "sandbox",
  topic: string,
  deviceToken: string,
  input: {
    title: string;
    body: string;
    link?: string | null;
    badge?: number;
    data?: Record<string, string>;
  },
): Promise<ApnsSendResult> {
  try {
    const jwt = await getProviderJwt();
    const payload = {
      aps: {
        alert: { title: input.title, body: input.body },
        sound: "default",
        badge: input.badge ?? 1,
        "mutable-content": 1,
      },
      link: input.link ?? "",
      ...(input.data ?? {}),
    };
    const res = await fetch(`${host}/3/device/${deviceToken}`, {
      method: "POST",
      headers: {
        authorization: `bearer ${jwt}`,
        "apns-topic": topic,
        "apns-push-type": "alert",
        "apns-priority": "10",
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const apnsId = res.headers.get("apns-id") ?? undefined;
    if (res.ok) {
      return {
        ok: true,
        status: res.status,
        ...(apnsId ? { apnsId } : {}),
        environment,
        topic,
      };
    }
    const text = await res.text();
    let reason = "UnknownApnsError";
    try {
      const parsed = JSON.parse(text) as { reason?: unknown };
      if (typeof parsed.reason === "string") reason = parsed.reason;
    } catch {
      // Mantém o corpo original abaixo quando a Apple não devolver JSON.
    }
    const error = [
      `APNs ${environment}`,
      `topic=${topic}`,
      `reason=${reason}`,
      apnsId ? `apns-id=${apnsId}` : null,
      text.slice(0, 240),
    ]
      .filter(Boolean)
      .join(" | ");
    return {
      ok: false,
      status: res.status,
      error: error.slice(0, 400),
      reason,
      ...(apnsId ? { apnsId } : {}),
      environment,
      topic,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      ok: false,
      error: `APNs ${environment} | topic=${topic} | ${msg}`.slice(0, 400),
      reason: "ClientException",
      environment,
      topic,
    };
  }
}
