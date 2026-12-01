import type { Ajustes } from "./config";

export type OpcaoFrete = { id: "padrao" | "retirada"; nome: string; prazoDias: number; precoCents: number };

export function normalizarCep(texto: string): string | null {
  const d = texto.replace(/\D/g, "");
  return d.length === 8 && !/^0{8}$/.test(d) ? d : null;
}

/**
 * Frete SIMULADO: valor fixo configuravel no painel. Quando o Melhor Envio for conectado, esta funcao
 * passa a consultar a cotacao real com peso e medidas; a tela de checkout nao muda.
 */
export function calcularFrete(cep: string, subtotalCents: number, a: Ajustes): OpcaoFrete[] {
  if (!normalizarCep(cep)) return [];
  const gratis = a.frete_gratis_acima_cents != null && subtotalCents >= a.frete_gratis_acima_cents;
  const opcoes: OpcaoFrete[] = [{ id: "padrao", nome: gratis ? "Entrega (frete grátis)" : "Entrega", prazoDias: a.prazo_dias, precoCents: gratis ? 0 : a.frete_fixo_cents }];
  if (a.retirada_ativa) opcoes.push({ id: "retirada", nome: "Retirar com o vendedor", prazoDias: 1, precoCents: 0 });
  return opcoes;
}

/** Desconto do Pix em centavos, arredondado para baixo (nunca em favor do cliente por arredondamento). */
export function descontoPix(subtotalCents: number, pct: number): number {
  return Math.floor((subtotalCents * Math.round(pct * 100)) / 10000);
}
