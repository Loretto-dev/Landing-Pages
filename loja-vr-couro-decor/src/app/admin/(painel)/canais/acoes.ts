"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirEquipe } from "@/lib/admin-auth";
import { urlAutorizacao } from "@/lib/canais/ml";
import { desconectar, mlConfigurado } from "@/lib/canais/ml-api";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/server";

function volta(tipo: "ok" | "erro", msg: string): never {
  redirect(`/admin/canais?${tipo}=${encodeURIComponent(msg)}`);
}
async function exigirDono() {
  const eu = await exigirEquipe();
  if (eu.papel !== "dono") volta("erro", "Só o dono da loja pode mexer nos canais.");
}

export async function conectarML() {
  await exigirDono();
  if (!mlConfigurado()) volta("erro", "Faltam as chaves do Mercado Livre no servidor. Veja o passo a passo abaixo.");
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("ml_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/api/canais" });
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  redirect(urlAutorizacao(process.env.ML_CLIENT_ID!, `${base}/api/canais/mercadolivre/callback`, state));
}

export async function desconectarML(dados: FormData) {
  await exigirDono();
  if (dados.get("confirmar") !== "1") volta("erro", "Marque a confirmação para desconectar.");
  await desconectar();
  await criarClienteAdmin()?.from("audit_log").insert({ action: "desconectar", entity: "channel", entity_id: "mercadolivre" });
  revalidatePath("/admin/canais");
  volta("ok", "Mercado Livre desconectado. Os anúncios continuam no ar até você pausá-los lá.");
}

export async function salvarCategoriaML(dados: FormData) {
  await exigirDono();
  const c = z.string().trim().regex(/^MLB\d{1,10}$/, "Use o código da categoria, como MLB1234.").safeParse(dados.get("categoria"));
  if (!c.success) volta("erro", c.error.issues[0].message);
  const supabase = (await criarClienteServidor())!;
  const { data: canal } = await supabase.from("channels").select("settings").eq("id", "mercadolivre").single();
  const { error } = await supabase.from("channels").update({ settings: { ...((canal?.settings as object) ?? {}), categoria_padrao: c.data } }).eq("id", "mercadolivre");
  if (error) volta("erro", "Não consegui salvar.");
  volta("ok", "Categoria padrão salva.");
}

/** Pede para publicar uma variação no Mercado Livre. Quem publica de fato e a fila. */
export async function publicarML(dados: FormData) {
  await exigirDono();
  const id = z.string().uuid().safeParse(dados.get("variante"));
  if (!id.success) volta("erro", "Variação não encontrada.");
  const supabase = (await criarClienteServidor())!;
  const { data: l } = await supabase.from("channel_listings").select("price_cents,status").eq("variant_id", id.data).eq("channel_id", "mercadolivre").maybeSingle();
  if (!l?.price_cents) volta("erro", "Defina o preço do Mercado Livre na aba Preços antes de publicar.");
  const admin = criarClienteAdmin();
  if (!admin) volta("erro", "O servidor ainda não tem a chave secreta do Supabase.");
  const { error } = await admin.rpc("enqueue_sync_job", { p_channel: "mercadolivre", p_kind: "publicar", p_payload: { variant_id: id.data }, p_key: `publicar:${id.data}` });
  if (error) volta("erro", "Não consegui colocar na fila.");
  revalidatePath("/admin/canais");
  volta("ok", "Pedido de publicação na fila. Ele sai no próximo ciclo da fila.");
}
