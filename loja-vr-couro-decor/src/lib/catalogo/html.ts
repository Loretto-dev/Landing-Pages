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

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** O dono escreve texto simples: linha em branco separa paragrafos, "- " no comeco vira lista. */
export function textoParaHtml(texto: string): string {
  const blocos = (texto ?? "").replace(/\r\n?/g, "\n").trim().split(/\n{2,}/).filter(Boolean);
  return blocos
    .map((b) => {
      const linhas = b.split("\n").map((l) => l.trim()).filter(Boolean);
      if (linhas.length > 0 && linhas.every((l) => /^[-•*]\s+/.test(l))) {
        return `<ul>${linhas.map((l) => `<li>${esc(l.replace(/^[-•*]\s+/, ""))}</li>`).join("")}</ul>`;
      }
      return `<p>${linhas.map(esc).join("<br>")}</p>`;
    })
    .join("");
}

/** Caminho de volta para mostrar a descricao salva no campo de texto. */
export function htmlParaTexto(html: string): string {
  const t = (html ?? "")
    .replace(/<\/p>\s*/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/li>\s*/gi, "\n")
    .replace(/<\/(ul|ol)>\s*/gi, "\n");
  return paraTextoPuro(t).replace(/\n{3,}/g, "\n\n").trim();
}
