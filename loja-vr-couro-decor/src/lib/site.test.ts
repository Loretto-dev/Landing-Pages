import { describe, expect, it } from "vitest";
import { mensagemProduto, onlyDigits, whatsappLink } from "./site";

describe("whatsappLink", () => {
  it("monta o link com 55 na frente", () => {
    expect(whatsappLink("(11) 99999-0000")).toBe("https://wa.me/5511999990000");
  });
  it("aceita numero que ja tem 55", () => {
    expect(whatsappLink("+55 11 99999-0000")).toBe("https://wa.me/5511999990000");
  });
  it("aceita fixo de 10 digitos", () => {
    expect(whatsappLink("1133334444")).toBe("https://wa.me/551133334444");
  });
  it("codifica a mensagem", () => {
    expect(whatsappLink("11999990000", "Olá! Quero o cinto (SKU A-1)")).toBe(
      "https://wa.me/5511999990000?text=Ol%C3%A1!%20Quero%20o%20cinto%20(SKU%20A-1)",
    );
  });
  it("devolve null quando vazio ou invalido", () => {
    expect(whatsappLink("")).toBeNull();
    expect(whatsappLink("123")).toBeNull();
  });
});

describe("mensagemProduto", () => {
  it("inclui o SKU quando existe", () => {
    expect(mensagemProduto("Cinto Rústico", "CINTO-1")).toBe("Olá! Quero saber mais sobre Cinto Rústico (SKU CINTO-1).");
  });
  it("funciona sem SKU", () => {
    expect(mensagemProduto("Cinto Rústico")).toBe("Olá! Quero saber mais sobre Cinto Rústico.");
  });
});

describe("onlyDigits", () => {
  it("tira tudo que nao e numero", () => expect(onlyDigits("(11) 9-9999")).toBe("1199999"));
});
