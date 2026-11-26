// SSR shim - MUST run before any route/wouter/tanstack import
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
const elStub: any = {
  setAttribute: () => {}, getAttribute: () => null, removeAttribute: () => {},
  appendChild: () => {}, removeChild: () => {}, insertBefore: () => {},
  addEventListener: () => {}, removeEventListener: () => {},
  classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
  style: {}, children: [], childNodes: [],
};
const docStub = {
  addEventListener: () => {}, removeEventListener: () => {},
  createElement: () => ({ ...elStub }),
  createTextNode: () => ({}),
  body: { ...elStub }, documentElement: { ...elStub },
  head: { ...elStub }, querySelector: () => null, querySelectorAll: () => [],
  getElementById: () => null, getElementsByTagName: () => [],
  getElementsByClassName: () => [], dispatchEvent: () => true,
};
if (typeof g.document === "undefined") {
  g.document = docStub;
} else {
  for (const k of Object.keys(docStub) as Array<keyof typeof docStub>) {
    if (typeof (g.document as any)[k] === "undefined") (g.document as any)[k] = (docStub as any)[k];
  }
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

import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
