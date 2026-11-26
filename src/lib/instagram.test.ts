import { describe, it, expect } from "vitest";
import { instagramLink } from "./instagram";
describe("instagramLink", () => {
  it("aceita @perfil", () => expect(instagramLink("@oficina.ev")?.url).toBe("https://www.instagram.com/oficina.ev/"));
  it("aceita link completo", () => expect(instagramLink("https://instagram.com/oficina_ev/?hl=pt")?.handle).toBe("oficina_ev"));
  it("rejeita vazio e inválido", () => { expect(instagramLink("")).toBeNull(); expect(instagramLink("a b")).toBeNull(); });
});
