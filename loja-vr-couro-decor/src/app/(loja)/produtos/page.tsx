import type { Metadata } from "next";
import Link from "next/link";
import { Container, Titulo } from "@/components/ui";
import { CartaoProduto } from "@/components/loja";
import { listarProdutosLoja } from "@/lib/loja/vitrine";
import { NOME } from "@/lib/site";

export const metadata: Metadata = { title: "Produtos", description: `Todas as peças da ${NOME}.` };
export const revalidate = 60;

export default async function Produtos({ searchParams }: { searchParams: Promise<{ categoria?: string; q?: string }> }) {
  const { categoria, q } = await searchParams;
  const { produtos, categorias } = await listarProdutosLoja({ categoria, busca: q });
  const chip = (ativo: boolean) => `tap inline-flex items-center rounded-full border-2 px-4 font-semibold ${ativo ? "border-fg bg-fg text-bg" : "border-line-strong hover:border-fg"}`;
  return (
    <Container className="py-10 md:py-14">
      <Titulo as="h1">Produtos</Titulo>
      <form role="search" className="mt-6 flex gap-3">
        <label htmlFor="busca" className="sr-only">Buscar produto</label>
        <input id="busca" name="q" defaultValue={q} placeholder="Buscar produto" className="tap w-full max-w-md rounded-[6px] border-2 border-line-strong bg-surface px-4 text-base" />
        {categoria && <input type="hidden" name="categoria" value={categoria} />}
        <button className="tap rounded-[6px] border-2 border-fg px-5 font-semibold hover:bg-fg hover:text-bg">Buscar</button>
      </form>
      {categorias.length > 0 && (
        <nav aria-label="Categorias" className="mt-5 flex flex-wrap gap-2">
          <Link href="/produtos" className={chip(!categoria)} aria-current={!categoria ? "page" : undefined}>Todas</Link>
          {categorias.map((c) => <Link key={c.slug} href={`/produtos?categoria=${c.slug}`} className={chip(categoria === c.slug)} aria-current={categoria === c.slug ? "page" : undefined}>{c.nome}</Link>)}
        </nav>
      )}
      {produtos.length === 0 ? (
        <p className="mt-10 rounded-[6px] border border-line bg-surface p-8 text-center text-muted">Nenhuma peça por aqui ainda. Volte em breve ou fale com a gente pelo WhatsApp.</p>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-4">{produtos.map((p) => <CartaoProduto key={p.id} p={p} />)}</ul>
      )}
    </Container>
  );
}
