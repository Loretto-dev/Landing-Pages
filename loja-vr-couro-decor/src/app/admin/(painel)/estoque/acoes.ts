"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirEquipe } from "@/lib/admin-auth";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/server";

const esquema = z.object({
  variante: z.string().uuid(),
  tipo: z.enum(["entrada", "saida", "contagem"]),
  qtd: z.coerce.number().int("Use um número inteiro.").min(0, "Não use sinal de menos.").max(100_000, "Quantidade grande demais."),
  motivo: z.string().trim().min(3, "Explique o motivo em poucas palavras.").max(200),
  chave: z.string().uuid(),
});

function volta(tipo: "ok" | "erro", msg: string): never {
  redirect(`/admin/estoque?${tipo}=${encodeURIComponent(msg)}`);
}

export async function ajustarEstoque(dados: FormData) {
  const equipe = await exigirEquipe();
  const lido = esquema.safeParse(Object.fromEntries(dados));
  if (!lido.success) volta("erro", lido.error.issues[0]?.message ?? "Confira os campos.");
  const e = lido.data;

  const supabase = (await criarClienteServidor())!;
  const admin = criarClienteAdmin();
  if (!admin) volta("erro", "A chave de serviço do Supabase ainda não foi configurada.");
  const { data: local } = await supabase.from("stock_locations").select("id").eq("is_default", true).single();
  const { data: v } = await supabase.from("variants").select("id,sku").eq("id", e.variante).maybeSingle();
  if (!local || !v) volta("erro", "Variação não encontrada.");
  const { data: saldo } = await supabase.from("inventory_items").select("on_hand").eq("variant_id", v.id).eq("location_id", local.id).maybeSingle();
  const atual = saldo?.on_hand ?? 0;

  let kind: "entrada" | "ajuste";
  let qtd: number;
  if (e.tipo === "entrada") { kind = "entrada"; qtd = e.qtd; }
  else if (e.tipo === "saida") { kind = "ajuste"; qtd = -e.qtd; }
  else { kind = "ajuste"; qtd = e.qtd - atual; }
  if (qtd === 0) volta("ok", "Nada mudou: a quantidade já era essa.");

  const { data, error } = await admin.rpc("apply_stock_movement", {
    p_variant: v.id, p_location: local.id, p_kind: kind, p_qty: qtd, p_reason: e.motivo, p_user: equipe.userId, p_key: `painel:${e.chave}`,
  });
  if (error) volta("erro", "Não consegui ajustar o estoque. Tente de novo.");
  const r = (Array.isArray(data) ? data[0] : data) as { ok: boolean; code: string } | null;
  if (!r || (!r.ok && r.code === "sem_estoque")) volta("erro", "Não pode tirar mais do que existe disponível.");
  if (!r.ok) volta("erro", "Quantidade inválida.");
  if (r.code === "duplicado") volta("ok", "Esse ajuste já tinha sido feito.");
  revalidatePath("/admin/estoque");
  revalidatePath("/admin/produtos");
  volta("ok", `Estoque de ${v.sku} ajustado.`);
}
