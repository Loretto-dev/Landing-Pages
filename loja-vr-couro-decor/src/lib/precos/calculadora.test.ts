import { describe, expect, it } from "vitest";
import { avaliarPreco, classificar, sugerirPreco, type Regra } from "./calculadora";

const ml: Regra = { comissaoPct: 14, taxaFixaCents: 600, impostoPct: 6, embalagemCents: 300, freteSubsidiadoCents: 0, margemAlvoPct: 20, margemMinimaPct: 10, terminaEm: null };

describe("calculadora de preco", () => {
  it("calcula lucro e margem de um preco", () => {
    const r = avaliarPreco(10000, 5000, ml);
    expect(r.descontosCents).toBe(2000 + 900); // 20% + taxa fixa + embalagem
    expect(r.lucroCents).toBe(2100);
    expect(r.margemPct).toBe(21);
  });
  it("preco sugerido entrega pelo menos a margem alvo", () => {
    const p = sugerirPreco(5000, ml)!;
    expect(avaliarPreco(p, 5000, ml).margemPct).toBeGreaterThanOrEqual(20);
    expect(avaliarPreco(p - 1, 5000, ml).margemPct).toBeLessThan(20);
  });
  it("arredonda para terminar em ,90 sem cair abaixo da margem", () => {
    const p = sugerirPreco(5000, { ...ml, terminaEm: 90 })!;
    expect(p % 100).toBe(90);
    expect(avaliarPreco(p, 5000, { ...ml, terminaEm: 90 }).margemPct).toBeGreaterThanOrEqual(20);
  });
  it("impossivel quando as porcentagens passam de 100", () => {
    expect(sugerirPreco(1000, { ...ml, comissaoPct: 80 })).toBeNull();
  });
  it("classifica prejuizo e margem baixa", () => {
    expect(classificar(avaliarPreco(5000, 5000, ml), ml)).toBe("prejuizo");
    expect(classificar(avaliarPreco(8000, 5000, ml), ml)).toBe("abaixo_minimo");
    expect(classificar(avaliarPreco(9000, 5000, ml), ml)).toBe("abaixo_alvo");
    expect(classificar(avaliarPreco(10000, 5000, ml), ml)).toBe("ok");
  });
  it("preco zero nao divide por zero", () => {
    expect(avaliarPreco(0, 0, ml).margemPct).toBe(0);
  });
});
