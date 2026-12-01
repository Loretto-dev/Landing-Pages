"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const itens = [
  { href: "/admin", nome: "Visão geral" },
  { href: "/admin/pedidos", nome: "Pedidos" },
  { href: "/admin/produtos", nome: "Produtos" },
  { href: "/admin/categorias", nome: "Categorias" },
  { href: "/admin/estoque", nome: "Estoque" },
  { href: "/admin/precos", nome: "Preços" },
  { href: "/admin/canais", nome: "Canais" },
  { href: "/admin/importar", nome: "Importar" },
  { href: "/admin/loja", nome: "Loja" },
];

export function Menu() {
  const caminho = usePathname();
  return (
    <nav aria-label="Seções do painel" className="border-b border-line bg-surface">
      <ul className="mx-auto flex w-full max-w-[1200px] gap-1 overflow-x-auto px-4 sm:px-6">
        {itens.map((i) => {
          const ativo = i.href === "/admin" ? caminho === "/admin" : caminho.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={ativo ? "page" : undefined}
                className={`tap inline-flex items-center whitespace-nowrap border-b-4 px-4 font-semibold ${ativo ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg"}`}
              >
                {i.nome}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
