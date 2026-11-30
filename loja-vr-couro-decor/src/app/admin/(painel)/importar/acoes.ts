"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/admin-auth";
import { baixarImagem } from "@/lib/baixar-imagem";
import { CSV_MAX_BYTES, lerCsv } from "@/lib/catalogo/csv";
import { podeImportar, validarPlanilha, type Previa } from "@/lib/catalogo/importacao";
import { textoParaHtml } from "@/lib/catalogo/html";
import { processarFoto } from "@/lib/fotos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/server";

const MAX_FOTOS_IMPORT = 30;

export type ResultadoPrevia = { previa?: Previa; erro?: string };
export type ResultadoImport = { erro?: string; produtos?: number; variacoes?: number; fotos?: number; avisos?: string[] };

async function preparar(texto: string): Promise<{ previa: Previa } | { erro: string }> {
  if (typeof texto !== "string" || texto.length === 0) return { erro: "Escolha um arquivo CSV." };
  if (Buffer.byteLength(texto) > CSV_MAX_BYTES) return { erro: "O arquivo passa de 2 MB. Divida em partes." };
  const supabase = (await criarClienteServidor())!;
  const { data: cats } = await supabase.from("categories").select("name");
  const previa = validarPlanilha(lerCsv(texto), (cats ?? []).map((c) => c.name));
  const skus = previa.produtos.flatMap((p) => p.variacoes.map((v) => v.sku));
  if (skus.length) {
    const { data: ja } = await supabase.from("variants").select("sku").in("sku", skus);
    const existentes = new Set((ja ?? []).map((x) => x.sku));
    for (const p of previa.produtos) for (const v of p.variacoes) if (existentes.has(v.sku)) previa.erros.push({ linha: v.linha, mensagem: `SKU ${v.sku} já existe no sistema.` });
  }
  const totalFotos = previa.produtos.reduce((n, p) => n + new Set(p.variacoes.flatMap((v) => v.fotos)).size, 0);
  if (totalFotos > MAX_FOTOS_IMPORT) previa.erros.push({ linha: 1, mensagem: `Há ${totalFotos} fotos por link. O máximo por importação é ${MAX_FOTOS_IMPORT}; as demais você adiciona depois no produto.` });
  previa.erros.sort((a, b) => a.linha - b.linha);
  return { previa };
}

export async function conferirPlanilha(texto: string): Promise<ResultadoPrevia> {
  await exigirEquipe();
  const r = await preparar(texto);
  return "erro" in r ? { erro: r.erro } : { previa: r.previa };
}

export async function importarPlanilha(texto: string): Promise<ResultadoImport> {
  const equipe = await exigirEquipe();
  const r = await preparar(texto);
  if ("erro" in r) return { erro: r.erro };
  const { previa } = r;
  if (!podeImportar(previa)) return { erro: "Ainda há erros na planilha. Corrija e confira de novo." };

  const supabase = (await criarClienteServidor())!;
  const admin = criarClienteAdmin();
  if (!admin) return { erro: "A chave de serviço do Supabase ainda não foi configurada." };
  const { data: local } = await supabase.from("stock_locations").select("id").eq("is_default", true).single();
  if (!local) return { erro: "Não achei o local de estoque padrão." };

  // categorias novas
  const { data: cats0 } = await supabase.from("categories").select("id,name,position").order("position", { ascending: false });
  let pos = cats0?.[0]?.position ?? 0;
  const porNome = new Map((cats0 ?? []).map((c) => [c.name.toLowerCase(), c.id]));
  for (const nome of previa.categoriasNovas) {
    const { data } = await supabase.from("categories").insert({ name: nome, position: ++pos }).select("id").single();
    if (data) porNome.set(nome.toLowerCase(), data.id);
  }

  const avisos: string[] = [];
  let nProd = 0, nVar = 0, nFotos = 0;
  for (const p of previa.produtos) {
    const { data: id, error } = await supabase.rpc("save_product", {
      p: {
        id: null, title: p.titulo, description_html: textoParaHtml(p.descricao), category_id: p.categoria ? porNome.get(p.categoria.toLowerCase()) ?? null : null,
        material: p.material, weight_g: p.pesoG, length_mm: p.comprimentoMm, width_mm: p.larguraMm, height_mm: p.alturaMm, status: "rascunho", fulfillment: "estoque",
        variants: p.variacoes.map((v, i) => ({ sku: v.sku, attributes: v.atributos, gtin: v.gtin, cost_cents: v.custoCentavos, position: i, active: true })),
      },
    });
    if (error || !id) { avisos.push(`"${p.titulo}" não foi importado (${error?.code === "23505" ? "SKU repetido" : "erro ao salvar"}).`); continue; }
    nProd++;
    const { data: vs } = await supabase.from("variants").select("id,sku").eq("product_id", id);
    for (const v of p.variacoes) {
      const linha = (vs ?? []).find((x) => x.sku === v.sku);
      if (!linha) continue;
      nVar++;
      if (v.precoCentavos != null) await supabase.from("channel_listings").upsert({ variant_id: linha.id, channel_id: "loja", price_cents: v.precoCentavos }, { onConflict: "variant_id,channel_id" });
      if (v.estoque > 0) await admin.rpc("apply_stock_movement", { p_variant: linha.id, p_location: local.id, p_kind: "entrada", p_qty: v.estoque, p_reason: "Importação de planilha", p_user: equipe.userId, p_key: `import:${linha.id}` });
    }
    const urls = [...new Set(p.variacoes.flatMap((v) => v.fotos))];
    for (const [i, u] of urls.entries()) {
      try {
        const foto = await processarFoto(await baixarImagem(u));
        const base = `${id}/${randomUUID()}`;
        const a = await supabase.storage.from("produtos").upload(`${base}-limpa.jpg`, foto.limpa, { contentType: "image/jpeg", cacheControl: "31536000" });
        const b = await supabase.storage.from("produtos").upload(`${base}-loja.webp`, foto.ambiente, { contentType: "image/webp", cacheControl: "31536000" });
        if (a.error || b.error) throw new Error("Falha ao guardar.");
        await supabase.from("product_images").insert({ product_id: id, path_clean: `${base}-limpa.jpg`, path_ambient: `${base}-loja.webp`, position: i, is_cover: i === 0, width: foto.largura, height: foto.altura, alt_text: "" });
        nFotos++;
      } catch (e) {
        avisos.push(`Foto de "${p.titulo}" não importada: ${e instanceof Error ? e.message : "erro"}`);
      }
    }
  }
  revalidatePath("/admin/produtos");
  revalidatePath("/admin/estoque");
  return { produtos: nProd, variacoes: nVar, fotos: nFotos, avisos };
}
