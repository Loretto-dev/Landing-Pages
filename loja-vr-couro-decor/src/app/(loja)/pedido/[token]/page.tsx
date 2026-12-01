import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoAcao, Container, Titulo } from "@/components/ui";
import { aviso, erroCaixa } from "@/components/campos";
import { formatarReais } from "@/lib/dinheiro";
import { carregarAjustes } from "@/lib/loja/ajustes";
import { pagamentoReal } from "@/lib/pagamento";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { cancelarPedido, pagarAgora, simularPagamento } from "./acoes";

export const metadata: Metadata = { title: "Seu pedido", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ROTULO: Record<string, string> = { aguardando_pagamento: "Aguardando pagamento", a_separar: "Pagamento confirmado: separando seu pedido", embalado: "Embalado", enviado: "Enviado", entregue: "Entregue", cancelado: "Cancelado", devolvido: "Devolvido", sem_estoque: "Pagamento confirmado. Estamos conferindo o estoque e já falamos com você." };

export default async function Pedido({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { token } = await params;
  const { erro } = await searchParams;
  if (!/^[0-9a-f]{32}$/.test(token)) notFound();
  const admin = criarClienteAdmin();
  if (!admin) notFound();
  const { data: o } = await admin.from("orders").select("order_number,status,payment_status,payment_method,subtotal_cents,shipping_cents,discount_cents,total_cents,tracking_code,shipping_service,placed_at,order_items(title,quantity,unit_price_cents)").eq("public_token", token).eq("channel_id", "loja").maybeSingle();
  if (!o) notFound();
  const a = await carregarAjustes();
  const pendente = o.status === "aguardando_pagamento" && o.payment_status === "pendente";
  const real = pagamentoReal() && !a.pagamento_simulado;
  return (
    <Container className="py-10 md:py-14">
      <Titulo as="h1">Pedido {o.order_number}</Titulo>
      <p role="status" className={`mt-4 ${o.status === "cancelado" ? erroCaixa : aviso}`}>{ROTULO[o.status] ?? o.status}</p>
      {erro === "pagamento" && <p role="alert" className={`mt-4 ${erroCaixa}`}>Não consegui abrir o pagamento agora. Seu pedido está guardado: tente de novo em instantes.</p>}

      {pendente && (
        <section className="mt-6 grid gap-3 rounded-[6px] border border-line bg-surface p-5" aria-labelledby="pagar">
          <h2 id="pagar" className="font-display text-xl font-semibold">Pagamento</h2>
          {real ? (
            <form action={pagarAgora}><input type="hidden" name="token" value={token} /><BotaoAcao type="submit">Pagar agora</BotaoAcao></form>
          ) : (
            <>
              <p className="font-medium">Loja em modo de teste: nenhum dinheiro é cobrado de verdade.</p>
              <form action={simularPagamento}><input type="hidden" name="token" value={token} /><BotaoAcao type="submit">Simular pagamento aprovado</BotaoAcao></form>
            </>
          )}
          <form action={cancelarPedido}><input type="hidden" name="token" value={token} /><button className="tap font-semibold text-danger underline">Cancelar este pedido</button></form>
          <p className="text-sm text-muted">Pedidos sem pagamento são cancelados sozinhos depois de 48 horas e o item volta ao estoque.</p>
        </section>
      )}

      <section className="mt-6 rounded-[6px] border border-line bg-surface p-5" aria-labelledby="itens">
        <h2 id="itens" className="font-display text-xl font-semibold">Itens</h2>
        <ul className="mt-3 grid gap-2">{(o.order_items as { title: string; quantity: number; unit_price_cents: number }[]).map((i) => <li key={i.title} className="flex justify-between gap-4"><span>{i.quantity}x {i.title}</span><span>{formatarReais(i.unit_price_cents * i.quantity)}</span></li>)}</ul>
        <dl className="mt-4 grid gap-1 border-t border-line pt-3">
          <div className="flex justify-between"><dt>Frete {o.shipping_service ? `(${o.shipping_service})` : ""}</dt><dd>{o.shipping_cents ? formatarReais(o.shipping_cents) : "Grátis"}</dd></div>
          {o.discount_cents > 0 && <div className="flex justify-between"><dt>Desconto</dt><dd>-{formatarReais(o.discount_cents)}</dd></div>}
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{formatarReais(o.total_cents)}</dd></div>
        </dl>
        {o.tracking_code && <p className="mt-4">Código de rastreio: <strong>{o.tracking_code}</strong></p>}
      </section>
      <p className="mt-6 text-sm text-muted">Guarde este endereço para acompanhar seu pedido. Enviamos o link também por e-mail.</p>
    </Container>
  );
}
