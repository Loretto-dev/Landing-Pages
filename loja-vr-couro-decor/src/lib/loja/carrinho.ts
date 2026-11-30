export type ItemCarrinho = { v: string; q: number };
export const COOKIE_CARRINHO = "carrinho";
export const MAX_ITENS = 30;
export const MAX_QTD = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O carrinho e so uma lista de (variacao, quantidade). Preco e estoque sao sempre conferidos no servidor. */
export function lerCarrinho(bruto: string | undefined | null): ItemCarrinho[] {
  if (!bruto || bruto.length > 4000) return [];
  try {
    const dados = JSON.parse(bruto) as unknown;
    if (!Array.isArray(dados)) return [];
    const vistos = new Map<string, number>();
    for (const d of dados) {
      if (!d || typeof d !== "object") continue;
      const { v, q } = d as { v?: unknown; q?: unknown };
      if (typeof v !== "string" || !UUID.test(v) || typeof q !== "number" || !Number.isInteger(q) || q < 1) continue;
      vistos.set(v.toLowerCase(), Math.min(MAX_QTD, (vistos.get(v.toLowerCase()) ?? 0) + q));
    }
    return [...vistos].slice(0, MAX_ITENS).map(([v, q]) => ({ v, q }));
  } catch {
    return [];
  }
}

export function gravarCarrinho(itens: ItemCarrinho[]): string {
  return JSON.stringify(itens);
}

export function adicionar(itens: ItemCarrinho[], variante: string, qtd = 1): ItemCarrinho[] {
  if (!UUID.test(variante)) return itens;
  const v = variante.toLowerCase();
  const existe = itens.find((i) => i.v === v);
  if (existe) return itens.map((i) => (i.v === v ? { v, q: Math.min(MAX_QTD, i.q + qtd) } : i));
  return itens.length >= MAX_ITENS ? itens : [...itens, { v, q: Math.min(MAX_QTD, Math.max(1, qtd)) }];
}

export function definirQtd(itens: ItemCarrinho[], variante: string, qtd: number): ItemCarrinho[] {
  const v = variante.toLowerCase();
  if (!Number.isInteger(qtd) || qtd <= 0) return itens.filter((i) => i.v !== v);
  return itens.map((i) => (i.v === v ? { v, q: Math.min(MAX_QTD, qtd) } : i));
}
