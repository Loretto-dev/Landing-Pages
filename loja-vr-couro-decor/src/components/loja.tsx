import { MarcaEtiqueta } from "./marca";
import Link from "next/link";
import { formatarReais } from "@/lib/dinheiro";
import type { ProdutoLoja } from "@/lib/loja/vitrine";

export function Preco({ cents, promoDe }: { cents: number; promoDe?: number | null }) {
  return (
    <span className="text-price font-semibold">
      {promoDe != null && promoDe > cents && <s className="mr-2 font-normal text-muted">{formatarReais(promoDe)}</s>}
      {formatarReais(cents)}
    </span>
  );
}

export function CartaoProduto({ p }: { p: ProdutoLoja }) {
  return (
    <li>
      <Link href={`/produtos/${p.slug}`} className="group block">
        <div className="aspect-square overflow-hidden rounded-[6px] border border-line bg-surface">
          {p.capa ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.capa.url} alt={p.capa.alt} loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none" />
          ) : (
            <div className="leather grid size-full place-items-center"><MarcaEtiqueta className="w-3/5 max-w-[160px] text-on-leather opacity-80" titulo="" /></div>
          )}
        </div>
        <p className="mt-3 font-semibold leading-snug underline-offset-2 group-hover:underline">{p.titulo}</p>
        {p.categoria && <p className="text-sm text-muted">{p.categoria.nome}</p>}
        {p.deCents != null && <p className="mt-1"><Preco cents={p.deCents} /></p>}
      </Link>
    </li>
  );
}
