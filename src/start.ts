import { createStart, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

// SSR shim for wouter (which expects window.location/history to exist)
const g = globalThis as any;
if (typeof g.location === "undefined") {
  g.location = {
    pathname: "/", search: "", hash: "", href: "http://localhost/",
    origin: "http://localhost", host: "localhost", hostname: "localhost",
    protocol: "http:", port: "",
  };
}
if (typeof g.history === "undefined") {
  g.history = {
    pushState: () => {}, replaceState: () => {}, back: () => {}, forward: () => {}, go: () => {}, state: null,
  };
}
if (typeof g.addEventListener === "undefined") {
  g.addEventListener = () => {};
  g.removeEventListener = () => {};
}
if (typeof g.window === "undefined") {
  g.window = g;
}
if (typeof g.document === "undefined") {
  g.document = { addEventListener: () => {}, removeEventListener: () => {}, body: {}, documentElement: {} };
}
// SSR shim for prismjs (used transitively by @react-email/components CodeBlock)
if (typeof g.Element === "undefined") {
  g.Element = class {};
}


const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/lovable/")) {
    return next();
  }
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

export const startInstance = createStart(() => ({
  // Browser sessions are attached only to browser RPCs, never during SSR.
  functionMiddleware: import.meta.env.SSR ? [] : [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware],
}));
