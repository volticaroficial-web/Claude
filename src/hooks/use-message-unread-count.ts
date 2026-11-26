import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export const MESSAGE_NOTIFICATION_TYPES = ["listing_message", "listing_reply", "chat_message"] as const;

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function markMessageNotificationsRead(userId: string) {
  await supabase
    .from("user_notifications")
    .update({ read: true })
    .eq("user_id", userId)
    .eq("read", false)
    .in("type", [...MESSAGE_NOTIFICATION_TYPES]);
}

export function useMessageUnreadCount() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery<{ unread: number; count: number }>({
    queryKey: ["message-unread", user?.authUserId],
    enabled: !!user?.authUserId,
    refetchInterval: 30000,
    queryFn: async () => {
      const headers = await authHeaders();
      if (!headers.Authorization) return { unread: 0, count: 0 };
      const response = await fetch(`${BASE}/api/chat/unread`, {
        credentials: "include",
        headers,
      });
      return response.ok ? response.json() : { unread: 0, count: 0 };
    },
  });

  useEffect(() => {
    if (!user?.authUserId) return;

    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ["message-unread", user.authUserId] });
    };

    const channel = supabase
      .channel(`message-unread-${user.authUserId}-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        "postgres_changes" as never,
        { event: "*", schema: "public", table: "user_notifications", filter: `user_id=eq.${user.authUserId}` },
        refresh,
      )
      .subscribe();

    window.addEventListener("focus", refresh);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("focus", refresh);
    };
  }, [queryClient, user?.authUserId]);

  return query.data?.unread ?? query.data?.count ?? 0;
}