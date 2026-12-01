"use server";

import { redirect } from "next/navigation";
import { emailDoPedido } from "@/lib/email";
import { criarLinkMercadoPago, pagamentoReal } from "@/lib/pagamento";
import { calcularFrete, descontoPix } from "@/lib/loja/frete";
import { carregarAjustes } from "@/lib/loja/ajustes";
import { carrinhoAtual, salvarCarrinho } from "@/lib/loja/cookie";
import { checkoutZ } from "@/lib/loja/pedido";
import { linhasDoCarrinho } from "@/lib/loja/vitrine";
import { site } from "@/lib/site";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export type EstadoCheckout = { erro?: string };

export async function finalizarCompra(_: EstadoCheckout, dados: FormData): Promise<EstadoCheckout> {
  if (String(dados.get("website") ?? "") !== "") return { erro: "Não foi possível concluir." }; // campo-isca para robos
  const lido = checkoutZ.safeParse(Object.fromEntries(dados));
  if (!lido.success) return { erro: lido.error.issues[0]?.message ?? "Confira os dados." };
  const d = lido.data;

  const itens = await carrinhoAtual();
  const linhas = await linhasDoCarrinho(itens);
  if (linhas.length === 0) return { erro: "Seu carrinho está vazio." };
  const problema = linhas.find((l) => l.problema);
  if (problema) return { erro: `${problema.titulo}: ${problema.problema}` };

  const ajustes = await carregarAjustes();
  const subtotal = linhas.reduce((n, l) => n + l.subtotalCents, 0);
  const opcao = calcularFrete(d.cep, subtotal, ajustes).find((o) => o.id === d.entrega);
  if (!opcao) return { erro: "Essa forma de entrega não está disponível." };
  const desconto = d.pagamento === "pix" ? descontoPix(subtotal, ajustes.desconto_pix_pct) : 0;

  const admin = criarClienteAdmin();
  if (!admin) return { erro: "A loja ainda não está pronta para vender. Fale com a gente pelo WhatsApp." };

  // Trava simples contra quem "segura" o estoque com pedidos que nunca paga.
  const { count } = await admin.from("orders").select("id, customers!inner(email)", { count: "exact", head: true }).eq("channel_id", "loja").eq("status", "aguardando_pagamento").eq("customers.email", d.email);
  if ((count ?? 0) >= 3) return { erro: "Você já tem 3 pedidos aguardando pagamento. Pague ou cancele um deles para continuar." };

  const { data, error } = await admin.rpc("create_store_order", {
    p: {
      customer: { name: d.nome, email: d.email, phone: d.telefone.replace(/\D/g, ""), document: d.cpf.replace(/\D/g, ""), marketing_consent: d.novidades === "on" },
      address: opcao.id === "retirada" ? { retirada: true, cep: d.cep.replace(/\D/g, "") } : { cep: d.cep.replace(/\D/g, ""), rua: d.rua, numero: d.numero, complemento: d.complemento, bairro: d.bairro, cidade: d.cidade, uf: d.uf },
      payment_method: d.pagamento, shipping_service: opcao.nome, shipping_cents: opcao.precoCents, discount_cents: desconto,
      items: linhas.map((l) => ({ variant_id: l.variante.id, qty: l.qtd })),
    },
  });
  if (error || !data?.[0]) {
    if (error?.message.includes("sem_estoque")) return { erro: "Acabou o estoque de um dos itens enquanto você comprava. Volte ao carrinho e confira." };
    if (error?.message.includes("indisponivel")) return { erro: "Um dos itens saiu da loja. Volte ao carrinho e confira." };
    return { erro: "Não consegui registrar o pedido. Tente de novo em instantes." };
  }
  const pedido = data[0] as { o_id: string; o_token: string; o_number: string; o_total: number };
  await salvarCarrinho([]);
  void emailDoPedido(pedido.o_id, "recebido");

  const real = pagamentoReal() && !ajustes.pagamento_simulado;
  let destino = `/pedido/${pedido.o_token}`;
  if (real) {
    try {
      const { url } = await criarLinkMercadoPago({ id: pedido.o_id, numero: pedido.o_number, token: pedido.o_token, totalCents: pedido.o_total, email: d.email, metodo: d.pagamento }, site.url.replace(/\/$/, ""));
      await admin.from("payments").insert({ order_id: pedido.o_id, provider: "mercadopago", method: d.pagamento, status: "pendente", amount_cents: pedido.o_total });
      destino = url;
    } catch {
      destino = `/pedido/${pedido.o_token}?erro=pagamento`;
    }
  } else {
    await admin.from("payments").insert({ order_id: pedido.o_id, provider: "simulacao", method: d.pagamento, status: "pendente", amount_cents: pedido.o_total });
  }
  redirect(destino);
}
