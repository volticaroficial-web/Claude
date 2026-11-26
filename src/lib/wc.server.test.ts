import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wcFetch } from "@/lib/wc.server";

const originalFetch = globalThis.fetch;

beforeEach(() => {
  process.env.LOVABLE_API_KEY = "test-lovable-key";
  process.env.WOOCOMMERCE_API_KEY = "test-conn-key";
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  delete process.env.LOVABLE_API_KEY;
  delete process.env.WOOCOMMERCE_API_KEY;
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("wcFetch", () => {
  it("tenta de novo quando a conexão cai no meio e devolve os dados na 2ª vez", async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(async () => {
      calls++;
      if (calls === 1) throw new TypeError("fetch failed");
      return json([{ id: 7 }]);
    }) as unknown as typeof fetch;

    const data = await wcFetch<{ id: number }[]>("/products", { per_page: 1 });

    expect(data).toEqual([{ id: 7 }]);
    expect(calls).toBe(2);
  });

  it("tenta de novo quando a loja responde 503 e devolve os dados depois", async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(async () => {
      calls++;
      if (calls < 3) return new Response("bad gateway", { status: 503 });
      return json([]);
    }) as unknown as typeof fetch;

    const data = await wcFetch<unknown[]>("/products");

    expect(data).toEqual([]);
    expect(calls).toBe(3);
  });

  it("não repete quando o erro é de credencial, porque repetir não resolve", async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(async () => {
      calls++;
      return new Response("unauthorized", { status: 401 });
    }) as unknown as typeof fetch;

    await expect(wcFetch("/products")).rejects.toThrow("WC[pecas] 401");
    expect(calls).toBe(1);
  });

  it("para depois de 3 tentativas e diz que a loja não respondeu", async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(async () => {
      calls++;
      throw new Error("socket hang up");
    }) as unknown as typeof fetch;

    await expect(wcFetch("/products")).rejects.toThrow(/WooCommerce \(pecas\): sem resposta/);
    expect(calls).toBe(3);
  });
});
