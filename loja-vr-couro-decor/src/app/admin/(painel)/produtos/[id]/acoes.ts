"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirEquipe } from "@/lib/admin-auth";
import { limparDescricao } from "@/lib/catalogo/html";
import { MAX_VARIACOES, normalizarSku, SKU_VALIDO } from "@/lib/catalogo/sku";
import { parseReais } from "@/lib/dinheiro";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/server";

export type EstadoProduto = { erro?: string };

const inteiroOpc = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().positive().max(1_000_000).nullable());
const variacaoZ = z.object({
  id: z.string().uuid().nullable(),
  sku: z.string().transform(normalizarSku).refine((s) => SKU_VALIDO.test(s), "SKU inválido. Use letras maiúsculas, números, ponto, hífen ou sublinhado (2 a 64)."),
  atributos: z.record(z.string().max(40), z.string().max(60)),
  custo: z.string().refine((s) => s.trim() === "" || parseReais(s) !== null, "Custo inválido. Exemplo: 45,90."),
  preco: z.string().refine((s) => s.trim() === "" || parseReais(s) !== null, "Preço inválido. Exemplo: 89,90."),
  estoque: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().int().min(0).max(100_000)),
  gtin: z.string().regex(/^(\d{8,14})?$/, "Código de barras: 8 a 14 números."),
});
const produtoZ = z.object({
  id: z.string().uuid().nullable(),
  titulo: z.string().trim().min(3, "O nome precisa ter pelo menos 3 letras.").max(200),
  descricao: z.string().max(20_000),
  categoria: z.string().uuid().nullable(),
  material: z.string().trim().max(80),
  pesoG: inteiroOpc, compMm: inteiroOpc, largMm: inteiroOpc, altMm: inteiroOpc,
  status: z.enum(["rascunho", "ativo", "arquivado"]),
  tipo: z.enum(["estoque", "peca_unica", "sob_encomenda"]),
  prazo: inteiroOpc,
  minimo: z.preprocess((v) => (v === "" || v == null ? 2 : Number(v)), z.number().int().min(0).max(1000)),
  cuidados: z.string().trim().max(1000),
  variacoes: z.array(variacaoZ).min(1, "Cadastre pelo menos uma variação com SKU.").max(MAX_VARIACOES),
});

export async function salvarProduto(_: EstadoProduto, dados: FormData): Promise<EstadoProduto> {
  const equipe = await exigirEquipe();
  let bruto: unknown;
  try { bruto = JSON.parse(String(dados.get("payload") ?? "")); } catch { return { erro: "Não consegui ler o formulário. Recarregue a página." }; }
  const lido = produtoZ.safeParse(bruto);
  if (!lido.success) return { erro: lido.error.issues[0]?.message ?? "Confira os campos." };
  const p = lido.data;
  const skus = p.variacoes.map((v) => v.sku);
  if (new Set(skus).size !== skus.length) return { erro: "Há SKUs repetidos nas variações." };

  const supabase = (await criarClienteServidor())!;
  const { data: id, error } = await supabase.rpc("save_product", {
    p: {
      id: p.id, title: p.titulo, description_html: limparDescricao(p.descricao), category_id: p.categoria, material: p.material,
      weight_g: p.pesoG, length_mm: p.compMm, width_mm: p.largMm, height_mm: p.altMm, status: p.status, fulfillment: p.tipo,
      lead_time_days: p.prazo, low_stock_threshold: p.minimo, care_notes: p.cuidados,
      variants: p.variacoes.map((v, i) => ({
        id: v.id, sku: v.sku, attributes: v.atributos, gtin: v.gtin, cost_cents: parseReais(v.custo) ?? 0, position: i, active: true,
      })),
    },
  });
  if (error) {
    if (error.code === "23505") return { erro: "Esse SKU já existe em outro produto. Troque o SKU." };
    return { erro: "Não consegui salvar o produto. Confira os campos e tente de novo." };
  }

  // Preco da loja propria: fica em channel_listings (cada canal pode ter o seu).
  const { data: todas } = await supabase.from("variants").select("id,sku").eq("product_id", id);
  for (const v of p.variacoes) {
    const linha = (todas ?? []).find((x) => x.sku === v.sku);
    const preco = parseReais(v.preco);
    if (linha && preco !== null) await supabase.from("channel_listings").upsert({ variant_id: linha.id, channel_id: "loja", price_cents: preco }, { onConflict: "variant_id,channel_id" });
  }
  if (p.status === "ativo" && p.variacoes.some((v) => parseReais(v.preco) === null)) {
    revalidatePath("/admin/produtos");
    redirect(`/admin/produtos/${id}?salvo=1&semPreco=1`);
  }

  // Estoque inicial so na criacao; depois, so pela tela de Estoque (com motivo).
  if (!p.id) {
    const admin = criarClienteAdmin();
    const { data: vars } = await supabase.from("variants").select("id,sku").eq("product_id", id);
    const { data: local } = await supabase.from("stock_locations").select("id").eq("is_default", true).single();
    if (admin && local && vars) {
      for (const v of p.variacoes) {
        const linha = vars.find((x) => x.sku === v.sku);
        const qtd = p.tipo === "peca_unica" ? Math.min(v.estoque, 1) : v.estoque;
        if (linha && qtd > 0) {
          await admin.rpc("apply_stock_movement", {
            p_variant: linha.id, p_location: local.id, p_kind: "entrada", p_qty: qtd, p_reason: "Estoque inicial do cadastro",
            p_user: equipe.userId, p_key: `cadastro:${linha.id}`,
          });
        }
      }
    }
  }
  revalidatePath("/admin/produtos");
  revalidatePath("/");
  redirect(`/admin/produtos/${id}?salvo=1`);
}

const idz = z.string().uuid();

export async function removerFoto(dados: FormData) {
  await exigirEquipe();
  const id = idz.parse(dados.get("foto"));
  const produto = idz.parse(dados.get("produto"));
  const supabase = (await criarClienteServidor())!;
  const { data: f } = await supabase.from("product_images").select("path_clean,path_ambient,is_cover").eq("id", id).eq("product_id", produto).maybeSingle();
  if (f) {
    await supabase.from("product_images").delete().eq("id", id);
    await supabase.storage.from("produtos").remove([f.path_clean, ...(f.path_ambient ? [f.path_ambient] : [])]);
    if (f.is_cover) {
      const { data: prox } = await supabase.from("product_images").select("id").eq("product_id", produto).order("position").limit(1).maybeSingle();
      if (prox) await supabase.from("product_images").update({ is_cover: true }).eq("id", prox.id);
    }
  }
  revalidatePath(`/admin/produtos/${produto}`);
  redirect(`/admin/produtos/${produto}?foto=removida`);
}

export async function definirCapa(dados: FormData) {
  await exigirEquipe();
  const id = idz.parse(dados.get("foto"));
  const produto = idz.parse(dados.get("produto"));
  const supabase = (await criarClienteServidor())!;
  await supabase.from("product_images").update({ is_cover: false }).eq("product_id", produto).eq("is_cover", true);
  await supabase.from("product_images").update({ is_cover: true }).eq("id", id).eq("product_id", produto);
  revalidatePath(`/admin/produtos/${produto}`);
  revalidatePath("/");
  redirect(`/admin/produtos/${produto}?foto=capa`);
}

export async function moverFoto(dados: FormData) {
  await exigirEquipe();
  const id = idz.parse(dados.get("foto"));
  const produto = idz.parse(dados.get("produto"));
  const delta = dados.get("sentido") === "antes" ? -1 : 1;
  const supabase = (await criarClienteServidor())!;
  const { data } = await supabase.from("product_images").select("id").eq("product_id", produto).order("position").order("created_at");
  const lista = data ?? [];
  const i = lista.findIndex((f) => f.id === id);
  const j = i + delta;
  if (i >= 0 && j >= 0 && j < lista.length) {
    [lista[i], lista[j]] = [lista[j], lista[i]];
    await Promise.all(lista.map((f, k) => supabase.from("product_images").update({ position: k }).eq("id", f.id)));
  }
  revalidatePath(`/admin/produtos/${produto}`);
  redirect(`/admin/produtos/${produto}`);
}

export async function textoDaFoto(dados: FormData) {
  await exigirEquipe();
  const id = idz.parse(dados.get("foto"));
  const produto = idz.parse(dados.get("produto"));
  const alt = z.string().trim().max(200).parse(dados.get("alt") ?? "");
  const supabase = (await criarClienteServidor())!;
  await supabase.from("product_images").update({ alt_text: alt }).eq("id", id).eq("product_id", produto);
  revalidatePath(`/admin/produtos/${produto}`);
  redirect(`/admin/produtos/${produto}?foto=texto`);
}

export async function duplicarProduto(dados: FormData) {
  await exigirEquipe();
  const id = idz.parse(dados.get("produto"));
  const supabase = (await criarClienteServidor())!;
  const { data, error } = await supabase.rpc("duplicate_product", { p_id: id });
  if (error || !data) redirect(`/admin/produtos?erro=${encodeURIComponent("Não consegui duplicar.")}`);
  revalidatePath("/admin/produtos");
  redirect(`/admin/produtos/${data}?salvo=copia`);
}

export async function arquivarProduto(dados: FormData) {
  await exigirEquipe();
  const id = idz.parse(dados.get("produto"));
  const supabase = (await criarClienteServidor())!;
  await supabase.from("products").update({ status: "arquivado" }).eq("id", id);
  revalidatePath("/admin/produtos");
  revalidatePath("/");
  redirect(`/admin/produtos?ok=${encodeURIComponent("Produto arquivado. Ele sai da loja, mas o histórico fica guardado.")}`);
}
