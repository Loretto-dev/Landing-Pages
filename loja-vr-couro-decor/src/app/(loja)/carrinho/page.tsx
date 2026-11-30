import type { Metadata } from "next";
import Link from "next/link";
import { Botao, BotaoAcao, Container, Titulo } from "@/components/ui";
import { Preco } from "@/components/loja";
import { erroCaixa } from "@/components/campos";
import { formatarReais } from "@/lib/dinheiro";
import { carrinhoAtual } from "@/lib/loja/cookie";
import { linhasDoCarrinho, precoEfetivo } from "@/lib/loja/vitrine";
import { mudarQuantidade } from "./acoes";

export const metadata: Metadata = { title: "Carrinho", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Carrinho() {
  const linhas = await linhasDoCarrinho(await carrinhoAtual());
  const subtotal = linhas.reduce((n, l) => n + l.subtotalCents, 0);
  const comProblema = linhas.some((l) => l.problema);
  return (
    <Container className="py-10 md:py-14">
      <Titulo as="h1">Seu carrinho</Titulo>
      {linhas.length === 0 ? (
        <div className="mt-8 rounded-[6px] border border-line bg-surface p-8 text-center">
          <p className="font-semibold">Seu carrinho está vazio.</p>
          <div className="mt-4 flex justify-center"><Botao href="/produtos">Ver produtos</Botao></div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
          <ul className="grid gap-4">
            {linhas.map((l) => (
              <li key={l.variante.id} className="grid gap-3 rounded-[6px] border border-line bg-surface p-4 sm:grid-cols-[96px_1fr_auto]">
                <div className="size-24 overflow-hidden rounded-[4px] bg-bg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {l.foto && <img src={l.foto.url} alt={l.foto.alt} className="size-full object-cover" />}
                </div>
                <div>
                  <Link href={`/produtos/${l.slug}`} className="font-semibold underline-offset-2 hover:underline">{l.titulo}</Link>
                  <p className="mt-1"><Preco cents={precoEfetivo(l.variante)} promoDe={l.variante.promoCents != null ? l.variante.precoCents : null} /></p>
                  {l.problema && <p role="alert" className="mt-2 font-medium text-danger">{l.problema}</p>}
                </div>
                <form action={mudarQuantidade} className="flex items-center gap-2 sm:flex-col sm:items-end">
                  <input type="hidden" name="variante" value={l.variante.id} />
                  <label htmlFor={`q-${l.variante.id}`} className="text-sm text-muted">Quantidade</label>
                  <input id={`q-${l.variante.id}`} name="qtd" type="number" min={0} max={20} defaultValue={l.qtd} className="tap w-20 rounded-[6px] border-2 border-line-strong bg-bg px-3 text-center" />
                  <button className="tap rounded-[6px] border-2 border-line-strong px-4 font-semibold hover:bg-fg hover:text-bg">Atualizar</button>
                  <button name="remover" value="1" className="tap font-semibold text-danger underline">Remover</button>
                </form>
              </li>
            ))}
          </ul>
          <aside className="h-fit rounded-[6px] border border-line bg-surface p-5">
            <h2 className="font-display text-xl font-semibold">Resumo</h2>
            <p className="mt-4 flex justify-between"><span>Subtotal</span><strong>{formatarReais(subtotal)}</strong></p>
            <p className="mt-1 text-sm text-muted">O frete é calculado no próximo passo.</p>
            {comProblema && <p role="alert" className={`mt-4 ${erroCaixa}`}>Ajuste os itens marcados antes de continuar.</p>}
            <div className="mt-5 grid">
              {comProblema ? <BotaoAcao type="button" disabled>Finalizar compra</BotaoAcao> : <Botao href="/checkout">Finalizar compra</Botao>}
            </div>
          </aside>
        </div>
      )}
    </Container>
  );
}
