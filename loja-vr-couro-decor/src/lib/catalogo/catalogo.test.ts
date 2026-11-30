import { describe, expect, it } from "vitest";
import { abreviar, gerarVariacoes, normalizarSku, skuBase, SKU_VALIDO } from "./sku";
import { limparDescricao, paraTextoPuro } from "./html";
import { lerCsv, modeloCsv } from "./csv";
import { podeImportar, validarPlanilha } from "./importacao";
import { ipPrivado, validarUrlImagem } from "./urls";

describe("sku", () => {
  it("base e abreviação", () => {
    expect(skuBase("Cinto Rústico de Couro")).toBe("CINT-RUS");
    expect(skuBase("!!!")).toBe("PROD");
    expect(abreviar("Caramelo")).toBe("CAR");
    expect(abreviar("42")).toBe("42");
  });
  it("gera combinações com SKUs únicos e válidos", () => {
    const v = gerarVariacoes("Cinto Rústico", [{ nome: "Cor", valores: ["Caramelo", "Café", "Caramelo"] }, { nome: "Tamanho", valores: ["M", "G"] }]);
    expect(v).toHaveLength(4);
    expect(new Set(v.map((x) => x.sku)).size).toBe(4);
    for (const x of v) expect(SKU_VALIDO.test(x.sku)).toBe(true);
  });
  it("evita colisão de abreviações", () => {
    const v = gerarVariacoes("Bolsa", [{ nome: "Cor", valores: ["Caramelo", "Caramba"] }]);
    expect(new Set(v.map((x) => x.sku)).size).toBe(2);
  });
  it("recusa explosão de variações", () => {
    const muitos = Array.from({ length: 15 }, (_, i) => `v${i}`);
    expect(() => gerarVariacoes("X", [{ nome: "a", valores: muitos }, { nome: "b", valores: muitos }])).toThrow(/máximo/);
  });
  it("normaliza", () => expect(normalizarSku(" ab-1 ")).toBe("AB-1"));
});

describe("html", () => {
  it("remove script, atributos e eventos", () => {
    const s = limparDescricao('<p onclick="x()">Oi <script>alert(1)</script><a href="javascript:x">l</a><strong>ok</strong></p>');
    expect(s).not.toMatch(/script|onclick|href|alert\(1\)<\/script>/);
    expect(s).toContain("<strong>ok</strong>");
  });
  it("texto puro", () => expect(paraTextoPuro("<p>A &amp; B</p><ul><li>x</li></ul>")).toContain("A & B"));
});

describe("csv", () => {
  it("lê aspas, ; , BOM e CRLF", () => {
    expect(lerCsv('﻿a;b\r\n"x;y";"he said ""hi"""\r\n')).toEqual([["a", "b"], ["x;y", 'he said "hi"']]);
    expect(lerCsv("a,b\n1,2\n\n")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("o modelo passa na própria validação", () => {
    const p = validarPlanilha(lerCsv(modeloCsv()), []);
    expect(p.erros).toEqual([]);
    expect(p.produtos).toHaveLength(1);
    expect(p.produtos[0].variacoes).toHaveLength(2);
    expect(p.categoriasNovas).toEqual(["Cintos"]);
    expect(podeImportar(p)).toBe(true);
  });
});

describe("importação", () => {
  const cab = "produto;sku;custo;estoque;gtin;fotos_urls;categoria";
  const v = (...l: string[]) => validarPlanilha(lerCsv([cab, ...l].join("\n")), ["Bolsas"]);
  it("aponta linha com problema", () => {
    const p = v("Carteira;cart-1;abc;1;;;", "Carteira;CART-1;10;-2;;;", "Ca;X;1;1;;;");
    expect([...new Set(p.erros.map((e) => e.linha))].sort()).toEqual([2, 3, 4]);
    expect(podeImportar(p)).toBe(false);
  });
  it("SKU repetido", () => {
    const p = v("Carteira;CART-1;10;1;;;", "Carteira;CART-1;10;1;;;");
    expect(p.erros[0].mensagem).toMatch(/repetido/);
  });
  it("reaproveita categoria existente sem diferenciar maiúsculas", () => {
    const p = v("Bolsa Grande;BOL-1;10;1;;;bolsas");
    expect(p.produtos[0].categoria).toBe("Bolsas");
    expect(p.categoriasNovas).toEqual([]);
  });
  it("só aceita fotos https e gtin numérico", () => {
    expect(v("Carteira;CART-1;10;1;;http://x.com/a.jpg;").erros).toHaveLength(1);
    expect(v("Carteira;CART-1;10;1;12ab;;").erros).toHaveLength(1);
  });
  it("planilha sem colunas obrigatórias ou vazia", () => {
    expect(validarPlanilha([["nome"]], []).erros[0].mensagem).toMatch(/Faltam/);
    expect(validarPlanilha([], []).erros).toHaveLength(1);
  });
});

describe("urls (SSRF)", () => {
  it.each(["127.0.0.1", "10.0.0.5", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "lixo"])("%s é interno", (ip) => expect(ipPrivado(ip)).toBe(true));
  it.each(["8.8.8.8", "1.1.1.1", "2606:4700::1111"])("%s é público", (ip) => expect(ipPrivado(ip)).toBe(false));
  it.each(["http://x.com/a.jpg", "https://u:p@x.com/a", "https://x.com:8443/a", "https://localhost/a", "https://127.0.0.1/a", "https://[::1]/a", "https://api.internal/a", "nada"])("recusa %s", (u) => expect(validarUrlImagem(u).ok).toBe(false));
  it("aceita https público", () => expect(validarUrlImagem("https://cdn.exemplo.com/a.jpg").ok).toBe(true));
});

import { htmlParaTexto, textoParaHtml } from "./html";
describe("descrição em texto simples", () => {
  it("vai e volta", () => {
    const t = "Cinto de couro.\nFivela de metal.\n\n- Largura 4 cm\n- Couro legítimo";
    const h = textoParaHtml(t);
    expect(h).toBe("<p>Cinto de couro.<br>Fivela de metal.</p><ul><li>Largura 4 cm</li><li>Couro legítimo</li></ul>");
    expect(htmlParaTexto(h)).toBe(t);
  });
  it("escapa HTML digitado", () => {
    expect(limparDescricao(textoParaHtml("<script>alert(1)</script> & oi"))).not.toContain("<script");
    expect(htmlParaTexto(textoParaHtml("a < b & c"))).toBe("a < b & c");
  });
});

describe("podeImportar", () => {
  it("coluna desconhecida é só aviso, mas outro erro bloqueia", () => {
    const ok = validarPlanilha(lerCsv("produto;sku;extra\nCarteira;CART-1;x"), []);
    expect(ok.erros).toHaveLength(1);
    expect(podeImportar(ok)).toBe(true);
    const ruim = validarPlanilha(lerCsv("produto;sku\nCarteira;x"), []);
    expect(podeImportar(ruim)).toBe(false);
  });
});
