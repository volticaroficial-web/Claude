// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import path from "node:path";
import { loadEnv } from "vite";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Load all env vars (no prefix) into process.env so server routes can read
// non-VITE_ secrets like SUPABASE_SERVICE_ROLE_KEY. This does NOT expose them
// to the client bundle — envDefine (managed by the wrapper) only injects VITE_.
const serverEnv = loadEnv(process.env.NODE_ENV || "development", process.cwd(), "");
Object.assign(process.env, serverEnv);

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    resolve: {
      alias: {
        // React Email's htmlparser2 pins entities to v4.5.0 (see pnpm.overrides).
        // Force every import (including nested v7 copies) to the hoisted v4.5.0.
        "entities/lib/decode.js": path.resolve(__dirname, "node_modules/entities/lib/decode.js"),
        "entities/lib/encode.js": path.resolve(__dirname, "node_modules/entities/lib/encode.js"),
        "entities": path.resolve(__dirname, "node_modules/entities"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            // Separa bibliotecas grandes em chunks próprios para melhor cache
            // e carregamento paralelo, reduzindo o JS inicial crítico.
            if (id.includes("node_modules")) {
              // IMPORTANTE: React, react-dom, react/jsx-runtime, scheduler e
              // qualquer lib que use React (Radix, TanStack, framer-motion,
              // recharts, lucide, etc.) precisam estar no MESMO chunk que o
              // React — senão o chunk consumidor pode executar antes do chunk
              // do React e quebrar com "Cannot read properties of undefined
              // (reading 'forwardRef')". Só separamos libs autocontidas.
              if (id.includes("leaflet")) return "vendor-leaflet";
              if (id.includes("jspdf")) return "vendor-jspdf";
              if (id.includes("@react-pdf")) return "vendor-pdf";
              return "vendor";
            }
          },
        },
      },
    },
  },
});
