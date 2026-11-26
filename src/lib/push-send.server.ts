type PushSubscription = {
  id?: string;
  endpoint: string;
  platform: string | null;
  provider: string | null;
};

type PushAdminClient = { from: (table: string) => unknown };
type PushSelectChain = {
  eq: (column: string, value: string | boolean) => PushSelectChain;
  in: (
    column: string,
    values: string[],
  ) => Promise<{ data?: PushSubscription[] | null; error?: Error | null }>;
};

type PushTable = {
  select: (columns: string) => PushSelectChain;
  update: (values: Record<string, unknown>) => {
    eq: (column: string, value: string) => Promise<unknown>;
  };
  delete: () => {
    eq: (column: string, value: string) => Promise<unknown>;
  };
};


export type PushDeviceResult = {
  id?: string;
  platform: string | null;
  provider: string | null;
  tokenPrefix: string;
  ok: boolean;
  status?: number;
  error?: string;
};

export type PushSendResult = {
  sent: number;
  failed: number;
  devices: number;
  error?: string;
  results?: PushDeviceResult[];
};

type PushLogRow = {
  user_id: string;
  subscription_id: string | null;
  platform: string | null;
  provider: string | null;
  token_prefix: string;
  ok: boolean;
  http_status: number | null;
  error: string | null;
  title: string;
};

async function logPushResults(admin: unknown, rows: PushLogRow[]): Promise<void> {
  if (rows.length === 0) return;
  try {
    await (
      admin as { from: (t: string) => { insert: (v: unknown) => PromiseLike<unknown> } }
    )
      .from("push_send_log")
      .insert(rows);
  } catch (e) {
    console.error("[push] falha ao gravar push_send_log", e);
  }
}

async function getFcmAccessToken(
  serviceAccountJson: string,
): Promise<{ token: string; projectId: string }> {
  const sa = JSON.parse(serviceAccountJson) as {
    client_email: string;
    private_key: string;
    token_uri: string;
    project_id: string;
  };
  const header = { alg: "RS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const claim = {
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: sa.token_uri,
    iat: now,
    exp: now + 3600,
  };
  const b64url = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj))
      .toString("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  const unsigned = `${b64url(header)}.${b64url(claim)}`;
  const { createSign } = await import("crypto");
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  const signature = signer
    .sign(sa.private_key)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  const jwt = `${unsigned}.${signature}`;
  const res = await fetch(sa.token_uri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!res.ok) throw new Error(`FCM token error: ${await res.text()}`);
  const json = (await res.json()) as { access_token: string };
  return { token: json.access_token, projectId: sa.project_id };
}

export async function sendPushToUser(
  admin: unknown,
  input: {
    userId: string;
    title: string;
    body: string;
    link?: string | null;
    data?: Record<string, string>;
  },
): Promise<PushSendResult> {
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const pushAdmin = admin as PushAdminClient;
  const pushTable = pushAdmin.from("push_subscriptions") as PushTable;
  const { data: subs, error } = await pushTable
    .select("id, endpoint, platform, provider")
    .eq("user_id", input.userId)
    // Só aparelhos ainda vinculados a esta conta (logout desativa o vínculo).
    .eq("is_active", true)
    .in("provider", ["fcm", "apns"]);
  if (error) throw error;
  const subscriptions = subs ?? [];
  if (subscriptions.length === 0) return { sent: 0, failed: 0, devices: 0 };

  // Aparelhos iOS com token APNs cru não dependem do Firebase. Só exigimos a
  // service account quando existe realmente algum token FCM a enviar.
  const hasFcm = subscriptions.some((s) => s.provider !== "apns");
  if (hasFcm && !sa) {
    return {
      sent: 0,
      failed: 0,
      devices: subscriptions.length,
      error: "FIREBASE_SERVICE_ACCOUNT_JSON não configurado",
    };
  }

  // Calcula contador de não lidas do usuário para refletir no badge nativo do
  // ícone do app (iOS via aps.badge; Android usa o canal de notificação).
  let badgeCount = 1;
  try {
    const unreadTable = pushAdmin.from("user_notifications") as unknown as {
      select: (cols: string, opts?: { count?: "exact"; head?: boolean }) => {
        eq: (col: string, val: string) => { eq: (c: string, v: boolean) => Promise<{ count?: number | null }> };
      };
    };
    const { count } = await unreadTable
      .select("id", { count: "exact", head: true })
      .eq("user_id", input.userId)
      .eq("read", false);
    if (typeof count === "number" && count > 0) badgeCount = count;
  } catch { /* ignore — usa fallback 1 */ }

  let token = "";
  let endpoint = "";
  if (hasFcm && sa) {
    const fcm = await getFcmAccessToken(sa);
    token = fcm.token;
    endpoint = `https://fcm.googleapis.com/v1/projects/${fcm.projectId}/messages:send`;
  }
  let sent = 0;
  let failed = 0;
  const results: PushDeviceResult[] = [];
  const logRows: PushLogRow[] = [];

  for (const sub of subscriptions) {
    // iOS sem ponte Firebase: token APNs cru vai direto para a Apple.
    if (sub.provider === "apns") {
      const { sendApnsToToken } = await import("@/lib/apns-send.server");
      const r = await sendApnsToToken(sub.endpoint, {
        title: input.title,
        body: input.body,
        link: input.link ?? "",
        badge: badgeCount,
        ...(input.data ? { data: input.data } : {}),
      });
      if (r.ok) sent++;
      else failed++;
      results.push({
        id: sub.id,
        platform: sub.platform,
        provider: sub.provider,
        tokenPrefix: sub.endpoint.slice(0, 12),
        ok: r.ok,
        ...(r.status != null ? { status: r.status } : {}),
        ...(r.error ? { error: r.error } : {}),
      });
      logRows.push({
        user_id: input.userId,
        subscription_id: sub.id ?? null,
        platform: sub.platform,
        provider: sub.provider,
        token_prefix: sub.endpoint.slice(0, 12),
        ok: r.ok,
        http_status: r.status ?? null,
        error: r.error ?? null,
        title: input.title.slice(0, 200),
      });
      if (r.ok && sub.id) {
        await pushTable.update({ last_used_at: new Date().toISOString() }).eq("id", sub.id);
      }
      // Token morto na Apple (app desinstalado, token rotacionado ou inválido)
      // → remove para não "gastar" o envio e mascarar aparelhos válidos.
      const apnsDead =
        r.status === 410 ||
        r.reason === "Unregistered" ||
        r.reason === "BadDeviceToken" ||
        r.reason === "DeviceTokenNotForTopic";
      if (!r.ok && apnsDead && sub.id) {
        try {
          await pushTable.delete().eq("id", sub.id);
        } catch (e) {
          console.error("[push] falha removendo token APNs inválido", e);
        }
      }
      continue;
    }
    const message = {
      message: {
        token: sub.endpoint,
        notification: { title: input.title, body: input.body },
        data: { ...(input.data ?? {}), link: input.link ?? "", badge: String(badgeCount) },
        android: {
          priority: "HIGH",
          ttl: "86400s",
          notification: { sound: "default", channel_id: "default", notification_count: badgeCount },
        },
        apns: {
          headers: { "apns-priority": "10", "apns-expiration": "0" },
          payload: { aps: { sound: "default", badge: badgeCount } },
        },
      },
    };
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify(message),
      });
      if (r.ok) {
        sent++;
        results.push({ id: sub.id, platform: sub.platform, provider: sub.provider, tokenPrefix: sub.endpoint.slice(0, 12), ok: true, status: r.status });
        logRows.push({
          user_id: input.userId,
          subscription_id: sub.id ?? null,
          platform: sub.platform,
          provider: sub.provider,
          token_prefix: sub.endpoint.slice(0, 12),
          ok: true,
          http_status: r.status,
          error: null,
          title: input.title.slice(0, 200),
        });
        if (sub.id)
          await pushTable.update({ last_used_at: new Date().toISOString() }).eq("id", sub.id);
      } else {
        failed++;
        const txt = await r.text();
        console.error("[push] fcm fail", sub.endpoint.slice(0, 16), r.status, txt);
        results.push({ id: sub.id, platform: sub.platform, provider: sub.provider, tokenPrefix: sub.endpoint.slice(0, 12), ok: false, status: r.status, error: txt.slice(0, 400) });
        logRows.push({
          user_id: input.userId,
          subscription_id: sub.id ?? null,
          platform: sub.platform,
          provider: sub.provider,
          token_prefix: sub.endpoint.slice(0, 12),
          ok: false,
          http_status: r.status,
          error: txt.slice(0, 900),
          title: input.title.slice(0, 200),
        });
        // FCM v1: token inválido/desregistrado → remover do banco para não tentar de novo.
        // Códigos: 404 UNREGISTERED, 400 INVALID_ARGUMENT (token malformado),
        // 403 SenderId mismatch também é definitivo.
        const isInvalidToken =
          r.status === 404 ||
          /UNREGISTERED|INVALID_ARGUMENT|SenderId mismatch|registration-token-not-registered/i.test(
            txt,
          );
        if (isInvalidToken && sub.id) {
          try {
            await pushTable.delete().eq("id", sub.id);
            console.log("[push] token inválido removido", sub.id);
          } catch (e) {
            console.error("[push] falha removendo token inválido", e);
          }
        }
      }

    } catch (e) {
      failed++;
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[push] fcm exception", e);
      results.push({ id: sub.id, platform: sub.platform, provider: sub.provider, tokenPrefix: sub.endpoint.slice(0, 12), ok: false, error: msg.slice(0, 400) });
      logRows.push({
        user_id: input.userId,
        subscription_id: sub.id ?? null,
        platform: sub.platform,
        provider: sub.provider,
        token_prefix: sub.endpoint.slice(0, 12),
        ok: false,
        http_status: null,
        error: msg.slice(0, 900),
        title: input.title.slice(0, 200),
      });
    }
  }

  await logPushResults(admin, logRows);

  return { sent, failed, devices: subscriptions.length, results };
}
