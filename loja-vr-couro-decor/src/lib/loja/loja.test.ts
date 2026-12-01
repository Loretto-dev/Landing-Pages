import { describe, expect, it } from "vitest";
import { adicionar, definirQtd, gravarCarrinho, lerCarrinho, MAX_QTD } from "./carrinho";
import { lerAjustes } from "./config";
import { calcularFrete, descontoPix, normalizarCep } from "./frete";
import { checkoutZ, cpfValido } from "./pedido";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("carrinho", () => {
  it("lê só o que é válido", () => {
    expect(lerCarrinho(undefined)).toEqual([]);
    expect(lerCarrinho("lixo")).toEqual([]);
    expect(lerCarrinho(JSON.stringify([{ v: "x", q: 1 }, { v: A, q: 0 }, { v: A, q: 2.5 }, { v: A, q: 2 }, { v: A, q: 3 }]))).toEqual([{ v: A, q: 5 }]);
    expect(lerCarrinho(JSON.stringify([{ v: A, q: 999 }]))[0].q).toBe(MAX_QTD);
    expect(lerCarrinho("x".repeat(5000))).toEqual([]);
  });
  it("adiciona, soma e remove", () => {
    let c = adicionar([], A);
    c = adicionar(c, A, 2);
    c = adicionar(c, B);
    expect(c).toEqual([{ v: A, q: 3 }, { v: B, q: 1 }]);
    expect(definirQtd(c, A, 0)).toEqual([{ v: B, q: 1 }]);
    expect(definirQtd(c, B, 4)[1].q).toBe(4);
    expect(adicionar(c, "nao-e-uuid")).toEqual(c);
    expect(lerCarrinho(gravarCarrinho(c))).toEqual(c);
  });
});

describe("frete e desconto", () => {
  const a = lerAjustes({});
  it("CEP", () => {
    expect(normalizarCep("01001-000")).toBe("01001000");
    expect(normalizarCep("123")).toBeNull();
    expect(normalizarCep("00000000")).toBeNull();
  });
  it("valor fixo, grátis acima do mínimo e retirada", () => {
    expect(calcularFrete("01001000", 5000, a)[0].precoCents).toBe(2500);
    const b = lerAjustes({ frete_gratis_acima_cents: 20000, retirada_ativa: true });
    expect(calcularFrete("01001000", 20000, b).map((o) => o.precoCents)).toEqual([0, 0]);
    expect(calcularFrete("01001000", 19999, b)[0].precoCents).toBe(2500);
    expect(calcularFrete("abc", 1, a)).toEqual([]);
  });
  it("ajustes inválidos voltam ao padrão seguro", () => {
    expect(lerAjustes({ frete_fixo_cents: -5 }).frete_fixo_cents).toBe(2500);
    expect(lerAjustes(null).pagamento_simulado).toBe(true);
  });
  it("desconto do Pix arredonda para baixo", () => {
    expect(descontoPix(10000, 5)).toBe(500);
    expect(descontoPix(9999, 5)).toBe(499);
    expect(descontoPix(10000, 0)).toBe(0);
  });
});

describe("checkout", () => {
  const ok = { nome: "Maria Silva", email: " Maria@Ex.com ", telefone: "(11) 99999-9999", cpf: "529.982.247-25", cep: "01001-000", rua: "Rua A", numero: "10", bairro: "Centro", cidade: "São Paulo", uf: "sp", entrega: "padrao", pagamento: "pix", aceite: "on" };
  it("CPF", () => { expect(cpfValido("529.982.247-25")).toBe(true); expect(cpfValido("111.111.111-11")).toBe(false); expect(cpfValido("529.982.247-24")).toBe(false); });
  it("aceita dados corretos e normaliza", () => {
    const r = checkoutZ.parse(ok);
    expect(r.email).toBe("maria@ex.com");
    expect(r.uf).toBe("SP");
  });
  it("recusa dados ruins", () => {
    for (const mudar of [{ cpf: "123" }, { email: "x" }, { telefone: "123" }, { uf: "São" }, { aceite: undefined }, { pagamento: "dinheiro" }, { nome: "A" }]) {
      expect(checkoutZ.safeParse({ ...ok, ...mudar }).success).toBe(false);
    }
  });
});
