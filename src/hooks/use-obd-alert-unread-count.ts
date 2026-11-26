import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const OBD_ALERT_NOTIFICATION_TYPES = [
  "obd_baseline_alert",
  "obd_new_dtc",
] as const;

/**
 * Conta notificações não-lidas relacionadas a alertas OBD.
 * Alimenta o badge vermelho no ícone do app junto com mensagens.
 */
export function useObdAlertUnreadCount(): number {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const authUserId = user?.authUserId;

  const query = useQuery<number>({
    queryKey: ["obd-alert-unread", authUserId],
    enabled: !!authUserId,
    refetchInterval: 30000,
    queryFn: async () => {
      if (!authUserId) return 0;
      const { count } = await supabase
        .from("user_notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", authUserId)
        .eq("read", false)
        .in("type", [...OBD_ALERT_NOTIFICATION_TYPES]);
      return count ?? 0;
    },
  });

  useEffect(() => {
    if (!authUserId) return;
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ["obd-alert-unread", authUserId] });
    };
    const channel = supabase
      .channel(`obd-alert-unread-${authUserId}-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        "postgres_changes" as never,
        { event: "*", schema: "public", table: "user_notifications", filter: `user_id=eq.${authUserId}` },
        refresh,
      )
      .subscribe();
    window.addEventListener("focus", refresh);
    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("focus", refresh);
    };
  }, [authUserId, queryClient]);

  return query.data ?? 0;
}