import { isIP } from "node:net";

/** Enderecos que um servidor nunca deve visitar a pedido de terceiros (protecao contra SSRF). */
export function ipPrivado(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || a >= 224
    );
  }
  if (v === 6) {
    const t = ip.toLowerCase();
    if (t === "::1" || t === "::") return true;
    if (t.startsWith("::ffff:")) return ipPrivado(t.slice(7));
    return t.startsWith("fc") || t.startsWith("fd") || t.startsWith("fe80") || t.startsWith("fe8") || t.startsWith("fe9") || t.startsWith("fea") || t.startsWith("feb") || t.startsWith("ff");
  }
  return true; // nao e IP valido: trata como inseguro
}

export type UrlCheck = { ok: true; url: URL } | { ok: false; motivo: string };

/** Valida so o texto da URL (https, sem usuario/senha, porta padrao, host que nao seja IP interno). A resolucao de DNS e checada na hora do download. */
export function validarUrlImagem(texto: string): UrlCheck {
  let url: URL;
  try { url = new URL(texto); } catch { return { ok: false, motivo: "Endereço inválido." }; }
  if (url.protocol !== "https:") return { ok: false, motivo: "O endereço da foto precisa começar com https://." };
  if (url.username || url.password) return { ok: false, motivo: "Endereço com usuário e senha não é aceito." };
  if (url.port && url.port !== "443") return { ok: false, motivo: "Porta diferente da padrão não é aceita." };
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return { ok: false, motivo: "Endereço interno não é aceito." };
  if (isIP(host) && ipPrivado(host)) return { ok: false, motivo: "Endereço interno não é aceito." };
  return { ok: true, url };
}
