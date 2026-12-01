import sharp, { type Metadata, type Sharp } from "sharp";
import { describe, expect, it } from "vitest";
import { processarFoto, tipoPelosBytes } from "./fotos";

const img = (w: number, h: number, extra?: (s: Sharp) => Sharp) => {
  const s = sharp({ create: { width: w, height: h, channels: 3, background: "#8a5a2b" } });
  return (extra ? extra(s) : s).jpeg().toBuffer();
};

describe("fotos", () => {
  it("gera versão limpa quadrada e versão da loja", async () => {
    const r = await processarFoto(await img(1200, 800));
    const m = await sharp(r.limpa).metadata();
    expect(m.format).toBe("jpeg");
    expect(m.width).toBe(m.height);
    expect(m.width).toBe(1200);
    expect((await sharp(r.ambiente).metadata()).format).toBe("webp");
    expect(r.avisos).toEqual([]);
  });
  it("tira EXIF e GPS", async () => {
    const com = await img(800, 800, (s) => s.withExif({ IFD0: { Copyright: "segredo" } }));
    expect((await sharp(com).metadata()).exif).toBeDefined();
    const r = await processarFoto(com);
    expect((await sharp(r.limpa).metadata()).exif).toBeUndefined();
    expect((await sharp(r.ambiente).metadata()).exif).toBeUndefined();
  });
  it("avisa foto pequena", async () => {
    expect((await processarFoto(await img(300, 300))).avisos[0]).toMatch(/pequena/);
  });
  it("recusa o que não é imagem, mesmo com nome de foto", async () => {
    await expect(processarFoto(Buffer.from("<svg onload=alert(1)></svg>".repeat(5)))).rejects.toThrow(/JPG, PNG ou WebP/);
    await expect(processarFoto(Buffer.alloc(0))).rejects.toThrow(/vazio/);
    await expect(processarFoto(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(40, 1)]))).rejects.toThrow(/abrir/);
  });
  it("tipo pelos bytes", async () => {
    expect(tipoPelosBytes(await img(20, 20))).toBe("jpeg");
    expect(tipoPelosBytes(await sharp({ create: { width: 20, height: 20, channels: 3, background: "#fff" } }).png().toBuffer())).toBe("png");
    expect(tipoPelosBytes(Buffer.from("GIF89a....................."))).toBeNull();
  });
});
