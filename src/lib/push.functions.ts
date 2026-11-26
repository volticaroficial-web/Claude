/**
 * Server function: sendNativePush
 *
 * Dispara push notifications nativas via FCM (Android) e APNs (iOS).
 * Lê tokens da tabela push_subscriptions filtrando por user_id.
 *
 * Requer secret FIREBASE_SERVICE_ACCOUNT_JSON (JSON da service account
 * gerada no Firebase Console > Configurações > Contas de serviço).
 *
 * APNs iOS: por enquanto encaminhado via FCM HTTP v1 também (Firebase
 * faz a ponte com APNs quando a chave APNs está cadastrada no projeto
 * Firebase). Quando a conta Apple Developer estiver ativa, basta subir
 * a .p8 da APNs no Firebase Console — sem mudança no código.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const InputSchema = z.object({
  user_id: z.string().uuid(),
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(500),
  link: z.string().optional(),
  data: z.record(z.string(), z.string()).optional(),
});

type PushInput = z.infer<typeof InputSchema>;

export const sendNativePush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => InputSchema.parse(d))
  .handler(async ({ data, context }) => {
    // Apenas admins podem disparar push pra outros usuários.
    if (data.user_id !== context.userId) {
      const { data: isAdmin } = await context.supabase.rpc("has_role", {
        _user_id: context.userId,
        _role: "admin",
      });
      if (!isAdmin) throw new Error("Forbidden");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendPushToUser } = await import("@/lib/push-send.server");
    return sendPushToUser(supabaseAdmin, {
      userId: data.user_id,
      title: data.title,
      body: data.body,
      link: data.link,
      data: data.data,
    });
  });
