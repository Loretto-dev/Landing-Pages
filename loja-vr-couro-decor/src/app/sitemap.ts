import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
import { listarProdutosLoja } from "@/lib/loja/vitrine";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [
    { url: site.url, changeFrequency: "weekly", priority: 1 },
    { url: `${site.url}/produtos`, changeFrequency: "daily", priority: 0.9 },
  ];
  try {
    const { produtos, categorias } = await listarProdutosLoja();
    return [
      ...base,
      ...categorias.map((c) => ({ url: `${site.url}/produtos?categoria=${c.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
      ...produtos.map((p) => ({ url: `${site.url}/produtos/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ];
  } catch {
    return base;
  }
}
