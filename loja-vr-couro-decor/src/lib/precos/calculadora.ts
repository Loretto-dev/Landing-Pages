/** Calculadora de preco por canal. Tudo em centavos inteiros; percentuais em % (ex.: 14 = 14%). */
export type Regra = {
  comissaoPct: number;
  taxaFixaCents: number;
  impostoPct: number;
  embalagemCents: number;
  freteSubsidiadoCents: number;
  margemAlvoPct: number;
  margemMinimaPct: number;
  /** Final do preco em centavos (90 = termina em ,90). null = sem arredondar. */
  terminaEm: number | null;
};

export type Resultado = {
  precoCents: number;
  /** O que sobra depois de comissao, taxa, imposto, embalagem e frete, menos o custo. */
  lucroCents: number;
  /** Lucro sobre o preco, em %. */
  margemPct: number;
  /** Quanto o canal e o governo levam, em centavos. */
  descontosCents: number;
};

const arred = (n: number) => Math.round(n);

/** Lucro e margem de um preco ja definido. */
export function avaliarPreco(precoCents: number, custoCents: number, r: Regra): Resultado {
  const variavel = arred((precoCents * (r.comissaoPct + r.impostoPct)) / 100);
  const fixos = r.taxaFixaCents + r.embalagemCents + r.freteSubsidiadoCents;
  const descontosCents = variavel + fixos;
  const lucroCents = precoCents - descontosCents - custoCents;
  const margemPct = precoCents > 0 ? Math.round((lucroCents / precoCents) * 10000) / 100 : 0;
  return { precoCents, lucroCents, margemPct, descontosCents };
}

/**
 * Preco que entrega a margem desejada. Devolve null se for impossivel
 * (comissao + imposto + margem somam 100% ou mais).
 */
export function sugerirPreco(custoCents: number, r: Regra, margemPct = r.margemAlvoPct): number | null {
  const parteVariavel = (r.comissaoPct + r.impostoPct + margemPct) / 100;
  if (parteVariavel >= 1 || custoCents < 0) return null;
  const base = (custoCents + r.taxaFixaCents + r.embalagemCents + r.freteSubsidiadoCents) / (1 - parteVariavel);
  let p = Math.ceil(base);
  if (r.terminaEm != null) {
    // sobe para o proximo valor que termina em ,NN (nunca abaixo da margem pedida)
    const reais = Math.floor(p / 100);
    p = reais * 100 + r.terminaEm;
    if (p < base) p += 100;
  }
  return p;
}

export type Alerta = "ok" | "abaixo_alvo" | "abaixo_minimo" | "prejuizo";

export function classificar(res: Resultado, r: Regra): Alerta {
  if (res.lucroCents < 0) return "prejuizo";
  if (res.margemPct < r.margemMinimaPct) return "abaixo_minimo";
  if (res.margemPct < r.margemAlvoPct) return "abaixo_alvo";
  return "ok";
}

export const rotuloAlerta: Record<Alerta, string> = {
  ok: "Margem boa",
  abaixo_alvo: "Abaixo da meta",
  abaixo_minimo: "Abaixo do mínimo",
  prejuizo: "Prejuízo",
};

/** Linha do banco (price_rules) para Regra. */
export function regraDoBanco(l: {
  commission_pct: number | string; fixed_fee_cents: number; tax_pct: number | string; packaging_cents: number;
  subsidized_shipping_cents: number; target_margin_pct: number | string; min_margin_pct: number | string; rounding_ending_cents: number | null;
}): Regra {
  return {
    comissaoPct: Number(l.commission_pct), taxaFixaCents: l.fixed_fee_cents, impostoPct: Number(l.tax_pct),
    embalagemCents: l.packaging_cents, freteSubsidiadoCents: l.subsidized_shipping_cents,
    margemAlvoPct: Number(l.target_margin_pct), margemMinimaPct: Number(l.min_margin_pct), terminaEm: l.rounding_ending_cents,
  };
}
