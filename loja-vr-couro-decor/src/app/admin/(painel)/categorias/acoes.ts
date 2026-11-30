"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirEquipe } from "@/lib/admin-auth";
import { criarClienteServidor } from "@/lib/supabase/server";

const nome = z.string().trim().min(2, "O nome precisa ter pelo menos 2 letras.").max(60, "O nome passa de 60 letras.");
const idz = z.string().uuid();

function volta(tipo: "ok" | "erro", msg: string): never {
  redirect(`/admin/categorias?${tipo}=${encodeURIComponent(msg)}`);
}
function atualizar() {
  revalidatePath("/admin/categorias");
  revalidatePath("/");
}

export async function criarCategoria(dados: FormData) {
  await exigirEquipe();
  const n = nome.safeParse(dados.get("nome"));
  if (!n.success) volta("erro", n.error.issues[0].message);
  const supabase = (await criarClienteServidor())!;
  const { data: ultima } = await supabase.from("categories").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("categories").insert({ name: n.data, position: (ultima?.position ?? 0) + 1 });
  if (error) volta("erro", error.code === "23505" ? "Já existe uma categoria com esse nome." : "Não consegui salvar. Tente de novo.");
  atualizar();
  volta("ok", `Categoria "${n.data}" criada.`);
}

export async function renomearCategoria(dados: FormData) {
  await exigirEquipe();
  const id = idz.safeParse(dados.get("id"));
  const n = nome.safeParse(dados.get("nome"));
  if (!id.success) volta("erro", "Categoria não encontrada.");
  if (!n.success) volta("erro", n.error.issues[0].message);
  const supabase = (await criarClienteServidor())!;
  const { error } = await supabase.from("categories").update({ name: n.data }).eq("id", id.data);
  if (error) volta("erro", "Não consegui salvar. Tente de novo.");
  atualizar();
  volta("ok", "Nome atualizado.");
}

export async function alternarCategoria(dados: FormData) {
  await exigirEquipe();
  const id = idz.safeParse(dados.get("id"));
  if (!id.success) volta("erro", "Categoria não encontrada.");
  const ativa = dados.get("ativa") === "1";
  const supabase = (await criarClienteServidor())!;
  await supabase.from("categories").update({ active: ativa }).eq("id", id.data);
  atualizar();
  volta("ok", ativa ? "Categoria aparece na loja." : "Categoria escondida da loja.");
}

export async function moverCategoria(dados: FormData) {
  await exigirEquipe();
  const id = idz.safeParse(dados.get("id"));
  if (!id.success) volta("erro", "Categoria não encontrada.");
  const delta = dados.get("sentido") === "cima" ? -1 : 1;
  const supabase = (await criarClienteServidor())!;
  const { data: todas } = await supabase.from("categories").select("id,position").order("position").order("name");
  const lista = todas ?? [];
  const i = lista.findIndex((c) => c.id === id.data);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= lista.length) volta("ok", "Ordem mantida.");
  [lista[i], lista[j]] = [lista[j], lista[i]];
  await Promise.all(lista.map((c, k) => supabase.from("categories").update({ position: k + 1 }).eq("id", c.id)));
  atualizar();
  volta("ok", "Ordem atualizada.");
}

export async function excluirCategoria(dados: FormData) {
  await exigirEquipe();
  const id = idz.safeParse(dados.get("id"));
  if (!id.success) volta("erro", "Categoria não encontrada.");
  const supabase = (await criarClienteServidor())!;
  const { error } = await supabase.from("categories").delete().eq("id", id.data);
  if (error) volta("erro", "Não consegui excluir. Tente de novo.");
  atualizar();
  volta("ok", "Categoria excluída. Os produtos dela ficaram sem categoria.");
}
