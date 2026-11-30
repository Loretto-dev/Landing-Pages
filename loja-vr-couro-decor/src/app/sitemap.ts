import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

// Na Fase 3 entram categorias e produtos ativos.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: site.url, changeFrequency: "weekly", priority: 1 }];
}
