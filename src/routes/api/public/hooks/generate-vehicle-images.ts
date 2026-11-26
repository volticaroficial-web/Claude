import { createFileRoute } from "@tanstack/react-router";

// Batch-generate realistic photos for vehicle_models that have no image_url.
// Protected by VEHICLE_IMAGE_GEN_SECRET header.
// POST /api/public/hooks/generate-vehicle-images
// Headers: x-batch-secret: <secret>
// Body: { limit?: number } (default 10, max 25)

export const Route = createFileRoute("/api/public/hooks/generate-vehicle-images")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.VEHICLE_IMAGE_GEN_SECRET;
        if (!secret) return new Response("missing secret env", { status: 500 });
        const provided = request.headers.get("x-batch-secret") || "";
        if (provided !== secret) return new Response("unauthorized", { status: 401 });

        const lovableKey = process.env.LOVABLE_API_KEY;
        if (!lovableKey) return new Response("missing LOVABLE_API_KEY", { status: 500 });

        let body: { limit?: number } = {};
        try { body = (await request.json()) as { limit?: number }; } catch {}
        const limit = Math.max(1, Math.min(25, Number(body.limit) || 10));

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Find missing models with brand name
        const { data: models, error: qErr } = await supabaseAdmin
          .from("vehicle_models")
          .select("id, name, type, brand:vehicle_brands(name)")
          .or("image_url.is.null,image_url.eq.")
          .limit(limit);

        if (qErr) return new Response(`query error: ${qErr.message}`, { status: 500 });
        if (!models || models.length === 0) {
          return Response.json({ processed: 0, remaining: 0, done: true });
        }

        const results: Array<{ id: number; name: string; ok: boolean; error?: string; url?: string }> = [];

        for (const m of models) {
          const brand = ((m as any).brand?.name || "").toString().trim();
          const name = (m.name || "").trim();
          const typeHint = (m.type || "").toString().toLowerCase();
          const isMoto = /moto|motorcycle|scooter/.test(typeHint);
          const subject = isMoto ? "motorcycle" : "car";
          const prompt = `Professional realistic studio photograph of a ${brand} ${name} ${subject}, full vehicle visible in a 3/4 front side view, centered, sharp focus, neutral light gray seamless background, soft even lighting, no people, no text, no watermark, no logo overlays, accurate body shape and proportions for this specific model. High detail, photorealistic, color-accurate.`;

          try {
            const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${lovableKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "google/gemini-3.1-flash-image",
                prompt,
                size: "1024x1024",
                n: 1,
              }),
            });

            if (!aiRes.ok) {
              const txt = await aiRes.text().catch(() => "");
              results.push({ id: m.id, name, ok: false, error: `ai ${aiRes.status}: ${txt.slice(0, 200)}` });
              continue;
            }
            const aiJson = (await aiRes.json()) as { data?: Array<{ b64_json?: string }> };
            const b64 = aiJson.data?.[0]?.b64_json;
            if (!b64) {
              results.push({ id: m.id, name, ok: false, error: "no b64_json in response" });
              continue;
            }

            const buf = Buffer.from(b64, "base64");
            const fileName = `${m.id}-${slugify(`${brand}-${name}`)}.png`;

            const { error: upErr } = await supabaseAdmin.storage
              .from("vehicle-images")
              .upload(fileName, buf, { contentType: "image/png", upsert: true });

            if (upErr) {
              results.push({ id: m.id, name, ok: false, error: `upload: ${upErr.message}` });
              continue;
            }

            const publicUrl = `/api/files/vehicle-images/${fileName}`;
            const { error: updErr } = await supabaseAdmin
              .from("vehicle_models")
              .update({ image_url: publicUrl })
              .eq("id", m.id);

            if (updErr) {
              results.push({ id: m.id, name, ok: false, error: `update: ${updErr.message}` });
              continue;
            }

            results.push({ id: m.id, name, ok: true, url: publicUrl });
          } catch (e: any) {
            results.push({ id: m.id, name, ok: false, error: String(e?.message || e) });
          }
        }

        // remaining count
        const { count } = await supabaseAdmin
          .from("vehicle_models")
          .select("id", { count: "exact", head: true })
          .or("image_url.is.null,image_url.eq.");

        return Response.json({
          processed: results.length,
          ok: results.filter((r) => r.ok).length,
          failed: results.filter((r) => !r.ok).length,
          remaining: count ?? null,
          done: (count ?? 0) === 0,
          results,
        });
      },
    },
  },
});

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}
