// Dados da loja vindos do ambiente. O que nao estiver preenchido simplesmente nao aparece no site.
// As variaveis NEXT_PUBLIC precisam ser lidas pelo nome completo para o Next embuti-las no codigo.

const clean = (v: string | undefined) => (v ?? "").trim();

// Marca da loja. Para um novo cliente (copia white-label) basta trocar no ambiente e em public/marca/.
export const NOME = clean(process.env.NEXT_PUBLIC_BRAND_NAME) || "VR Couro e Decor";
export const SLOGAN = clean(process.env.NEXT_PUBLIC_BRAND_SLOGAN) || "Artigos de couro e decorações rústicas";

export const site = {
  url: clean(process.env.NEXT_PUBLIC_SITE_URL) || "http://localhost:3000",
  cidadeUf: clean(process.env.NEXT_PUBLIC_CIDADE_UF),
  whatsapp: onlyDigits(clean(process.env.NEXT_PUBLIC_WHATSAPP)),
  email: clean(process.env.NEXT_PUBLIC_EMAIL),
  instagram: clean(process.env.NEXT_PUBLIC_INSTAGRAM).replace(/^@/, ""),
  cnpj: clean(process.env.NEXT_PUBLIC_CNPJ),
};

export function onlyDigits(v: string): string {
  return v.replace(/\D/g, "");
}

/** Link do WhatsApp no formato https://wa.me/55DDDNUMERO?text=... (aceita numero com ou sem o 55). */
export function whatsappLink(numero: string, mensagem?: string): string | null {
  let n = onlyDigits(numero);
  if (!n) return null;
  if (n.length === 10 || n.length === 11) n = `55${n}`;
  if (!/^55\d{10,11}$/.test(n)) return null;
  return `https://wa.me/${n}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ""}`;
}

export const whatsappHref = whatsappLink(
  site.whatsapp,
  "Olá! Vim pelo site da VR Couro e Decor e quero saber mais.",
);

export function mensagemProduto(titulo: string, sku?: string): string {
  return `Olá! Quero saber mais sobre ${titulo}${sku ? ` (SKU ${sku})` : ""}.`;
}

/**
 * Categorias sugeridas a partir do que o dono descreveu. Servem so enquanto o catalogo
 * ainda nao tem categorias cadastradas. A lista real precisa ser confirmada com o dono.
 */
export const categoriasSugeridas = [
  { slug: "cintos", nome: "Cintos", icone: "belt" },
  { slug: "carteiras", nome: "Carteiras", icone: "wallet" },
  { slug: "bolsas", nome: "Bolsas", icone: "handbag" },
  { slug: "selaria", nome: "Selaria", icone: "horse" },
  { slug: "decoracao-rustica", nome: "Decoração rústica", icone: "lamp" },
  { slug: "acessorios", nome: "Acessórios", icone: "bag" },
] as const;
