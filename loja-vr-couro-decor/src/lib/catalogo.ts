import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";

export type CategoriaVitrine = { slug: string; nome: string; total: number };
export type ProdutoVitrine = { id: string; slug: string; titulo: string; categoria: string | null; capa: string | null; altCapa: string };

export function urlImagem(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/produtos/${path}`;
}

/** Dados publicos da pagina inicial. Se o banco nao estiver pronto, devolve listas vazias (a pagina trata). */
export async function carregarVitrine(): Promise<{ categorias: CategoriaVitrine[]; produtos: ProdutoVitrine[] }> {
  try {
    const supabase = await criarClienteServidor();
    if (!supabase) return { categorias: [], produtos: [] };

    const [cats, prods] = await Promise.all([
      supabase.from("categories").select("slug,name,position").order("position").order("name"),
      supabase
        .from("products")
        .select("id,slug,title,categories(name),product_images(path_ambient,path_clean,alt_text,is_cover,position)")
        .order("created_at", { ascending: false })
        .limit(8),
    ]);

    const produtos: ProdutoVitrine[] = (prods.data ?? []).map((p) => {
      const imgs = [...(p.product_images ?? [])].sort(
        (a, b) => Number(b.is_cover) - Number(a.is_cover) || a.position - b.position,
      );
      const capa = imgs[0];
      const cat = p.categories as unknown as { name: string } | null;
      return {
        id: p.id,
        slug: p.slug,
        titulo: p.title,
        categoria: cat?.name ?? null,
        capa: capa ? urlImagem(capa.path_ambient ?? capa.path_clean) : null,
        altCapa: capa?.alt_text || p.title,
      };
    });

    return {
      categorias: (cats.data ?? []).map((c) => ({ slug: c.slug, nome: c.name, total: 0 })),
      produtos,
    };
  } catch {
    return { categorias: [], produtos: [] };
  }
}
