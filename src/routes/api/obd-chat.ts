import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { createClient } from "@supabase/supabase-js";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import type { Database } from "@/integrations/supabase/types";

type Body = { messages?: UIMessage[]; vehicleId?: number };

export const Route = createFileRoute("/api/obd-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer ")) return new Response("Unauthorized", { status: 401 });
        const token = auth.slice(7);

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const body = (await request.json()) as Body;
        if (!Array.isArray(body.messages) || !body.vehicleId) {
          return new Response("Missing messages or vehicleId", { status: 400 });
        }

        const supabase = createClient<Database>(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_PUBLISHABLE_KEY!,
          { global: { headers: { Authorization: `Bearer ${token}` } },
            auth: { persistSession: false, autoRefreshToken: false } },
        );
        const { data: userData } = await supabase.auth.getUser();
        if (!userData?.user) return new Response("Unauthorized", { status: 401 });

        const { data: vehicle } = await supabase
          .from("user_vehicles")
          .select("current_km, vehicle:vehicles(brand, model, year, fuel_type)")
          .eq("id", body.vehicleId)
          .maybeSingle();
        const { data: sessions } = await supabase
          .from("obd_sessions")
          .select("started_at, dtcs, summary")
          .eq("user_vehicle_id", body.vehicleId)
          .order("started_at", { ascending: false })
          .limit(5);
        const { data: services } = await supabase
          .from("service_records")
          .select("title, performed_at, km_at_service")
          .eq("user_vehicle_id", body.vehicleId)
          .order("performed_at", { ascending: false })
          .limit(10);

        const v = vehicle?.vehicle as { brand?: string; model?: string; year?: number; fuel_type?: string } | null;
        const system = `Você é um assistente automotivo especialista, conversando em português brasileiro.
Responda com base nos dados reais do veículo do usuário. Seja direto, técnico mas claro.
Use markdown quando ajudar (listas, negritos). Quando suspeitar de algo, diga.

=== DADOS DO VEÍCULO ===
${v?.brand ?? ""} ${v?.model ?? ""} ${v?.year ?? ""} (${v?.fuel_type ?? "?"})
KM atual: ${vehicle?.current_km ?? "?"}

Últimas 5 sessões OBD:
${JSON.stringify(sessions ?? [], null, 2).slice(0, 4000)}

Últimas manutenções:
${JSON.stringify(services ?? [], null, 2).slice(0, 2000)}
`;

        const gateway = createLovableAiGatewayProvider(key);
        const result = streamText({
          model: gateway("google/gemini-2.5-flash"),
          system,
          messages: await convertToModelMessages(body.messages),
        });
        return result.toUIMessageStreamResponse({ originalMessages: body.messages });
      },
    },
  },
});
