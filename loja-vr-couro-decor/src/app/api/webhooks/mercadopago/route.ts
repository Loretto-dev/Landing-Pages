import { NextResponse } from "next/server";
import { emailDoPedido } from "@/lib/email";
import { assinaturaValida, buscarPagamentoMP } from "@/lib/pagamento";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Webhook do Mercado Pago. Ordem: 1) confere a assinatura, 2) grava o evento, 3) consulta o pagamento
 * direto na API do Mercado Pago, 4) confirma o pedido (funcao idempotente do banco).
 * Se algo falha depois de gravar, responde 500 e o Mercado Pago tenta de novo; o evento fica registrado.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const dataId = url.searchParams.get("data.id");
  const ok = assinaturaValida({ assinatura: req.headers.get("x-signature"), requestId: req.headers.get("x-request-id"), dataId, segredo: process.env.MERCADOPAGO_WEBHOOK_SECRET });
  if (!ok) return NextResponse.json({ erro: "assinatura" }, { status: 401 });

  const admin = criarClienteAdmin();
  if (!admin) return NextResponse.json({ erro: "servidor nao configurado" }, { status: 503 });
  const corpo = (await req.json().catch(() => ({}))) as { type?: string; action?: string };
  const topico = String(corpo.type ?? url.searchParams.get("type") ?? "desconhecido").slice(0, 40);
  if (topico !== "payment") return NextResponse.json({ ok: true, ignorado: topico });

  const ts = (req.headers.get("x-signature") ?? "").match(/ts=(\d+)/)?.[1] ?? "";
  const chave = `payment:${dataId}:${ts}`;
  let { data: ev } = await admin.from("webhook_events").select("id,status").eq("channel_id", "loja").eq("external_event_id", chave).maybeSingle();
  if (ev?.status === "processado") return NextResponse.json({ ok: true, repetido: true });
  if (!ev) {
    const { data: novo, error: e1 } = await admin.from("webhook_events").insert({ channel_id: "loja", topic: "payment", external_event_id: chave, payload: { type: topico, action: corpo.action ?? null, data_id: dataId } }).select("id,status").single();
    if (e1 || !novo) return NextResponse.json({ erro: "nao gravou" }, { status: 500 });
    ev = novo;
  } else {
    await admin.from("webhook_events").update({ attempts: 1, status: "processando" }).eq("id", ev.id);
  }

  try {
    const pg = await buscarPagamentoMP(dataId!);
    if (!pg.externalReference || !UUID.test(pg.externalReference)) throw new Error("sem_referencia");
    if (pg.status === "approved") {
      const { data, error } = await admin.rpc("confirm_order_payment", { p_order: pg.externalReference, p_provider: "mercadopago", p_provider_id: pg.id, p_method: pg.metodo === "bank_transfer" ? "pix" : pg.metodo === "ticket" ? "boleto" : "cartao", p_amount: pg.amountCents, p_raw: { status: pg.status } });
      if (error) throw new Error("confirmar_falhou");
      if (data === "confirmado" || data === "pago_sem_estoque") await emailDoPedido(pg.externalReference, "pago");
    } else if (["rejected", "cancelled"].includes(pg.status)) {
      await admin.from("payments").upsert({ order_id: pg.externalReference, provider: "mercadopago", provider_payment_id: pg.id, status: pg.status === "rejected" ? "recusado" : "cancelado", amount_cents: pg.amountCents, updated_at: new Date().toISOString() }, { onConflict: "provider,provider_payment_id" });
    } else if (["refunded", "charged_back"].includes(pg.status)) {
      await admin.from("orders").update({ payment_status: "estornado", needs_manual_review: true }).eq("id", pg.externalReference);
      await admin.from("payments").update({ status: "estornado", updated_at: new Date().toISOString() }).eq("provider", "mercadopago").eq("provider_payment_id", pg.id);
    }
    await admin.from("webhook_events").update({ status: "processado", processed_at: new Date().toISOString() }).eq("id", ev!.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    await admin.from("webhook_events").update({ status: "falhou", last_error: e instanceof Error ? e.message.slice(0, 200) : "erro" }).eq("id", ev!.id);
    return NextResponse.json({ erro: "processamento" }, { status: 500 });
  }
}
