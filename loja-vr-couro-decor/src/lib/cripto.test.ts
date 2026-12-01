import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { cifrar, decifrar } from "./cripto";

const k = randomBytes(32).toString("base64");
describe("cripto", () => {
  it("ida e volta", () => expect(decifrar(cifrar("segredo", k), k)).toBe("segredo"));
  it("nao repete o texto cifrado", () => expect(cifrar("a", k)).not.toBe(cifrar("a", k)));
  it("chave errada falha", () => expect(() => decifrar(cifrar("a", k), randomBytes(32).toString("base64"))).toThrow());
  it("adulteracao falha", () => {
    const c = cifrar("a", k).split(".");
    c[3] = Buffer.from("x").toString("base64");
    expect(() => decifrar(c.join("."), k)).toThrow();
  });
  it("chave curta e recusada", () => expect(() => cifrar("a", "abc")).toThrow());
});
