import "server-only";
import { urlImagem } from "@/lib/catalogo";
import { criarClienteServidor } from "@/lib/supabase/server";

export type VarianteLoja = { id: string; sku: string; atributos: Record<string, string>; precoCents: number; promoCents: number | null; disponivel: number; produtoId: string };
export type FotoLoja = { url: string; alt: string };
export type ProdutoLoja = { id: string; slug: string; titulo: string; categoria: { nome: string; slug: string } | null; capa: FotoLoja | null; deCents: number | null; descricaoHtml: string; material: string | null; cuidados: string | null; sobEncomenda: boolean; prazoDias: number | null };

const precoEfetivo = (v: { precoCents: number; promoCents: number | null }) => v.promoCents ?? v.precoCents;
export { precoEfetivo };

type LinhaV = { variant_id: string; product_id: string; sku: string; attributes: Record<string, string>; price_cents: number; promo_price_cents: number | null; disponivel: number };
const paraVariante = (v: LinhaV): VarianteLoja => ({ id: v.variant_id, sku: v.sku, atributos: v.attributes ?? {}, precoCents: v.price_cents, promoCents: v.promo_price_cents, disponivel: v.disponivel, produtoId: v.product_id });

export async function listarProdutosLoja(opts: { categoria?: string; busca?: string } = {}): Promise<{ produtos: ProdutoLoja[]; categorias: { slug: string; nome: string }[] }> {
  const supabase = await criarClienteServidor();
  if (!supabase) return { produtos: [], categorias: [] };
  const { data: cats } = await supabase.from("categories").select("id,slug,name").order("position").order("name");
  let q = supabase.from("products").select("id,slug,title,description_html,material,care_notes,fulfillment,lead_time_days,categories(slug,name),product_images(path_ambient,path_clean,alt_text,is_cover,position)").order("created_at", { ascending: false }).limit(60);
  const cat = (cats ?? []).find((c) => c.slug === opts.categoria);
  if (cat) q = q.eq("category_id", cat.id);
  const busca = (opts.busca ?? "").replace(/[%,()]/g, " ").trim().slice(0, 60);
  if (busca) q = q.ilike("title", `%${busca}%`);
  const { data } = await q;
  const ids = (data ?? []).map((p) => p.id);
  const { data: vs } = ids.length ? await supabase.from("loja_variantes").select("variant_id,product_id,sku,attributes,price_cents,promo_price_cents,disponivel").in("product_id", ids) : { data: [] };
  const menor = new Map<string, number>();
  for (const v of (vs ?? []) as LinhaV[]) menor.set(v.product_id, Math.min(menor.get(v.product_id) ?? Infinity, v.promo_price_cents ?? v.price_cents));
  const produtos = (data ?? []).filter((p) => menor.has(p.id)).map((p) => {
    const imgs = [...(p.product_images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.position - b.position);
    const c = p.categories as unknown as { slug: string; name: string } | null;
    return { id: p.id, slug: p.slug, titulo: p.title, categoria: c ? { nome: c.name, slug: c.slug } : null, capa: imgs[0] ? { url: urlImagem(imgs[0].path_ambient ?? imgs[0].path_clean), alt: imgs[0].alt_text || p.title } : null, deCents: menor.get(p.id) ?? null, descricaoHtml: p.description_html, material: p.material, cuidados: p.care_notes, sobEncomenda: p.fulfillment === "sob_encomenda", prazoDias: p.lead_time_days };
  });
  return { produtos, categorias: (cats ?? []).map((c) => ({ slug: c.slug, nome: c.name })) };
}

export async function obterProdutoLoja(slug: string): Promise<{ produto: ProdutoLoja; variantes: VarianteLoja[]; fotos: FotoLoja[] } | null> {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const supabase = await criarClienteServidor();
  if (!supabase) return null;
  const { data: p } = await supabase.from("products").select("id,slug,title,description_html,material,care_notes,fulfillment,lead_time_days,categories(slug,name),product_images(path_ambient,path_clean,alt_text,is_cover,position)").eq("slug", slug).maybeSingle();
  if (!p) return null;
  const { data: vs } = await supabase.from("loja_variantes").select("variant_id,product_id,sku,attributes,price_cents,promo_price_cents,disponivel,position").eq("product_id", p.id).order("position");
  const variantes = ((vs ?? []) as LinhaV[]).map(paraVariante);
  if (variantes.length === 0) return null;
  const imgs = [...(p.product_images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.position - b.position);
  const fotos = imgs.map((i) => ({ url: urlImagem(i.path_ambient ?? i.path_clean), alt: i.alt_text || p.title }));
  const c = p.categories as unknown as { slug: string; name: string } | null;
  return { produto: { id: p.id, slug: p.slug, titulo: p.title, categoria: c ? { nome: c.name, slug: c.slug } : null, capa: fotos[0] ?? null, deCents: Math.min(...variantes.map(precoEfetivo)), descricaoHtml: p.description_html, material: p.material, cuidados: p.care_notes, sobEncomenda: p.fulfillment === "sob_encomenda", prazoDias: p.lead_time_days }, variantes, fotos };
}

export type LinhaCarrinho = { variante: VarianteLoja; titulo: string; slug: string; foto: FotoLoja | null; qtd: number; subtotalCents: number; problema: string | null };

/** Monta o carrinho com preco e estoque ATUAIS do banco. O que veio do cookie so diz "qual variacao e quantas". */
export async function linhasDoCarrinho(itens: { v: string; q: number }[]): Promise<LinhaCarrinho[]> {
  if (itens.length === 0) return [];
  const supabase = await criarClienteServidor();
  if (!supabase) return [];
  const { data: vs } = await supabase.from("loja_variantes").select("variant_id,product_id,sku,attributes,price_cents,promo_price_cents,disponivel").in("variant_id", itens.map((i) => i.v));
  const porId = new Map(((vs ?? []) as LinhaV[]).map((v) => [v.variant_id, paraVariante(v)]));
  const prodIds = [...new Set([...porId.values()].map((v) => v.produtoId))];
  const { data: ps } = prodIds.length ? await supabase.from("products").select("id,slug,title,fulfillment,product_images(path_ambient,path_clean,alt_text,is_cover,position)").in("id", prodIds) : { data: [] };
  const prod = new Map((ps ?? []).map((p) => [p.id, p]));
  const linhas: LinhaCarrinho[] = [];
  for (const i of itens) {
    const v = porId.get(i.v);
    if (!v) continue; // saiu da loja: some do carrinho
    const p = prod.get(v.produtoId);
    const imgs = [...(p?.product_images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.position - b.position);
    const attrs = Object.values(v.atributos).join(" / ");
    let problema: string | null = null;
    if (p?.fulfillment !== "sob_encomenda") {
      if (v.disponivel <= 0) problema = "Esgotado no momento.";
      else if (i.q > v.disponivel) problema = `Só temos ${v.disponivel} disponível(is).`;
    }
    linhas.push({ variante: v, titulo: `${p?.title ?? "Produto"}${attrs ? ` (${attrs})` : ""}`, slug: p?.slug ?? "", foto: imgs[0] ? { url: urlImagem(imgs[0].path_ambient ?? imgs[0].path_clean), alt: imgs[0].alt_text || p?.title || "" } : null, qtd: i.q, subtotalCents: precoEfetivo(v) * i.q, problema });
  }
  return linhas;
}
