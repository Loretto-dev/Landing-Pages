import Image from "next/image";
import { Container } from "./ui";
import { NOME, SLOGAN, site } from "@/lib/site";

export function Rodape() {
  const ano = new Date().getFullYear();
  return (
    <footer className="leather on-leather">
      <Container className="py-12 md:py-16">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="flex items-center gap-5">
            <Image src="/marca/selo-160.webp" alt="" width={72} height={80} className="h-20 w-[72px]" />
            <div>
              <p className="font-display text-xl font-semibold tracking-wide">{NOME}</p>
              <p className="mt-1 text-[0.95rem] text-on-leather-muted">{SLOGAN}</p>
            </div>
          </div>
          <dl className="grid gap-1 text-[0.95rem] text-on-leather-muted md:text-right">
            {site.cidadeUf && (
              <div>
                <dt className="sr-only">Cidade</dt>
                <dd>{site.cidadeUf}</dd>
              </div>
            )}
            {site.cnpj && (
              <div>
                <dt className="inline">CNPJ </dt>
                <dd className="inline">{site.cnpj}</dd>
              </div>
            )}
          </dl>
        </div>
        <hr className="stitch-line my-8" />
        <p className="text-sm text-on-leather-muted">
          © {ano} {NOME}. Todos os direitos reservados.
        </p>
      </Container>
    </footer>
  );
}
