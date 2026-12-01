import { Cabecalho } from "@/components/cabecalho";
import { Rodape } from "@/components/rodape";
import { Botao, Container, Titulo } from "@/components/ui";

export default function NaoEncontrada() {
  return (
    <>
      <Cabecalho />
      <main>
        <Container className="py-24 text-center">
          <Titulo as="h1">Página não encontrada</Titulo>
          <p className="mx-auto mt-4 max-w-[40ch] text-muted">O endereço pode ter mudado ou a peça saiu do catálogo.</p>
          <Botao href="/" className="mt-8">Voltar ao início</Botao>
        </Container>
      </main>
      <Rodape />
    </>
  );
}
