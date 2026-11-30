import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { assinaturaValida } from "./pagamento";

const segredo = "segredo-de-teste";
const assina = (id: string, req: string, ts: string) => createHmac("sha256", segredo).update(`id:${id};request-id:${req};ts:${ts};`).digest("hex");

describe("assinatura do webhook", () => {
  const base = { requestId: "req-1", dataId: "123456", segredo };
  it("aceita a assinatura correta", () => {
    expect(assinaturaValida({ ...base, assinatura: `ts=1700000000,v1=${assina("123456", "req-1", "1700000000")}` })).toBe(true);
  });
  it("recusa assinatura errada, sem segredo ou adulterada", () => {
    expect(assinaturaValida({ ...base, assinatura: `ts=1700000000,v1=${"0".repeat(64)}` })).toBe(false);
    expect(assinaturaValida({ ...base, segredo: undefined, assinatura: `ts=1,v1=${assina("123456", "req-1", "1")}` })).toBe(false);
    expect(assinaturaValida({ ...base, dataId: "999", assinatura: `ts=1700000000,v1=${assina("123456", "req-1", "1700000000")}` })).toBe(false);
    expect(assinaturaValida({ ...base, assinatura: null })).toBe(false);
    expect(assinaturaValida({ ...base, assinatura: "lixo" })).toBe(false);
    expect(assinaturaValida({ ...base, assinatura: "ts=1,v1=abc" })).toBe(false);
  });
});
