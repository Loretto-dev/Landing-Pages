"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adicionar, definirQtd } from "@/lib/loja/carrinho";
import { carrinhoAtual, salvarCarrinho } from "@/lib/loja/cookie";
import { criarClienteServidor } from "@/lib/supabase/server";

const uuid = z.string().uuid();

export async function adicionarAoCarrinho(dados: FormData) {
  const v = uuid.safeParse(dados.get("variante"));
  const slug = String(dados.get("slug") ?? "").slice(0, 120);
  if (!v.success) redirect(`/produtos/${encodeURIComponent(slug)}?erro=${encodeURIComponent("Escolha uma opção.")}`);
  const supabase = await criarClienteServidor();
  const { data } = await supabase!.from("loja_variantes").select("disponivel").eq("variant_id", v.data).maybeSingle();
  if (!data || data.disponivel <= 0) redirect(`/produtos/${encodeURIComponent(slug)}?erro=${encodeURIComponent("Essa opção está esgotada.")}`);
  await salvarCarrinho(adicionar(await carrinhoAtual(), v.data, 1));
  redirect("/carrinho");
}

export async function mudarQuantidade(dados: FormData) {
  const v = uuid.safeParse(dados.get("variante"));
  const q = dados.get("remover") ? 0 : Number(dados.get("qtd"));
  if (!v.success || !Number.isInteger(q)) redirect("/carrinho");
  await salvarCarrinho(definirQtd(await carrinhoAtual(), v.data, q));
  revalidatePath("/carrinho");
  redirect("/carrinho");
}
