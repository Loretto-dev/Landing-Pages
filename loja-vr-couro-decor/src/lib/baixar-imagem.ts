import "server-only";
import { lookup } from "node:dns";
import { request } from "node:https";
import { validarUrlImagem, ipPrivado } from "@/lib/catalogo/urls";
import { FOTO_MAX_BYTES } from "@/lib/fotos";

/**
 * Baixa uma foto de um endereco informado por terceiros (planilha) sem abrir brecha para SSRF:
 * so https, o IP e conferido NA HORA da conexao (evita troca de DNS), sem seguir redirecionamentos,
 * com limite de tamanho e de tempo.
 */
export function baixarImagem(texto: string): Promise<Buffer> {
  const v = validarUrlImagem(texto);
  if (!v.ok) return Promise.reject(new Error(v.motivo));
  const url = v.url;
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method: "GET",
        timeout: 10_000,
        headers: { "user-agent": "loja-importador/1.0", accept: "image/jpeg,image/png,image/webp" },
        lookup: (host, opcoes, cb) => {
          lookup(host, { ...opcoes, all: false }, (err, endereco, familia) => {
            if (err) return cb(err, "", 4);
            if (ipPrivado(String(endereco))) return cb(new Error("Endereço interno não é aceito."), "", 4);
            cb(null, endereco, familia);
          });
        },
      },
      (res) => {
        if ((res.statusCode ?? 0) !== 200) { res.resume(); return reject(new Error(`A foto não abriu (código ${res.statusCode}).`)); }
        const partes: Buffer[] = [];
        let total = 0;
        res.on("data", (c: Buffer) => {
          total += c.length;
          if (total > FOTO_MAX_BYTES) { req.destroy(new Error("A foto passa de 8 MB.")); return; }
          partes.push(c);
        });
        res.on("end", () => resolve(Buffer.concat(partes)));
        res.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new Error("A foto demorou demais para abrir.")));
    req.on("error", (e) => reject(e instanceof Error ? e : new Error("Não consegui baixar a foto.")));
    req.end();
  });
}
