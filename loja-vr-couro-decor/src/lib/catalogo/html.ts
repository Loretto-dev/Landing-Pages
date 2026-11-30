import sanitizeHtml from "sanitize-html";

/** Descricao rica: so negrito, italico, listas e paragrafos, sem atributos. Impede XSS na vitrine e nos canais. */
export function limparDescricao(html: string): string {
  return sanitizeHtml(html ?? "", {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "ul", "ol", "li"],
    allowedAttributes: {},
    disallowedTagsMode: "discard",
  }).trim();
}

/** Texto puro (Mercado Livre exige descricao sem HTML). */
export function paraTextoPuro(html: string): string {
  return sanitizeHtml(html ?? "", { allowedTags: [], allowedAttributes: {} })
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
