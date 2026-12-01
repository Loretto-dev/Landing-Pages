import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { BotaoAcao, Titulo } from "@/components/ui";
import { aviso, caixa, campo, erroCaixa } from "@/components/campos";
import { exigirEquipe } from "@/lib/admin-auth";
import { formatarReais } from "@/lib/dinheiro";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ROTULO_STATUS } from "../page";
import { mudarStatus } from "./acoes";

const PROXIMOS: Record<string, [string, string][]> = { a_separar: [["embalado", "Marcar como embalado"]], embalado: [["enviado", "Marcar como enviado"]], enviado: [["entregue", "Marcar como entregue"]], sem_estoque: [["a_separar", "Estoque resolvido: voltar para separar"]] };

export default async function Pedido({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await exigirEquipe();
  const { id } = await params;
  const { ok, erro } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = (await criarClienteServidor())!;
  const { data: o } = await supabase.from("orders").select("*, customers(name,email,phone,document), order_items(sku,title,quantity,unit_price_cents,cost_cents)").eq("id", id).maybeSingle();
  if (!o) notFound();
  const { data: pgs } = await supabase.from("payments").select("provider,method,status,amount_cents,created_at").eq("order_id", id).order("created_at");
  const c = o.customers as unknown as { name: string; email: string; phone: string; document: string } | null;
  const a = (o.shipping_address ?? {}) as Record<string, string>;
  const itens = o.order_items as { sku: string; title: string; quantity: number; unit_price_cents: number; cost_cents: number }[];
  const lucro = o.total_cents - o.shipping_cents - itens.reduce((n, i) => n + i.cost_cents * i.quantity, 0);
  const acoes = PROXIMOS[o.status] ?? [];
  return (
    <div className="grid gap-6">
      <Link href="/admin/pedidos" className="inline-flex items-center gap-2 font-semibold underline"><ArrowLeft aria-hidden /> Pedidos</Link>
      <Titulo as="h1">Pedido {o.order_number ?? o.channel_order_id}</Titulo>
      {ok && <p role="status" className={aviso}>{ok}</p>}
      {erro && <p role="alert" className={erroCaixa}>{erro}</p>}
      {o.needs_manual_review && <p role="alert" className={erroCaixa}>Este pedido precisa de revisão (valor diferente, falta de estoque ou estorno). Veja as observações abaixo e confira no Mercado Pago.</p>}

      <section className={`${caixa} grid gap-2`}>
        <p><strong>Situação:</strong> {ROTULO_STATUS[o.status] ?? o.status} · pagamento {o.payment_status}</p>
        {o.tracking_code && <p><strong>Rastreio:</strong> {o.tracking_code}</p>}
        {acoes.length > 0 && o.payment_status === "pago" && (
          <form action={mudarStatus} className="mt-2 flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={o.id} />
            {o.status === "embalado" && <div className="grid gap-1"><label htmlFor="rastreio" className="text-sm">Código de rastreio</label><input id="rastreio" name="rastreio" className={campo} maxLength={40} /></div>}
            {acoes.map(([novo, rotulo]) => <BotaoAcao key={novo} type="submit" name="novo" value={novo}>{rotulo}</BotaoAcao>)}
          </form>
        )}
        {o.payment_status !== "pago" && <p className="text-sm text-muted">O pedido só avança depois do pagamento confirmado. Estornos e cancelamentos de pedido pago são feitos no Mercado Pago.</p>}
      </section>

      <section className={`${caixa} grid gap-2`} aria-labelledby="cli">
        <h2 id="cli" className="font-display text-xl font-semibold">Cliente e entrega</h2>
        <p>{c?.name} · {c?.email} · {c?.phone}</p>
        <p>CPF: {c?.document}</p>
        <p>{a.retirada ? "Retirada com o vendedor." : `${a.rua}, ${a.numero}${a.complemento ? ` ${a.complemento}` : ""} · ${a.bairro} · ${a.cidade}/${a.uf} · CEP ${a.cep}`}</p>
        <p className="text-muted">Entrega: {o.shipping_service ?? "-"}</p>
      </section>

      <section className={`${caixa} grid gap-3`} aria-labelledby="its">
        <h2 id="its" className="font-display text-xl font-semibold">Itens</h2>
        <ul className="grid gap-1">{itens.map((i) => <li key={i.sku} className="flex justify-between gap-4"><span>{i.quantity}x {i.title} <span className="text-muted">({i.sku})</span></span><span>{formatarReais(i.unit_price_cents * i.quantity)}</span></li>)}</ul>
        <dl className="grid gap-1 border-t border-line pt-3">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatarReais(o.subtotal_cents)}</dd></div>
          <div className="flex justify-between"><dt>Frete</dt><dd>{formatarReais(o.shipping_cents)}</dd></div>
          {o.discount_cents > 0 && <div className="flex justify-between"><dt>Desconto</dt><dd>-{formatarReais(o.discount_cents)}</dd></div>}
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{formatarReais(o.total_cents)}</dd></div>
          <div className="flex justify-between text-muted"><dt>Sobra estimada (sem taxas do Mercado Pago)</dt><dd>{formatarReais(lucro)}</dd></div>
        </dl>
      </section>

      {(pgs ?? []).length > 0 && (
        <section className={`${caixa} grid gap-2`} aria-labelledby="pg">
          <h2 id="pg" className="font-display text-xl font-semibold">Pagamentos</h2>
          <ul>{(pgs ?? []).map((p, i) => <li key={i}>{p.provider === "simulacao" ? "Teste (simulação)" : "Mercado Pago"} · {p.method ?? "-"} · {p.status} · {formatarReais(p.amount_cents)}</li>)}</ul>
        </section>
      )}
      {o.notes && <section className={`${caixa}`}><h2 className="font-display text-xl font-semibold">Observações</h2><p className="mt-2 whitespace-pre-line text-muted">{o.notes}</p></section>}
    </div>
  );
}
