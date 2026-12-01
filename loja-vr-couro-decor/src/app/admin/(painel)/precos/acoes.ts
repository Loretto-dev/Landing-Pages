"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirEquipe } from "@/lib/admin-auth";
import { parseReais } from "@/lib/dinheiro";
import { criarClienteServidor } from "@/lib/supabase/server";

const CANAIS = ["loja", "mercadolivre", "shopee"] as const;

function volta(tipo: "ok" | "erro", msg: string): never {
  redirect(`/admin/precos?${tipo}=${encodeURIComponent(msg)}`);
}
async function exigirDono() {
  const eu = await exigirEquipe();
  if (eu.papel !== "dono") volta("erro", "Só o dono da loja pode mexer em preços e custos.");
}

const pct = z.coerce.number().min(0).max(99.99);

export async function salvarRegra(dados: FormData) {
  await exigirDono();
  const canal = z.enum(CANAIS).safeParse(dados.get("canal"));
  if (!canal.success) volta("erro", "Canal não encontrado.");
  const taxaFixa = parseReais(String(dados.get("taxa_fixa") || "0"));
  const embalagem = parseReais(String(dados.get("embalagem") || "0"));
  const frete = parseReais(String(dados.get("frete") || "0"));
  const fim = String(dados.get("termina_em") ?? "").trim();
  const num = (k: string) => String(dados.get(k) ?? "0").replace(",", ".");
  const r = z.object({
    comissao: pct, imposto: pct, alvo: pct, minima: pct,
    fim: z.number().int().min(0).max(99).nullable(),
  }).safeParse({ comissao: num("comissao"), imposto: num("imposto"), alvo: num("alvo"), minima: num("minima"), fim: fim === "" ? null : Number(fim) });
  if (!r.success || taxaFixa === null || embalagem === null || frete === null) volta("erro", "Confira os números: algum valor está inválido.");
  if (r.data.comissao + r.data.imposto + r.data.alvo >= 100) volta("erro", "Comissão + imposto + margem desejada não podem passar de 100%.");
  const supabase = (await criarClienteServidor())!;
  const { error } = await supabase.from("price_rules").update({
    commission_pct: r.data.comissao, tax_pct: r.data.imposto, target_margin_pct: r.data.alvo, min_margin_pct: r.data.minima,
    fixed_fee_cents: taxaFixa, packaging_cents: embalagem, subsidized_shipping_cents: frete, rounding_ending_cents: r.data.fim,
    checked_on: new Date().toISOString().slice(0, 10),
  }).eq("channel_id", canal.data);
  if (error) volta("erro", "Não consegui salvar. Tente de novo.");
  revalidatePath("/admin/precos");
  volta("ok", "Regras do canal salvas.");
}

export async function salvarPrecos(dados: FormData) {
  await exigirDono();
  const id = z.string().uuid().safeParse(dados.get("variante"));
  if (!id.success) volta("erro", "Variação não encontrada.");
  const custo = parseReais(String(dados.get("custo") || "0"));
  if (custo === null) volta("erro", "O custo está inválido.");
  const supabase = (await criarClienteServidor())!;
  const { error: e1 } = await supabase.from("variants").update({ cost_cents: custo }).eq("id", id.data);
  if (e1) volta("erro", "Não consegui salvar o custo.");
  for (const canal of CANAIS) {
    const bruto = String(dados.get(`preco_${canal}`) ?? "").trim();
    if (!bruto) continue;
    const preco = parseReais(bruto);
    if (preco === null || preco <= 0) volta("erro", `O preço de ${canal} está inválido.`);
    const { error } = await supabase.from("channel_listings").upsert({ variant_id: id.data, channel_id: canal, price_cents: preco }, { onConflict: "variant_id,channel_id" });
    if (error) volta("erro", "Não consegui salvar os preços.");
  }
  revalidatePath("/admin/precos");
  revalidatePath("/produtos");
  volta("ok", "Custo e preços salvos.");
}
