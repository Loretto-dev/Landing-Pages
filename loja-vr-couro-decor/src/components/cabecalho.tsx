import Image from "next/image";
import Link from "next/link";
import { List, WhatsappLogo, X } from "@phosphor-icons/react/dist/ssr";
import { Container } from "./ui";
import { NOME, whatsappHref } from "@/lib/site";

const links = [
  { href: "/produtos", rotulo: "Produtos" },
  { href: "/#categorias", rotulo: "Categorias" },
  { href: "/#cuidados", rotulo: "Cuidados com o couro" },
  { href: "/#atendimento", rotulo: "Atendimento" },
  { href: "/carrinho", rotulo: "Carrinho" },
];

export function Cabecalho() {
  return (
    <header className="border-b border-line bg-bg/95">
      <Container className="flex h-[68px] items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3" aria-label={`${NOME}, página inicial`}>
          <Image src="/marca/selo-160.webp" alt="" width={44} height={49} priority className="h-[49px] w-[44px]" />
          <span className="font-display text-lg leading-none font-semibold tracking-wide whitespace-nowrap">{NOME}</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-7 lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="tap inline-flex items-center text-[0.95rem] font-medium text-muted transition-colors hover:text-fg">
              {l.rotulo}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener"
              className="tap hidden items-center gap-2 rounded-[6px] bg-accent px-4 text-[0.95rem] font-semibold whitespace-nowrap text-accent-fg hover:bg-accent-hover sm:inline-flex"
            >
              <WhatsappLogo size={20} weight="fill" aria-hidden /> Falar no WhatsApp
            </a>
          )}
          <details className="group relative lg:hidden">
            <summary className="tap flex cursor-pointer list-none items-center justify-center rounded-[6px] border-2 border-fg [&::-webkit-details-marker]:hidden" aria-label="Abrir menu">
              <List size={24} aria-hidden className="group-open:hidden" />
              <X size={24} aria-hidden className="hidden group-open:block" />
            </summary>
            <nav aria-label="Menu" className="absolute right-0 top-[52px] z-30 w-[min(86vw,320px)] rounded-[6px] border border-line bg-surface p-2 shadow-[0_18px_40px_-18px_rgb(43_24_16/0.45)]">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="tap flex items-center rounded px-4 py-3 text-base font-medium hover:bg-bg">
                  {l.rotulo}
                </Link>
              ))}
              {whatsappHref && (
                <a href={whatsappHref} target="_blank" rel="noopener" className="tap mt-1 flex items-center justify-center gap-2 rounded-[6px] bg-accent px-4 py-3 font-semibold text-accent-fg">
                  <WhatsappLogo size={20} weight="fill" aria-hidden /> Falar no WhatsApp
                </a>
              )}
            </nav>
          </details>
        </div>
      </Container>
    </header>
  );
}
