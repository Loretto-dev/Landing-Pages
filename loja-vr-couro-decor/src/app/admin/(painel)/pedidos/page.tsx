import Link from "next/link";
import { Titulo } from "@/components/ui";
import { campo } from "@/components/campos";
import { exigirEquipe } from "@/lib/admin-auth";
import { formatarReais } from "@/lib/dinheiro";
import { criarClienteServidor } from "@/lib/supabase/server";

export const ROTULO_STATUS: Record<string, string> = { aguardando_pagamento: "Aguardando pagamento", a_separar: "A separar", embalado: "Embalado", enviado: "Enviado", entregue: "Entregue", cancelado: "Cancelado", devolvido: "Devolvido", sem_estoque: "Sem estoque (resolver)" };
const CANAL: Record<string, string> = { loja: "Loja", mercadolivre: "Mercado Livre", shopee: "Shopee" };

export default async function Pedidos({ searchParams }: { searchParams: Promise<{ status?: string; ok?: string }> }) {
  await exigirEquipe();
  const { status = "", ok } = await searchParams;
  const supabase = (await criarClienteServidor())!;
  let q = supabase.from("orders").select("id,order_number,channel_id,channel_order_id,status,payment_status,total_cents,needs_manual_review,placed_at,customers(name)").order("placed_at", { ascending: false }).limit(200);
  if (status && ROTULO_STATUS[status]) q = q.eq("status", status);
  const { data } = await q;
  return (
    <div className="grid gap-6">
      <Titulo as="h1">Pedidos</Titulo>
      {ok && <p role="status" className="rounded-[6px] border-2 border-ok px-4 py-3 font-medium">{ok}</p>}
      <form className="flex gap-3" role="search">
        <label htmlFor="st" className="sr-only">Situação</label>
        <select id="st" name="status" defaultValue={status} className={`${campo} max-w-xs`}><option value="">Todos</option>{Object.entries(ROTULO_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="tap rounded-[6px] border-2 border-fg px-5 font-semibold hover:bg-fg hover:text-bg">Filtrar</button>
      </form>
      {(data ?? []).length === 0 ? <p className="rounded-[6px] border border-line bg-surface p-8 text-center text-muted">Nenhum pedido ainda.</p> : (
        <ul className="grid gap-3">
          {(data ?? []).map((o) => (
            <li key={o.id}>
              <Link href={`/admin/pedidos/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-line bg-surface p-4 hover:border-line-strong">
                <div>
                  <p className="font-semibold">{o.order_number ?? o.channel_order_id} <span className="font-normal text-muted">· {CANAL[o.channel_id] ?? o.channel_id}</span></p>
                  <p className="text-muted">{(o.customers as unknown as { name: string } | null)?.name ?? "Cliente"} · {new Date(o.placed_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatarReais(o.total_cents)}</p>
                  <p className="flex flex-wrap justify-end gap-2 text-sm font-semibold"><span className="rounded border border-line-strong px-2">{ROTULO_STATUS[o.status] ?? o.status}</span>{o.needs_manual_review && <span className="rounded border-2 border-danger px-2 text-danger">Revisar</span>}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
