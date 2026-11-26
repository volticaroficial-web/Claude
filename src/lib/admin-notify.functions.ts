import { createServerFn } from "@tanstack/react-start";

// Callable from client right after a successful self-service registration.
// No auth requirement (anonymous events also worth notifying admin), but it
// only sends to the fixed admin address — no recipient comes from input.
export const notifyAdminEvent = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      kind:
        | "workshop_created"
        | "station_created"
        | "vehicle_created"
        | "review_created"
        | "comment_created"
        | "listing_created"
        | "payment_pending";
      title?: string;
      details?: Record<string, string | number | null | undefined>;
    }) => input,
  )
  .handler(async ({ data }) => {
    const { notifyAdmin } = await import("./admin-notify.server");
    await notifyAdmin(data);
    return { ok: true };
  });
