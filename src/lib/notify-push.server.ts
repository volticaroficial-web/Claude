/**
 * Shared helper: grava em user_notifications. O trigger
 * trg_dispatch_user_notification_push é o único responsável pelo push nativo,
 * evitando dois envios da mesma notificação.
 */
export async function notifyUserPush(
  admin: unknown,
  notification: {
    user_id: string;
    actor_id?: string | null;
    type: string;
    title: string;
    body?: string | null;
    link?: string | null;
  },
) {
  try {
    const notificationTable = (
      admin as {
        from: (table: "user_notifications") => {
          insert: (value: Record<string, unknown>) => PromiseLike<{ error?: Error | null }>;
        };
      }
    ).from("user_notifications");
    const { error } = await notificationTable.insert(notification);
    if (error) console.error("[push] user notification insert failed:", error);
  } catch (e) {
    console.error("[push] user_notifications insert exception:", e);
  }
}
