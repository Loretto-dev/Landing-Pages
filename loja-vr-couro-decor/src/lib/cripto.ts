import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** AES-256-GCM para guardar tokens dos canais. A chave (32 bytes em base64) vem de CHANNEL_TOKEN_ENCRYPTION_KEY. */
function chave(k = process.env.CHANNEL_TOKEN_ENCRYPTION_KEY): Buffer {
  const b = Buffer.from(k ?? "", "base64");
  if (b.length !== 32) throw new Error("CHANNEL_TOKEN_ENCRYPTION_KEY precisa ter 32 bytes em base64");
  return b;
}

export function cifrar(texto: string, k?: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(k), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return `v1.${iv.toString("base64")}.${c.getAuthTag().toString("base64")}.${dados.toString("base64")}`;
}

export function decifrar(valor: string, k?: string): string {
  const [v, iv, tag, dados] = valor.split(".");
  if (v !== "v1" || !iv || !tag || !dados) throw new Error("formato invalido");
  const d = createDecipheriv("aes-256-gcm", chave(k), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(dados, "base64")), d.final()]).toString("utf8");
}
