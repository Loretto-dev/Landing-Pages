import Image from "next/image";
import Link from "next/link";
import {
  Drop,
  EnvelopeSimple,
  InstagramLogo,
  MapPin,
  Sun,
  Thermometer,
  WhatsappLogo,
  Wind,
} from "@phosphor-icons/react/dist/ssr";
import { Cabecalho } from "@/components/cabecalho";
import { Rodape } from "@/components/rodape";
import { IconeCategoria, type NomeIcone } from "@/components/icons";
import { Botao, Container, Titulo } from "@/components/ui";
import { carregarVitrine } from "@/lib/catalogo";
import { NOME, SLOGAN, categoriasSugeridas, site, whatsappHref } from "@/lib/site";

export const revalidate = 60;

const cuidados = [
  { Icone: Sun, titulo: "Longe do sol forte", texto: "Sol direto e calor ressecam o couro e desbotam a cor." },
  { Icone: Drop, titulo: "Limpeza simples", texto: "Pano seco ou levemente úmido. Evite álcool e produtos fortes." },
  { Icone: Wind, titulo: "Se molhar, seque à sombra", texto: "Deixe secar naturalmente, sem secador e sem estufa." },
  { Icone: Thermometer, titulo: "Hidrate de vez em quando", texto: "Use um produto próprio para couro e teste antes num cantinho." },
];

export default async function Inicio() {
  const { categorias, produtos } = await carregarVitrine();
  const listaCategorias =
    categorias.length > 0
      ? categorias.map((c, i) => ({ slug: c.slug, nome: c.nome, icone: (categoriasSugeridas[i % categoriasSugeridas.length].icone) as NomeIcone }))
      : categoriasSugeridas.map((c) => ({ slug: c.slug, nome: c.nome, icone: c.icone as NomeIcone }));

  const temContato = Boolean(whatsappHref || site.email || site.instagram || site.cidadeUf);

  const dadosEstruturados = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: NOME,
    slogan: SLOGAN,
    url: site.url,
    logo: `${site.url}/marca/selo-900.webp`,
    image: `${site.url}/og.png`,
    ...(site.email && { email: site.email }),
    ...(site.whatsapp && { telephone: `+55${site.whatsapp.replace(/^55/, "")}` }),
    ...(site.cidadeUf && { areaServed: site.cidadeUf }),
    ...(site.instagram && { sameAs: [`https://www.instagram.com/${site.instagram}`] }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados) }} />
      <Cabecalho />
      <main>
        {/* Abertura */}
        <section className="overflow-hidden">
          <Container className="grid items-center gap-10 py-10 md:py-14 lg:min-h-[640px] lg:grid-cols-[1.08fr_0.92fr] lg:gap-16">
            <div>
              <h1 className="rise font-display text-[2.4rem] leading-[1.08] font-semibold tracking-normal text-balance sm:text-5xl lg:text-[3.6rem]" style={{ "--i": 0 } as React.CSSProperties}>
                Artigos de couro e decorações rústicas
              </h1>
              <p className="rise mt-6 max-w-[46ch] text-lg text-muted" style={{ "--i": 1 } as React.CSSProperties}>
                Cintos, carteiras, bolsas, selaria e peças de couro e madeira para a casa.
              </p>
              <div className="rise mt-8 flex flex-wrap gap-3" style={{ "--i": 2 } as React.CSSProperties}>
                <Botao href="/produtos">Ver produtos</Botao>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener"
                    className="tap inline-flex items-center justify-center gap-2 rounded-[6px] border-2 border-fg px-6 py-3 font-semibold leading-none whitespace-nowrap transition-colors hover:bg-fg hover:text-bg"
                  >
                    <WhatsappLogo size={20} weight="fill" aria-hidden /> Falar no WhatsApp
                  </a>
                )}
              </div>
            </div>

            <div className="rise relative mx-auto w-full max-w-[520px] lg:max-w-none" style={{ "--i": 2 } as React.CSSProperties}>
              <div className="leather stitch rounded-[6px] px-8 py-10 shadow-[0_30px_60px_-30px_rgb(43_24_16/0.6)] sm:px-12">
                <Image
                  src="/marca/selo-900.webp"
                  alt={`Selo da ${NOME}: cabeça de boi, monograma VR e a frase ${SLOGAN}`}
                  width={900}
                  height={1007}
                  priority
                  sizes="(min-width: 1024px) 460px, 90vw"
                  className="mx-auto h-auto w-full max-w-[420px]"
                />
              </div>
            </div>
          </Container>
        </section>

        {/* Categorias: mosaico assimetrico */}
        <section id="categorias" className="scroll-mt-4 py-14 md:py-20">
          <Container>
            <Titulo>Escolha por categoria</Titulo>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
              {listaCategorias.slice(0, 6).map((c, i, todas) => {
                const grande = i === 0;
                // Fecha a ultima linha sem deixar buraco: o ultimo bloco se estica se sobrar espaco.
                const sobraDesktop = (3 - ((todas.length + 3) % 3)) % 3;
                const ultimo = i === todas.length - 1 && !grande;
                const spanDesktop = ["md:col-span-1", "md:col-span-2", "md:col-span-3"][sobraDesktop];
                const esticar = ultimo ? `${(todas.length - 1) % 2 === 1 ? "col-span-2" : ""} ${spanDesktop}` : "";
                const tom = ["leather", "leather leather-2", "bg-surface border border-line", "leather leather-3", "bg-surface border border-line", "leather leather-2"][i];
                const claro = tom.startsWith("bg-surface");
                return (
                  <Link
                    key={c.slug}
                    href={`/produtos?categoria=${encodeURIComponent(c.slug)}`}
                    className={`group flex min-h-[132px] flex-col justify-between overflow-hidden rounded-[6px] p-5 transition-transform duration-300 ease-out hover:-translate-y-0.5 motion-reduce:transition-none ${tom} ${claro ? "text-fg" : "on-leather"} ${grande ? "col-span-2 min-h-[200px] md:row-span-2 md:min-h-[260px] md:p-8" : ""} ${esticar}`}
                  >
                    <IconeCategoria nome={c.icone} className={`${grande ? "size-14 md:size-20" : "size-9"} ${claro ? "text-price" : "text-accent"}`} />
                    <span className={`font-display font-semibold ${grande ? "text-2xl md:text-3xl" : "text-lg"}`}>{c.nome}</span>
                  </Link>
                );
              })}
            </div>
          </Container>
        </section>

        {/* Produtos */}
        <section id="produtos" className="scroll-mt-4 pb-14 md:pb-20">
          <Container>
            <Titulo>Peças em destaque</Titulo>
            {produtos.length > 0 ? (
              <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-4">
                {produtos.map((p) => (
                  <li key={p.id}>
                    <Link href={`/produtos/${p.slug}`} className="block">
                    <div className="aspect-square overflow-hidden rounded-[6px] border border-line bg-surface">
                      {p.capa ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.capa} alt={p.altCapa} loading="lazy" decoding="async" className="size-full object-cover" />
                      ) : (
                        <div className="leather grid size-full place-items-center">
                          <Image src="/marca/selo-160.webp" alt="" width={72} height={80} className="opacity-90" />
                        </div>
                      )}
                    </div>
                    <p className="mt-3 font-semibold leading-snug">{p.titulo}</p>
                    </Link>
                    {p.categoria && <p className="text-sm text-muted">{p.categoria}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="leather stitch mt-8 rounded-[6px] px-6 py-12 sm:px-12 md:py-16">
                <div className="mx-auto flex max-w-xl flex-col items-center text-center">
                  <Image src="/marca/selo-160.webp" alt="" width={72} height={80} />
                  <p className="font-display mt-5 text-2xl font-semibold text-balance md:text-3xl">O catálogo está sendo montado</p>
                  <p className="mt-3 text-on-leather-muted">As primeiras peças aparecem aqui assim que forem cadastradas. Quer ver o que já existe? Chame no WhatsApp.</p>
                  {whatsappHref && (
                    <a href={whatsappHref} target="_blank" rel="noopener" className="tap mt-6 inline-flex items-center justify-center gap-2 rounded-[6px] bg-accent px-6 py-3 font-semibold text-accent-fg hover:bg-accent-hover">
                      <WhatsappLogo size={20} weight="fill" aria-hidden /> Falar no WhatsApp
                    </a>
                  )}
                </div>
              </div>
            )}
          </Container>
        </section>

        {/* Cuidados com o couro */}
        <section id="cuidados" className="leather scroll-mt-4">
          <Container className="py-14 md:py-20">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
              <div>
                <Titulo>Como cuidar do seu couro</Titulo>
                <p className="mt-4 max-w-[40ch] text-on-leather-muted">Quatro cuidados simples fazem a peça durar muitos anos e ficar mais bonita com o tempo.</p>
              </div>
              <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
                {cuidados.map(({ Icone, titulo, texto }) => (
                  <li key={titulo} className="flex gap-4">
                    <Icone size={32} weight="regular" className="mt-0.5 shrink-0 text-accent" aria-hidden />
                    <div>
                      <h3 className="font-display text-lg font-semibold">{titulo}</h3>
                      <p className="mt-1 text-on-leather-muted">{texto}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </section>

        {/* Atendimento: so aparece com o que estiver configurado */}
        {temContato && (
          <section id="atendimento" className="scroll-mt-4 py-14 md:py-20">
            <Container>
              <Titulo>Fale com a gente</Titulo>
              <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {whatsappHref && (
                  <li>
                    <a href={whatsappHref} target="_blank" rel="noopener" className="tap flex h-full items-center gap-4 rounded-[6px] border border-line bg-surface p-5 transition-colors hover:border-line-strong">
                      <WhatsappLogo size={32} weight="fill" className="text-price" aria-hidden />
                      <span><span className="block font-semibold">WhatsApp</span><span className="text-sm text-muted">Resposta rápida</span></span>
                    </a>
                  </li>
                )}
                {site.instagram && (
                  <li>
                    <a href={`https://www.instagram.com/${site.instagram}`} target="_blank" rel="noopener" className="tap flex h-full items-center gap-4 rounded-[6px] border border-line bg-surface p-5 transition-colors hover:border-line-strong">
                      <InstagramLogo size={32} className="text-price" aria-hidden />
                      <span><span className="block font-semibold">Instagram</span><span className="text-sm text-muted">@{site.instagram}</span></span>
                    </a>
                  </li>
                )}
                {site.email && (
                  <li>
                    <a href={`mailto:${site.email}`} className="tap flex h-full items-center gap-4 rounded-[6px] border border-line bg-surface p-5 transition-colors hover:border-line-strong">
                      <EnvelopeSimple size={32} className="text-price" aria-hidden />
                      <span className="min-w-0"><span className="block font-semibold">E-mail</span><span className="block truncate text-sm text-muted">{site.email}</span></span>
                    </a>
                  </li>
                )}
                {site.cidadeUf && (
                  <li className="flex items-center gap-4 rounded-[6px] border border-line bg-surface p-5">
                    <MapPin size={32} className="text-price" aria-hidden />
                    <span><span className="block font-semibold">Atendemos</span><span className="text-sm text-muted">{site.cidadeUf}</span></span>
                  </li>
                )}
              </ul>
            </Container>
          </section>
        )}
      </main>
      <Rodape />
    </>
  );
}
