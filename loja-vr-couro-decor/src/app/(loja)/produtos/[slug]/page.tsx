import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotaoAcao, Container, Titulo } from "@/components/ui";
import { Preco } from "@/components/loja";
import { erroCaixa } from "@/components/campos";
import { limparDescricao } from "@/lib/catalogo/html";
import { paraTextoPuro } from "@/lib/catalogo/html";
import { obterProdutoLoja, precoEfetivo } from "@/lib/loja/vitrine";
import { site, whatsappLink, mensagemProduto } from "@/lib/site";
import { adicionarAoCarrinho } from "../../carrinho/acoes";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await obterProdutoLoja((await params).slug);
  if (!r) return { title: "Produto não encontrado" };
  return { title: r.produto.titulo, description: paraTextoPuro(r.produto.descricaoHtml).slice(0, 155) || undefined, openGraph: r.produto.capa ? { images: [r.produto.capa.url] } : undefined };
}

export default async function PaginaProduto({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { slug } = await params;
  const { erro } = await searchParams;
  const r = await obterProdutoLoja(slug);
  if (!r) notFound();
  const { produto: p, variantes, fotos } = r;
  const unica = variantes.length === 1 && Object.keys(variantes[0].atributos).length === 0;
  const zap = whatsappLink(site.whatsapp, mensagemProduto(p.titulo));
  const ld = { "@context": "https://schema.org", "@type": "Product", name: p.titulo, image: fotos.map((f) => f.url), description: paraTextoPuro(p.descricaoHtml).slice(0, 500), offers: { "@type": "AggregateOffer", priceCurrency: "BRL", lowPrice: ((p.deCents ?? 0) / 100).toFixed(2), offerCount: variantes.length, availability: variantes.some((v) => v.disponivel > 0) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } };
  return (
    <Container className="py-10 md:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <nav aria-label="Você está em" className="text-sm text-muted">
        <Link href="/produtos" className="underline">Produtos</Link>
        {p.categoria && <> / <Link href={`/produtos?categoria=${p.categoria.slug}`} className="underline">{p.categoria.nome}</Link></>}
      </nav>
      <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="grid gap-3">
          {fotos.length > 0 ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fotos[0].url} alt={fotos[0].alt} className="aspect-square w-full rounded-[6px] border border-line bg-surface object-cover" />
              {fotos.length > 1 && (
                <ul className="grid grid-cols-4 gap-3">
                  {fotos.slice(1, 9).map((f) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <li key={f.url}><img src={f.url} alt={f.alt} loading="lazy" className="aspect-square w-full rounded-[4px] border border-line object-cover" /></li>
                  ))}
                </ul>
              )}
            </>
          ) : <div className="leather aspect-square rounded-[6px]" />}
        </div>
        <div>
          <Titulo as="h1">{p.titulo}</Titulo>
          <p className="mt-3 text-2xl"><Preco cents={p.deCents ?? 0} /></p>
          {variantes.length > 1 && <p className="text-sm text-muted">O preço pode mudar conforme a opção.</p>}

          <form action={adicionarAoCarrinho} className="mt-6 grid gap-5">
            <input type="hidden" name="slug" value={p.slug} />
            {unica ? (
              <input type="hidden" name="variante" value={variantes[0].id} />
            ) : (
              <fieldset className="grid gap-2">
                <legend className="font-semibold">Escolha uma opção</legend>
                {variantes.map((v, i) => {
                  const esgotado = v.disponivel <= 0;
                  const nome = Object.values(v.atributos).join(" / ");
                  return (
                    <label key={v.id} className={`tap flex cursor-pointer items-center justify-between gap-3 rounded-[6px] border-2 px-4 py-3 has-[:checked]:border-fg has-[:checked]:bg-surface ${esgotado ? "border-line opacity-60" : "border-line-strong"}`}>
                      <span className="flex items-center gap-3">
                        <input type="radio" name="variante" value={v.id} disabled={esgotado} required defaultChecked={!esgotado && variantes.findIndex((x) => x.disponivel > 0) === i} className="size-5" />
                        <span className="font-medium">{nome}</span>
                      </span>
                      <span className="text-sm">{esgotado ? "Esgotado" : <Preco cents={precoEfetivo(v)} />}</span>
                    </label>
                  );
                })}
              </fieldset>
            )}
            {erro && <p role="alert" className={erroCaixa}>{erro}</p>}
            {variantes.every((v) => v.disponivel <= 0) ? (
              <p className="font-semibold">Esgotado no momento.</p>
            ) : (
              <BotaoAcao type="submit">Adicionar ao carrinho</BotaoAcao>
            )}
            {p.sobEncomenda && <p className="text-sm text-muted">Peça feita sob encomenda{p.prazoDias ? `, prazo de produção de ${p.prazoDias} dia(s)` : ""}.</p>}
          </form>

          {zap && <a href={zap} target="_blank" rel="noopener" className="tap mt-4 inline-flex items-center font-semibold underline">Tirar dúvidas no WhatsApp</a>}

          {p.descricaoHtml && <div className="mt-8 space-y-3 [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal" dangerouslySetInnerHTML={{ __html: limparDescricao(p.descricaoHtml) }} />}
          <dl className="mt-6 grid gap-2">
            {p.material && <div><dt className="inline font-semibold">Material: </dt><dd className="inline">{p.material}</dd></div>}
            {p.cuidados && <div><dt className="inline font-semibold">Cuidados: </dt><dd className="inline">{p.cuidados}</dd></div>}
          </dl>
        </div>
      </div>
    </Container>
  );
}
