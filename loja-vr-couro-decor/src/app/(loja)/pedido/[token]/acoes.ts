"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { emailDoPedido } from "@/lib/email";
import { carregarAjustes } from "@/lib/loja/ajustes";
import { criarLinkMercadoPago, pagamentoReal } from "@/lib/pagamento";
import { site } from "@/lib/site";
import { criarClienteAdmin } from "@/lib/supabase/admin";

const TOKEN = /^[0-9a-f]{32}$/;

async function pedidoPorToken(token: string) {
  if (!TOKEN.test(token)) redirect("/");
  const admin = criarClienteAdmin();
  if (!admin) redirect("/");
  const { data } = await admin.from("orders").select("id,order_number,status,payment_status,total_cents,payment_method,customers(email)").eq("public_token", token).eq("channel_id", "loja").maybeSingle();
  if (!data) redirect("/");
  return { admin, o: data };
}

/** So existe enquanto a loja esta em modo de teste: aprova o pagamento sem cobrar nada. */
export async function simularPagamento(dados: FormData) {
  const token = String(dados.get("token") ?? "");
  const { admin, o } = await pedidoPorToken(token);
  const a = await carregarAjustes();
  if (!a.pagamento_simulado) redirect(`/pedido/${token}`);
  const { data } = await admin.rpc("confirm_order_payment", { p_order: o.id, p_provider: "simulacao", p_provider_id: `sim-${randomUUID()}`, p_method: o.payment_method ?? "pix", p_amount: o.total_cents, p_raw: { simulado: true } });
  if (data === "confirmado" || data === "pago_sem_estoque") await emailDoPedido(o.id, "pago");
  redirect(`/pedido/${token}`);
}

export async function cancelarPedido(dados: FormData) {
  const token = String(dados.get("token") ?? "");
  const { admin, o } = await pedidoPorToken(token);
  await admin.rpc("cancel_unpaid_order", { p_order: o.id, p_reason: "Cancelado pelo cliente." });
  redirect(`/pedido/${token}`);
}

export async function pagarAgora(dados: FormData) {
  const token = String(dados.get("token") ?? "");
  const { o } = await pedidoPorToken(token);
  const a = await carregarAjustes();
  if (o.payment_status !== "pendente" || o.status !== "aguardando_pagamento" || !pagamentoReal() || a.pagamento_simulado) redirect(`/pedido/${token}`);
  const email = (o.customers as unknown as { email: string } | null)?.email ?? "";
  let url = "";
  try {
    url = (await criarLinkMercadoPago({ id: o.id, numero: o.order_number ?? "", token, totalCents: o.total_cents, email, metodo: (o.payment_method as "pix" | "cartao" | "boleto") ?? "pix" }, site.url.replace(/\/$/, ""))).url;
  } catch {
    redirect(`/pedido/${token}?erro=pagamento`);
  }
  redirect(url);
}
