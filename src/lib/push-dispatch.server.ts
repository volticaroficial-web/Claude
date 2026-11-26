/**
 * Helper server-only: dispara uma campanha via FCM HTTP v1.
 * Reutilizado por sendPushCampaign (envio imediato) e pela rota cron
 * /api/public/hooks/process-push-campaigns (envio agendado).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function getFcmAccessToken(serviceAccountJson: string): Promise<{ token: string; projectId: string }> {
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
      .toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const unsigned = `${b64url(header)}.${b64url(claim)}`;
  const { createSign } = await import("crypto");
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  const signature = signer.sign(sa.private_key)
    .toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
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

export interface DispatchResult {
  sent: number;
  failed: number;
  devices: number;
}

export async function dispatchCampaign(campaignId: number): Promise<DispatchResult> {
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const { data: campaign, error: cErr } = await supabaseAdmin
    .from("push_campaigns").select("*").eq("id", campaignId).single();
  if (cErr || !campaign) throw cErr ?? new Error("Campaign not found");

  await supabaseAdmin.from("push_campaigns")
    .update({ status: "sending" }).eq("id", campaignId);

  // Público "todos" = todo aparelho ativo, logado ou não (o push do painel não
  // depende de conta). Demais filtros continuam resolvendo por usuário.
  const filter = (campaign.target_filter ?? {}) as { audience?: string };
  const isBroadcast = !filter.audience || filter.audience === "all";

  let subscriptions: {
    id: string; user_id: string | null; endpoint: string; platform: string | null; provider: string | null;
  }[] = [];
  let audienceCount = 0;

  if (isBroadcast) {
    const { data: subs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, platform, provider")
      .eq("is_active", true)
      .in("provider", ["fcm", "apns"]);
    subscriptions = (subs ?? []) as typeof subscriptions;
    audienceCount = subscriptions.length;
  } else {
    const { data: audience } = await supabaseAdmin
      .rpc("push_resolve_audience", { _filter: campaign.target_filter });
    const userIds = (audience as { auth_user_id: string }[] | null ?? []).map((u) => u.auth_user_id);
    audienceCount = userIds.length;
    if (userIds.length > 0) {
      const { data: subs } = await supabaseAdmin
        .from("push_subscriptions")
        .select("id, user_id, endpoint, platform, provider")
        .in("user_id", userIds)
        .eq("is_active", true)
        .in("provider", ["fcm", "apns"]);
      subscriptions = (subs ?? []) as typeof subscriptions;
    }
  }

  await supabaseAdmin.from("push_campaigns")
    .update({ audience_count: audienceCount }).eq("id", campaignId);

  if (subscriptions.length === 0) {
    await supabaseAdmin.from("push_campaigns")
      .update({ status: "sent", sent_at: new Date().toISOString() })
      .eq("id", campaignId);
    return { sent: 0, failed: 0, devices: 0 };
  }

  // Aparelhos iOS com token APNs cru vão direto para a Apple; só exigimos a
  // service account do Firebase quando existe token FCM na lista.
  const hasFcm = subscriptions.some((s) => s.provider !== "apns");
  if (hasFcm && !sa) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON não configurado");
  let token = "";
  let endpoint = "";
  if (hasFcm && sa) {
    const fcm = await getFcmAccessToken(sa);
    token = fcm.token;
    endpoint = `https://fcm.googleapis.com/v1/projects/${fcm.projectId}/messages:send`;
  }

  // Use tracking URL so we can record clicks
  const base = process.env.PUBLIC_APP_URL || "";
  const trackingLink = (deliveryId: number) =>
    `${base}/r/p/${campaignId}?d=${deliveryId}${campaign.url ? `&u=${encodeURIComponent(campaign.url)}` : ""}`;

  let sent = 0;
  let failed = 0;

  // We pre-create delivery rows to get IDs for click tracking
  const placeholders = subscriptions.map((s) => ({
    campaign_id: campaignId,
    user_id: s.user_id,
    subscription_id: s.id,
    endpoint: s.endpoint,
    platform: s.platform,
    status: "pending",
  }));
  const { data: createdRows } = await supabaseAdmin
    .from("push_campaign_deliveries").insert(placeholders).select("id, subscription_id");
  const idByEndpoint = new Map<string, number>();
  for (const row of createdRows ?? []) {
    const sub = subscriptions.find((s) => s.id === (row as any).subscription_id);
    if (sub) idByEndpoint.set(sub.endpoint, (row as any).id);
  }

  for (const sub of subscriptions) {
    const deliveryId = idByEndpoint.get(sub.endpoint) ?? 0;
    const link = trackingLink(deliveryId);

    // iOS sem ponte Firebase: envio direto pela Apple, prioridade máxima.
    if (sub.provider === "apns") {
      const { sendApnsToToken } = await import("@/lib/apns-send.server");
      const r = await sendApnsToToken(sub.endpoint, {
        title: campaign.title,
        body: campaign.body,
        link,
        badge: 1,
        data: { campaign_id: String(campaignId), delivery_id: String(deliveryId) },
      });
      if (r.ok) sent++;
      else failed++;
      const apnsStatus: "sent" | "failed" | "expired" = r.ok
        ? "sent"
        : r.status === 410 || r.reason === "Unregistered" || r.reason === "BadDeviceToken"
          ? "expired"
          : "failed";
      await supabaseAdmin.from("push_campaign_deliveries")
        .update({
          status: apnsStatus,
          error: r.error ? String(r.error).slice(0, 300) : null,
          sent_at: r.ok ? new Date().toISOString() : null,
        })
        .eq("id", deliveryId);
      continue;
    }

    const message: any = {
      message: {
        token: sub.endpoint,
        notification: {
          title: campaign.title,
          body: campaign.body,
          ...(campaign.image_url ? { image: campaign.image_url } : {}),
        },
        android: {
          priority: "HIGH",
          ttl: "86400s",
          notification: { sound: "default", channel_id: "default" },
        },
        apns: {
          headers: { "apns-priority": "10" },
          payload: { aps: { sound: "default" } },
        },
        data: {
          campaign_id: String(campaignId),
          delivery_id: String(deliveryId),
          link,
        },
      },
    };
    let okStatus: "sent" | "failed" | "expired" = "sent";
    let errMsg: string | null = null;
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify(message),
      });
      if (r.ok) sent++;
      else {
        failed++;
        const txt = await r.text();
        errMsg = txt.slice(0, 300);
        okStatus = (txt.includes("UNREGISTERED") || txt.includes("NOT_FOUND")) ? "expired" : "failed";
      }
    } catch (e: any) {
      failed++; okStatus = "failed"; errMsg = String(e?.message ?? e).slice(0, 300);
    }
    await supabaseAdmin.from("push_campaign_deliveries")
      .update({
        status: okStatus, error: errMsg,
        sent_at: okStatus === "sent" ? new Date().toISOString() : null,
      })
      .eq("id", deliveryId);
  }

  await supabaseAdmin.from("push_campaigns")
    .update({
      status: "sent",
      sent_at: new Date().toISOString(),
      sent_count: sent,
      failed_count: failed,
    })
    .eq("id", campaignId);

  return { sent, failed, devices: subscriptions.length };
}
