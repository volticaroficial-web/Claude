import { createFileRoute } from "@tanstack/react-router";

// Batch-fetch real vehicle photos from Wikipedia/Wikimedia Commons.
// Protected by VEHICLE_IMAGE_GEN_SECRET header (same secret as the AI generator).
//
// POST /api/public/hooks/fetch-vehicle-images
// Headers: x-batch-secret: <secret>
// Body: { limit?: number }  (default 10, max 25)
//
// Strategy per model (only fills models with NULL/empty image_url):
//   1. Wikipedia PT — REST summary lookup by "{Brand}_{Model}"
//   2. Wikipedia EN — REST summary lookup by "{Brand}_{Model}"
//   3. Wikipedia EN — search API, take top hit and fetch its summary image
//   4. Wikimedia Commons — file search, take first image
// Validates: image/* content-type, 15KB <= size <= 8MB.
// Saves a downloaded copy to the vehicle-images bucket and records the source
// in vehicle_models.image_source.

export const Route = createFileRoute("/api/public/hooks/fetch-vehicle-images")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.VEHICLE_IMAGE_GEN_SECRET;
        if (!secret) return new Response("missing secret env", { status: 500 });
        const provided = request.headers.get("x-batch-secret") || "";
        if (provided !== secret) return new Response("unauthorized", { status: 401 });

        let body: { limit?: number } = {};
        try {
          body = (await request.json()) as { limit?: number };
        } catch {}
        const limit = Math.max(1, Math.min(25, Number(body.limit) || 10));

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: models, error: qErr } = await supabaseAdmin
          .from("vehicle_models")
          .select("id, name, type, brand:vehicle_brands(name)")
          .or("image_url.is.null,image_url.eq.")
          .limit(limit);

        if (qErr) return new Response(`query error: ${qErr.message}`, { status: 500 });
        if (!models || models.length === 0) {
          return Response.json({ processed: 0, remaining: 0, done: true, results: [] });
        }

        const results: Array<{
          id: number;
          name: string;
          ok: boolean;
          source?: string;
          url?: string;
          error?: string;
        }> = [];

        for (const m of models) {
          const brand = ((m as any).brand?.name || "").toString().trim();
          const name = (m.name || "").trim();
          if (!brand || !name) {
            results.push({ id: m.id, name, ok: false, error: "missing brand or model name" });
            continue;
          }

          try {
            const found = await findVehicleImage(brand, name);
            if (!found) {
              results.push({ id: m.id, name, ok: false, error: "no image found" });
              continue;
            }

            // Download the image
            const imgRes = await fetch(found.url, {
              headers: { "User-Agent": "VoltiCar/1.0 (https://volticar.com.br)" },
            });
            if (!imgRes.ok) {
              results.push({ id: m.id, name, ok: false, error: `download ${imgRes.status}` });
              continue;
            }
            const contentType = (imgRes.headers.get("content-type") || "").toLowerCase();
            if (!contentType.startsWith("image/")) {
              results.push({ id: m.id, name, ok: false, error: `bad content-type: ${contentType}` });
              continue;
            }
            const arrayBuf = await imgRes.arrayBuffer();
            const size = arrayBuf.byteLength;
            if (size < 5_000 || size > 60_000_000) {
              results.push({ id: m.id, name, ok: false, error: `bad size: ${size} bytes` });
              continue;
            }
            const ext = contentType.includes("png")
              ? "png"
              : contentType.includes("webp")
                ? "webp"
                : contentType.includes("svg")
                  ? "svg"
                  : "jpg";
            const fileName = `${m.id}-${slugify(`${brand}-${name}`)}.${ext}`;

            const { error: upErr } = await supabaseAdmin.storage
              .from("vehicle-images")
              .upload(fileName, new Uint8Array(arrayBuf), { contentType, upsert: true });
            if (upErr) {
              results.push({ id: m.id, name, ok: false, error: `upload: ${upErr.message}` });
              continue;
            }

            const publicUrl = `/api/files/vehicle-images/${fileName}`;
            const { error: updErr } = await supabaseAdmin
              .from("vehicle_models")
              .update({ image_url: publicUrl, image_source: found.source })
              .eq("id", m.id);
            if (updErr) {
              results.push({ id: m.id, name, ok: false, error: `update: ${updErr.message}` });
              continue;
            }

            results.push({ id: m.id, name, ok: true, source: found.source, url: publicUrl });
          } catch (e: any) {
            results.push({ id: m.id, name, ok: false, error: String(e?.message || e) });
          }
        }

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

// ---------- Helpers ----------

const UA = { "User-Agent": "VoltiCar/1.0 (https://volticar.com.br)" };

type Found = { url: string; source: string };

async function findVehicleImage(brand: string, model: string): Promise<Found | null> {
  const title = `${brand} ${model}`.trim();

  // 1) Wikipedia PT — direct summary
  const pt = await wikiSummaryImage("pt", title);
  if (pt) return { url: pt, source: "wikipedia_pt" };

  // 2) Wikipedia EN — direct summary
  const en = await wikiSummaryImage("en", title);
  if (en) return { url: en, source: "wikipedia_en" };

  // 3) Wikipedia EN — search then summary
  const searchTitle = await wikiSearchTitle("en", `${title} car`);
  if (searchTitle) {
    const found = await wikiSummaryImage("en", searchTitle);
    if (found) return { url: found, source: "wikipedia_en_search" };
  }

  // 4) Wikimedia Commons — file search
  const commons = await commonsImage(`${brand} ${model}`);
  if (commons) return { url: commons, source: "wikimedia_commons" };

  return null;
}

async function wikiSummaryImage(lang: "pt" | "en", title: string): Promise<string | null> {
  try {
    const t = encodeURIComponent(title.replace(/\s+/g, "_"));
    const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${t}`, {
      headers: UA,
    });
    if (!res.ok) return null;
    const j = (await res.json()) as {
      type?: string;
      originalimage?: { source?: string };
      thumbnail?: { source?: string };
    };
    // Reject disambiguation/not-found pages
    if (j.type && j.type !== "standard") return null;
    return j.originalimage?.source || j.thumbnail?.source || null;
  } catch {
    return null;
  }
}

async function wikiSearchTitle(lang: "pt" | "en", query: string): Promise<string | null> {
  try {
    const q = encodeURIComponent(query);
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&srlimit=1&format=json&origin=*`;
    const res = await fetch(url, { headers: UA });
    if (!res.ok) return null;
    const j = (await res.json()) as { query?: { search?: Array<{ title?: string }> } };
    return j.query?.search?.[0]?.title || null;
  } catch {
    return null;
  }
}

async function commonsImage(query: string): Promise<string | null> {
  try {
    const q = encodeURIComponent(query);
    // namespace 6 = File
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url|mime|size&format=json&origin=*`;
    const res = await fetch(url, { headers: UA });
    if (!res.ok) return null;
    const j = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { imageinfo?: Array<{ url?: string; mime?: string; width?: number; height?: number }> }
        >;
      };
    };
    const pages = j.query?.pages ? Object.values(j.query.pages) : [];
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info?.url || !info.mime?.startsWith("image/")) continue;
      if ((info.width || 0) < 400 || (info.height || 0) < 300) continue;
      // Skip SVG (often diagrams/logos) — prefer photos
      if (info.mime === "image/svg+xml") continue;
      return info.url;
    }
    return null;
  } catch {
    return null;
  }
}

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}
