import { z } from "zod";

/** Ajustes da loja guardados em channels.settings (canal "loja"). Tudo opcional: o dono muda no painel. */
export const ajustesZ = z.object({
  frete_fixo_cents: z.number().int().min(0).max(100_000).default(2500),
  frete_gratis_acima_cents: z.number().int().min(0).max(10_000_000).nullable().default(null),
  prazo_dias: z.number().int().min(1).max(60).default(7),
  retirada_ativa: z.boolean().default(false),
  desconto_pix_pct: z.number().min(0).max(30).default(0),
  pagamento_simulado: z.boolean().default(true),
});
export type Ajustes = z.infer<typeof ajustesZ>;

export function lerAjustes(settings: unknown): Ajustes {
  const base = settings && typeof settings === "object" ? settings : {};
  const r = ajustesZ.safeParse(base);
  return r.success ? r.data : ajustesZ.parse({});
}
