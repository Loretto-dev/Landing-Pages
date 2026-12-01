import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { equipeOuNull } from "@/lib/admin-auth";
import { FOTO_MAX_BYTES, processarFoto } from "@/lib/fotos";
import { criarClienteServidor } from "@/lib/supabase/server";

export const runtime = "nodejs";
const MAX_FOTOS_POR_PRODUTO = 12;

export async function POST(req: Request) {
  if (!(await equipeOuNull())) return NextResponse.json({ erro: "Entre no painel de novo." }, { status: 401 });
  const tamanho = Number(req.headers.get("content-length") ?? 0);
  if (tamanho > FOTO_MAX_BYTES + 200_000) return NextResponse.json({ erro: "A foto passa de 8 MB." }, { status: 413 });

  let dados: FormData;
  try { dados = await req.formData(); } catch { return NextResponse.json({ erro: "Envio inválido." }, { status: 400 }); }
  const produtoId = z.string().uuid().safeParse(dados.get("produto"));
  const arquivo = dados.get("arquivo");
  if (!produtoId.success || !(arquivo instanceof File)) return NextResponse.json({ erro: "Envio inválido." }, { status: 400 });

  const supabase = (await criarClienteServidor())!;
  const { data: existentes } = await supabase.from("product_images").select("position").eq("product_id", produtoId.data);
  if ((existentes ?? []).length >= MAX_FOTOS_POR_PRODUTO) return NextResponse.json({ erro: `Máximo de ${MAX_FOTOS_POR_PRODUTO} fotos por produto.` }, { status: 400 });

  let foto;
  try { foto = await processarFoto(Buffer.from(await arquivo.arrayBuffer())); }
  catch (e) { return NextResponse.json({ erro: e instanceof Error ? e.message : "Foto inválida." }, { status: 400 }); }

  const base = `${produtoId.data}/${randomUUID()}`;
  const pathLimpa = `${base}-limpa.jpg`;
  const pathAmbiente = `${base}-loja.webp`;
  const up1 = await supabase.storage.from("produtos").upload(pathLimpa, foto.limpa, { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" });
  const up2 = await supabase.storage.from("produtos").upload(pathAmbiente, foto.ambiente, { contentType: "image/webp", upsert: false, cacheControl: "31536000" });
  if (up1.error || up2.error) {
    await supabase.storage.from("produtos").remove([pathLimpa, pathAmbiente]);
    return NextResponse.json({ erro: "Não consegui guardar a foto. Tente de novo." }, { status: 500 });
  }

  const posicao = Math.max(-1, ...(existentes ?? []).map((e) => e.position)) + 1;
  const { error } = await supabase.from("product_images").insert({
    product_id: produtoId.data, path_clean: pathLimpa, path_ambient: pathAmbiente, position: posicao,
    is_cover: (existentes ?? []).length === 0, width: foto.largura, height: foto.altura,
    alt_text: String(dados.get("alt") ?? "").slice(0, 200),
  });
  if (error) {
    await supabase.storage.from("produtos").remove([pathLimpa, pathAmbiente]);
    return NextResponse.json({ erro: "Não consegui registrar a foto." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, avisos: foto.avisos });
}
