/** Partes puras do Mercado Livre (sem rede): montar anuncio, ler pedido, conferir webhook. */

export const ML_AUTH = "https://auth.mercadolivre.com.br/authorization";
export const ML_API = "https://api.mercadolibre.com";

export function urlAutorizacao(clientId: string, redirectUri: string, state: string): string {
  const u = new URL(ML_AUTH);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", clientId);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("state", state);
  return u.toString();
}

export type VarianteParaAnuncio = {
  sku: string; titulo: string; atributos: Record<string, string>; descricao: string; precoCents: number; estoque: number; fotos: string[]; categoriaId: string; gtin?: string | null;
};

/** Titulo do ML: ate 60 letras. Junta nome do produto com cor/tamanho, cortando no limite sem quebrar palavra. */
export function tituloML(titulo: string, atributos: Record<string, string>): string {
  const extra = Object.values(atributos).filter(Boolean).join(" ");
  const cheio = `${titulo} ${extra}`.trim().replace(/\s+/g, " ");
  if (cheio.length <= 60) return cheio;
  const corte = cheio.slice(0, 60);
  return corte.slice(0, Math.max(corte.lastIndexOf(" "), 20)).trim();
}

/** Texto simples para a descricao (o ML nao aceita HTML na descricao). */
export function descricaoTexto(html: string): string {
  return html.replace(/<br\s*\/?>|<\/p>|<\/li>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim().slice(0, 5000);
}

export function montarItem(v: VarianteParaAnuncio) {
  if (!/^MLB\d+$/.test(v.categoriaId)) throw new Error("categoria_ml_invalida");
  if (v.precoCents <= 0) throw new Error("sem_preco");
  if (v.fotos.length === 0) throw new Error("sem_foto");
  const attrs: { id: string; value_name: string }[] = [{ id: "SELLER_SKU", value_name: v.sku }];
  if (v.gtin) attrs.push({ id: "GTIN", value_name: v.gtin });
  return {
    title: tituloML(v.titulo, v.atributos),
    category_id: v.categoriaId,
    price: v.precoCents / 100,
    currency_id: "BRL",
    available_quantity: Math.max(0, v.estoque),
    buying_mode: "buy_it_now",
    listing_type_id: "gold_special",
    condition: "new",
    pictures: v.fotos.slice(0, 12).map((source) => ({ source })),
    attributes: attrs,
  };
}

type PedidoML = {
  id: number | string; status?: string; paid_amount?: number; total_amount?: number; date_created?: string;
  buyer?: { nickname?: string; first_name?: string; last_name?: string; email?: string; phone?: { number?: string } };
  order_items?: { item?: { id?: string; title?: string; seller_sku?: string | null; seller_custom_field?: string | null }; quantity?: number; unit_price?: number }[];
  payments?: { status?: string }[];
  shipping?: { id?: number | null };
};

const cents = (n: number | undefined) => Math.round((n ?? 0) * 100);

/** Converte o pedido do ML no formato da funcao import_channel_order do banco. */
export function pedidoParaImportacao(p: PedidoML) {
  const itens = (p.order_items ?? []).map((i) => ({
    sku: String(i.item?.seller_sku ?? i.item?.seller_custom_field ?? "").trim(),
    qty: Math.max(1, Math.floor(i.quantity ?? 1)),
    unit_price_cents: cents(i.unit_price),
    title: i.item?.title ?? "Item",
  }));
  const pago = (p.payments ?? []).some((x) => x.status === "approved") || p.status === "paid";
  const nome = [p.buyer?.first_name, p.buyer?.last_name].filter(Boolean).join(" ") || p.buyer?.nickname || "Cliente Mercado Livre";
  return {
    status: p.status === "cancelled" ? "cancelado" : "a_separar",
    paid: pago,
    total_cents: cents(p.total_amount ?? p.paid_amount),
    shipping_cents: 0,
    buyer: { name: nome, email: p.buyer?.email ?? "", phone: p.buyer?.phone?.number ?? "" },
    items: itens,
  };
}

/** Notificacao do ML: so aceitamos a que vem do nosso app e do nosso vendedor. O conteudo NUNCA e usado como verdade: buscamos na API. */
export function notificacaoValida(corpo: unknown, esperado: { appId: string; userId: string }): { topico: string; recurso: string } | null {
  if (!corpo || typeof corpo !== "object") return null;
  const c = corpo as Record<string, unknown>;
  if (String(c.application_id ?? "") !== esperado.appId) return null;
  if (String(c.user_id ?? "") !== esperado.userId) return null;
  const topico = String(c.topic ?? "");
  const recurso = String(c.resource ?? "");
  if (!/^[a-z0-9_]{2,40}$/.test(topico) || !/^\/[A-Za-z0-9/_?=&.-]{1,120}$/.test(recurso)) return null;
  return { topico, recurso };
}
