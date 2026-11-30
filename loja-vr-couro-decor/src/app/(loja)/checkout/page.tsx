import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container, Titulo } from "@/components/ui";
import { carregarAjustes } from "@/lib/loja/ajustes";
import { carrinhoAtual } from "@/lib/loja/cookie";
import { calcularFrete } from "@/lib/loja/frete";
import { linhasDoCarrinho } from "@/lib/loja/vitrine";
import { FormularioCheckout } from "./formulario";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Checkout() {
  const linhas = await linhasDoCarrinho(await carrinhoAtual());
  if (linhas.length === 0 || linhas.some((l) => l.problema)) redirect("/carrinho");
  const a = await carregarAjustes();
  const subtotal = linhas.reduce((n, l) => n + l.subtotalCents, 0);
  return (
    <Container className="py-10 md:py-14">
      <Titulo as="h1">Finalizar compra</Titulo>
      <div className="mt-8"><FormularioCheckout subtotal={subtotal} opcoes={calcularFrete("01001000", subtotal, a)} descontoPixPct={a.desconto_pix_pct} simulado={a.pagamento_simulado} /></div>
    </Container>
  );
}
