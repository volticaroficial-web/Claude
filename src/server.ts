// SSR shims MUST run before any other import that triggers wouter/sonner/etc.
const g = globalThis as any;
if (typeof g.window === "undefined") g.window = g;
if (typeof g.self === "undefined") g.self = g;
if (typeof g.location === "undefined") {
  g.location = {
    pathname: "/", search: "", hash: "", href: "http://localhost/",
    origin: "http://localhost", host: "localhost", hostname: "localhost",
    protocol: "http:", port: "", reload: () => {}, assign: () => {}, replace: () => {},
  };
}
if (typeof g.history === "undefined") {
  g.history = { pushState: () => {}, replaceState: () => {}, back: () => {}, forward: () => {}, go: () => {}, state: null, length: 0 };
}
{
  const elStub: any = {
    setAttribute: () => {}, getAttribute: () => null, removeAttribute: () => {},
    appendChild: () => {}, removeChild: () => {}, insertBefore: () => {},
    addEventListener: () => {}, removeEventListener: () => {},
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    style: {}, children: [], childNodes: [],
  };
  const docStub: any = {
    addEventListener: () => {}, removeEventListener: () => {},
    createElement: () => ({ ...elStub }),
    createTextNode: () => ({}),
    body: { ...elStub }, documentElement: { ...elStub },
    head: { ...elStub }, querySelector: () => null, querySelectorAll: () => [],
    getElementById: () => null, getElementsByTagName: () => [],
    getElementsByClassName: () => [], dispatchEvent: () => true,
  };
  // FORCE-OVERRIDE: many runtimes provide a partial document that breaks libs like sonner.
  g.document = docStub;
}
if (typeof g.addEventListener === "undefined") {
  g.addEventListener = () => {};
  g.removeEventListener = () => {};
}
if (typeof g.localStorage === "undefined") {
  const store: Record<string, string> = {};
  g.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => { store[k] = v; },
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { for (const k in store) delete store[k]; },
    key: (i: number) => Object.keys(store)[i] ?? null,
    get length() { return Object.keys(store).length; },
  };
}

import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
