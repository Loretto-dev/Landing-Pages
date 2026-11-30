import { Cabecalho } from "@/components/cabecalho";
import { Rodape } from "@/components/rodape";

export default function LayoutLoja({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Cabecalho />
      <main id="conteudo" className="min-h-[60dvh]">{children}</main>
      <Rodape />
    </>
  );
}
