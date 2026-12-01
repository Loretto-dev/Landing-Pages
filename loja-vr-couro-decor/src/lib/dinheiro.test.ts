import { describe, expect, it } from "vitest";
import { centavosParaCampo, formatarReais, parseReais } from "./dinheiro";

describe("parseReais", () => {
  it.each([
    ["45,90", 4590], ["R$ 1.234,50", 123450], ["45.90", 4590], ["45", 4500], ["1.234", 123400], ["0,5", 50], [" 10 ", 1000],
  ])("aceita %s", (t, c) => expect(parseReais(t)).toBe(c));
  it.each(["", "abc", "-5", "1,234,5", "12,345", "1e5", null, undefined])("recusa %s", (t) => expect(parseReais(t as string)).toBeNull());
  it("recusa valor absurdo", () => expect(parseReais("999999999999")).toBeNull());
});
describe("formatação", () => {
  it("campo", () => expect(centavosParaCampo(4590)).toBe("45,90"));
  it("vazio", () => { expect(centavosParaCampo(null)).toBe(""); expect(formatarReais(null)).toBe(""); });
  it("moeda", () => expect(formatarReais(4590).replace(/\s/g, " ")).toContain("45,90"));
});
