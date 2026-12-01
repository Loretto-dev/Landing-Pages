import { describe, expect, it } from "vitest";
import { descricaoTexto, montarItem, notificacaoValida, pedidoParaImportacao, tituloML, urlAutorizacao } from "./ml";

describe("mercado livre", () => {
  it("titulo respeita 60 letras sem cortar palavra", () => {
    const t = tituloML("Bolsa de couro legitimo feita a mao artesanal estilo rustico", { cor: "Caramelo", tam: "Grande" });
    expect(t.length).toBeLessThanOrEqual(60);
    expect(t.endsWith(" ")).toBe(false);
  });
  it("monta item e recusa dados ruins", () => {
    const base = { sku: "BL-1", titulo: "Bolsa", atributos: { cor: "Preta" }, descricao: "", precoCents: 15990, estoque: 3, fotos: ["https://x/a.jpg"], categoriaId: "MLB1234" };
    const i = montarItem(base);
    expect(i.price).toBe(159.9);
    expect(i.attributes[0]).toEqual({ id: "SELLER_SKU", value_name: "BL-1" });
    expect(() => montarItem({ ...base, categoriaId: "x" })).toThrow("categoria_ml_invalida");
    expect(() => montarItem({ ...base, fotos: [] })).toThrow("sem_foto");
    expect(() => montarItem({ ...base, precoCents: 0 })).toThrow("sem_preco");
  });
  it("descricao vira texto simples", () => expect(descricaoTexto("<p>Oi &amp; tchau</p><ul><li>a</li></ul>")).toBe("Oi & tchau\na"));
  it("converte pedido em reais para centavos", () => {
    const r = pedidoParaImportacao({ id: 1, status: "paid", total_amount: 199.9, buyer: { first_name: "Ana", last_name: "Souza" }, order_items: [{ item: { seller_sku: " bl-1 ", title: "Bolsa" }, quantity: 2, unit_price: 99.95 }], payments: [{ status: "approved" }] });
    expect(r).toMatchObject({ paid: true, total_cents: 19990, status: "a_separar" });
    expect(r.items[0]).toMatchObject({ qty: 2, unit_price_cents: 9995 });
    expect(r.buyer.name).toBe("Ana Souza");
  });
  it("pedido cancelado", () => expect(pedidoParaImportacao({ id: 2, status: "cancelled", order_items: [] }).status).toBe("cancelado"));
  it("notificacao so do nosso app e vendedor", () => {
    const e = { appId: "111", userId: "222" };
    expect(notificacaoValida({ application_id: 111, user_id: 222, topic: "orders_v2", resource: "/orders/123" }, e)).toEqual({ topico: "orders_v2", recurso: "/orders/123" });
    expect(notificacaoValida({ application_id: 999, user_id: 222, topic: "orders_v2", resource: "/orders/1" }, e)).toBeNull();
    expect(notificacaoValida({ application_id: 111, user_id: 333, topic: "orders_v2", resource: "/orders/1" }, e)).toBeNull();
    expect(notificacaoValida({ application_id: 111, user_id: 222, topic: "orders_v2", resource: "https://evil.com/x" }, e)).toBeNull();
    expect(notificacaoValida(null, e)).toBeNull();
  });
  it("url de autorizacao leva o state", () => expect(urlAutorizacao("1", "https://l.com/cb", "abc")).toContain("state=abc"));
});
