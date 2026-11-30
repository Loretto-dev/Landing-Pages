import type { Metadata } from "next";
import Image from "next/image";
import { SignOut } from "@phosphor-icons/react/dist/ssr";
import { sair } from "../login/acoes";
import { exigirEquipe } from "@/lib/admin-auth";
import { NOME } from "@/lib/site";
import { Menu } from "./menu";

export const metadata: Metadata = { title: "Painel", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LayoutPainel({ children }: { children: React.ReactNode }) {
  const equipe = await exigirEquipe();
  return (
    <div className="min-h-[100dvh]">
      <header className="leather on-leather">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Image src="/marca/selo-160.webp" alt="" width={36} height={40} />
            <span className="font-display font-semibold tracking-wide">{NOME}</span>
          </div>
          <form action={sair} className="flex items-center gap-3">
            <span className="hidden truncate text-sm text-on-leather-muted sm:block">{equipe.email}</span>
            <button type="submit" className="tap inline-flex items-center gap-2 rounded-[6px] border-2 border-accent px-4 text-sm font-semibold hover:bg-accent hover:text-accent-fg">
              <SignOut size={18} aria-hidden /> Sair
            </button>
          </form>
        </div>
      </header>
      <Menu />
      <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}
