import { randomUUID } from "node:crypto";
import Link from "next/link";
import { BotaoAcao, Titulo } from "@/components/ui";
import { aviso, campo, erroCaixa } from "@/components/campos";
import { exigirEquipe } from "@/lib/admin-auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ajustarEstoque } from "./acoes";

const tipoMov: Record<string, string> = { entrada: "Entrada", venda: "Venda", devolucao: "Devolução", ajuste: "Ajuste", reserva: "Reserva", liberacao_reserva: "Reserva liberada" };

export default async function Estoque({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; q?: string }> }) {
  await exigirEquipe();
  const { ok, erro, q = "" } = await searchParams;
  const supabase = (await criarClienteServidor())!;
  const { data: vars } = await supabase
    .from("variants")
    .select("id,sku,attributes,product_id,products(id,title,status,fulfillment,low_stock_threshold),inventory_items(on_hand,reserved)")
    .eq("active", true)
    .order("sku")
    .limit(500);
  const { data: movs } = await supabase
    .from("inventory_movements")
    .select("id,kind,on_hand_delta,reserved_delta,reason,created_at,variants(sku)")
    .order("id", { ascending: false })
    .limit(30);

  const busca = q.trim().toLowerCase();
  const linhas = (vars ?? [])
    .map((v) => {
      const p = v.products as unknown as { id: string; title: string; status: string; fulfillment: string; low_stock_threshold: number } | null;
      const it = (v.inventory_items ?? []) as { on_hand: number; reserved: number }[];
      const noLocal = it.reduce((n, x) => n + x.on_hand, 0);
      const res = it.reduce((n, x) => n + x.reserved, 0);
      return { id: v.id, sku: v.sku, attrs: Object.values((v.attributes ?? {}) as Record<string, string>).join(" / "), p, noLocal, res, disp: noLocal - res };
    })
    .filter((l) => l.p && l.p.status !== "arquivado")
    .filter((l) => !busca || l.sku.toLowerCase().includes(busca) || l.p!.title.toLowerCase().includes(busca));
  const baixos = linhas.filter((l) => l.p!.fulfillment !== "sob_encomenda" && l.p!.status === "ativo" && l.disp <= l.p!.low_stock_threshold);

  return (
    <div className="grid gap-8">
      <div>
        <Titulo as="h1">Estoque</Titulo>
        <p className="mt-2 text-muted">Um estoque só para a loja e os marketplaces. Todo ajuste fica registrado com quem fez e o motivo.</p>
      </div>
      {ok && <p role="status" className={aviso}>{ok}</p>}
      {erro && <p role="alert" className={erroCaixa}>{erro}</p>}

      {baixos.length > 0 && (
        <section aria-labelledby="baixos" className="rounded-[6px] border-2 border-danger p-4">
          <h2 id="baixos" className="font-display text-xl font-semibold text-danger">Estoque baixo ({baixos.length})</h2>
          <ul className="mt-2 grid gap-1">
            {baixos.map((b) => <li key={b.id}><span className="font-semibold">{b.p!.title}</span> {b.attrs && `(${b.attrs})`} · {b.sku} · restam <strong>{b.disp}</strong></li>)}
          </ul>
        </section>
      )}

      <form role="search" className="flex gap-3">
        <div className="grid flex-1 gap-1"><label htmlFor="q" className="sr-only">Buscar por nome ou SKU</label><input id="q" name="q" defaultValue={q} placeholder="Buscar por nome ou SKU" className={campo} /></div>
        <BotaoAcao type="submit" variante="secundario">Buscar</BotaoAcao>
      </form>

      {linhas.length === 0 ? (
        <p className="rounded-[6px] border border-line bg-surface p-6 text-muted">Nenhuma variação encontrada. <Link href="/admin/produtos/novo" className="font-semibold underline">Cadastre um produto</Link> para ver o estoque aqui.</p>
      ) : (
        <ul className="grid gap-3">
          {linhas.map((l) => (
            <li key={l.id} className="rounded-[6px] border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <Link href={`/admin/produtos/${l.p!.id}`} className="font-semibold underline">{l.p!.title}</Link>
                  <p className="text-muted">{l.attrs || "Produto simples"} · {l.sku}</p>
                  {l.p!.fulfillment === "sob_encomenda" && <p className="text-sm font-semibold">Sob encomenda: não baixa estoque.</p>}
                </div>
                <dl className="flex gap-6 text-center">
                  <div><dt className="text-sm text-muted">No estoque</dt><dd className="text-2xl font-semibold">{l.noLocal}</dd></div>
                  <div><dt className="text-sm text-muted">Reservado</dt><dd className="text-2xl font-semibold">{l.res}</dd></div>
                  <div><dt className="text-sm text-muted">Disponível</dt><dd className={`text-2xl font-semibold ${l.disp <= l.p!.low_stock_threshold && l.p!.fulfillment !== "sob_encomenda" ? "text-danger" : ""}`}>{l.disp}</dd></div>
                </dl>
              </div>
              <details className="mt-3">
                <summary className="tap inline-flex cursor-pointer items-center rounded-[6px] border-2 border-line-strong px-4 font-semibold">Ajustar estoque</summary>
                <form action={ajustarEstoque} className="mt-3 grid gap-3 sm:grid-cols-[180px_120px_1fr_auto] sm:items-end">
                  <input type="hidden" name="variante" value={l.id} />
                  <input type="hidden" name="chave" value={randomUUID()} />
                  <div className="grid gap-1"><label htmlFor={`t-${l.id}`} className="text-sm">O que aconteceu</label>
                    <select id={`t-${l.id}`} name="tipo" className={campo} defaultValue="entrada">
                      <option value="entrada">Chegou mercadoria (somar)</option><option value="saida">Perda ou quebra (tirar)</option><option value="contagem">Contei e a quantidade é...</option>
                    </select></div>
                  <div className="grid gap-1"><label htmlFor={`q-${l.id}`} className="text-sm">Quantidade</label><input id={`q-${l.id}`} name="qtd" inputMode="numeric" required className={campo} /></div>
                  <div className="grid gap-1"><label htmlFor={`m-${l.id}`} className="text-sm">Motivo (obrigatório)</label><input id={`m-${l.id}`} name="motivo" required minLength={3} maxLength={200} className={campo} placeholder="Ex.: Chegou lote do fornecedor" /></div>
                  <BotaoAcao type="submit">Confirmar</BotaoAcao>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="hist">
        <h2 id="hist" className="font-display text-xl font-semibold">Últimos movimentos</h2>
        {(movs ?? []).length === 0 ? <p className="mt-2 text-muted">Ainda não há movimentos.</p> : (
          <ul className="mt-3 grid gap-2">
            {(movs ?? []).map((m) => {
              const sku = (m.variants as unknown as { sku: string } | null)?.sku ?? "";
              const d = m.on_hand_delta || m.reserved_delta;
              return (
                <li key={m.id} className="flex flex-wrap justify-between gap-2 rounded-[6px] border border-line px-4 py-2">
                  <span><strong>{tipoMov[m.kind] ?? m.kind}</strong> · {sku} · {d > 0 ? `+${d}` : d}{m.reason ? ` · ${m.reason}` : ""}</span>
                  <time dateTime={m.created_at} className="text-muted">{new Date(m.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</time>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
