import sharp, { type Metadata, type Sharp } from "sharp";

export const FOTO_MAX_BYTES = 8 * 1024 * 1024;
export const FOTO_MIN_LADO = 500;

export type FotoProcessada = {
  limpa: Buffer; // JPEG quadrado, fundo branco, ate 2000 px: serve para Mercado Livre e Shopee
  ambiente: Buffer; // WebP para a loja propria
  largura: number;
  altura: number;
  avisos: string[];
};

/** Confere os primeiros bytes: nao confiamos no nome nem no tipo que o navegador diz. */
export function tipoPelosBytes(b: Buffer): "jpeg" | "png" | "webp" | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length > 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}

/**
 * Recodifica a foto: remove EXIF (inclui GPS), corrige a rotacao do celular e gera as duas versoes.
 * Lanca Error com mensagem em portugues se o arquivo nao for uma imagem aceita.
 */
export async function processarFoto(entrada: Buffer): Promise<FotoProcessada> {
  if (entrada.length === 0) throw new Error("O arquivo está vazio.");
  if (entrada.length > FOTO_MAX_BYTES) throw new Error("A foto passa de 8 MB. Tire de novo em qualidade menor.");
  if (!tipoPelosBytes(entrada)) throw new Error("Use foto JPG, PNG ou WebP.");

  let meta: Metadata;
  try {
    meta = await sharp(entrada, { limitInputPixels: 50_000_000 }).metadata();
  } catch {
    throw new Error("Não consegui abrir essa foto. Ela pode estar danificada.");
  }
  const orientada = (meta.orientation ?? 1) >= 5; // 5 a 8 trocam largura e altura
  const largura = (orientada ? meta.height : meta.width) ?? 0;
  const altura = (orientada ? meta.width : meta.height) ?? 0;
  if (!largura || !altura) throw new Error("Não consegui ler o tamanho da foto.");

  const avisos: string[] = [];
  if (Math.min(largura, altura) < FOTO_MIN_LADO) avisos.push(`Foto pequena (${largura}x${altura}). Os marketplaces pedem pelo menos ${FOTO_MIN_LADO} px no lado menor.`);
  const razao = Math.max(largura, altura) / Math.min(largura, altura);
  if (razao > 1.6) avisos.push("Foto muito comprida. Ela será centralizada em um quadrado com fundo branco.");

  const base = () => sharp(entrada, { limitInputPixels: 50_000_000 }).rotate(); // rotate() aplica a orientacao e, ao gravar, o EXIF e descartado
  const lado = Math.min(2000, Math.max(largura, altura));
  const limpa = await base()
    .resize(lado, lado, { fit: "contain", background: "#ffffff" })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
  const ambiente = await base().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();

  return { limpa, ambiente, largura, altura, avisos };
}
