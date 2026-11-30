import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const MP = "https://api.mercadopago.com";
const reais = (c: number) => Math.round(c) / 100;

export function pagamentoReal(): boolean {
  return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN);
}

export type PedidoParaCobrar = { id: string; numero: string; token: string; totalCents: number; email: string; metodo: "pix" | "cartao" | "boleto" };

/** Cria o link de pagamento no Mercado Pago (Checkout Pro). Nunca recebe nem guarda dados de cartao. */
export async function criarLinkMercadoPago(p: PedidoParaCobrar, siteUrl: string): Promise<{ url: string }> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN!;
  const excluidos = { pix: ["credit_card", "debit_card", "ticket", "atm"], cartao: ["ticket", "atm", "bank_transfer"], boleto: ["credit_card", "debit_card", "atm", "bank_transfer"] }[p.metodo];
  const volta = `${siteUrl}/pedido/${p.token}`;
  const r = await fetch(`${MP}/checkout/preferences`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-idempotency-key": p.id },
    body: JSON.stringify({
      items: [{ id: p.numero, title: `Pedido ${p.numero}`, quantity: 1, currency_id: "BRL", unit_price: reais(p.totalCents) }],
      payer: { email: p.email },
      external_reference: p.id,
      notification_url: `${siteUrl}/api/webhooks/mercadopago`,
      back_urls: { success: volta, pending: volta, failure: volta },
      auto_return: "approved",
      payment_methods: { excluded_payment_types: excluidos.map((id) => ({ id })) },
      statement_descriptor: "VR COURO",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`mercadopago_preferencia_${r.status}`);
  const j = (await r.json()) as { init_point?: string; sandbox_init_point?: string };
  const url = token.startsWith("TEST-") ? (j.sandbox_init_point ?? j.init_point) : j.init_point;
  if (!url || !/^https:\/\/([a-z0-9-]+\.)*mercadopago\.[a-z.]+\//i.test(url)) throw new Error("mercadopago_url_invalida");
  return { url };
}

export type PagamentoMP = { id: string; status: string; externalReference: string | null; amountCents: number; metodo: string | null };

/** Confirma o pagamento direto na API do Mercado Pago: nunca confiamos so no que chegou no webhook. */
export async function buscarPagamentoMP(id: string): Promise<PagamentoMP> {
  if (!/^\d{3,20}$/.test(id)) throw new Error("id_pagamento_invalido");
  const r = await fetch(`${MP}/v1/payments/${id}`, { headers: { authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}` }, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`mercadopago_pagamento_${r.status}`);
  const j = (await r.json()) as { id: number | string; status: string; external_reference?: string | null; transaction_amount: number; payment_type_id?: string };
  return { id: String(j.id), status: j.status, externalReference: j.external_reference ?? null, amountCents: Math.round(j.transaction_amount * 100), metodo: j.payment_type_id ?? null };
}

/** Confere a assinatura x-signature do webhook (HMAC-SHA256 com o segredo do painel do Mercado Pago). */
export function assinaturaValida(args: { assinatura: string | null; requestId: string | null; dataId: string | null; segredo: string | undefined }): boolean {
  const { assinatura, requestId, dataId, segredo } = args;
  if (!segredo || !assinatura || !dataId) return false;
  const partes = Object.fromEntries(assinatura.split(",").map((x) => x.trim().split("=", 2) as [string, string]));
  const ts = partes.ts, v1 = partes.v1;
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  const idMsg = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifesto = `id:${idMsg};${requestId ? `request-id:${requestId};` : ""}ts:${ts};`;
  const esperado = createHmac("sha256", segredo).update(manifesto).digest();
  const recebido = Buffer.from(v1, "hex");
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}
