"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe } from "@/lib/admin-auth";
import { ajustesZ } from "@/lib/loja/config";
import { parseReais } from "@/lib/dinheiro";
import { criarClienteServidor } from "@/lib/supabase/server";

function volta(tipo: "ok" | "erro", msg: string): never {
  redirect(`/admin/loja?${tipo}=${encodeURIComponent(msg)}`);
}

function dinheiro(v: FormDataEntryValue | null): number | null {
  const t = String(v ?? "").trim();
  if (!t) return null;
  const c = parseReais(t);
  return c;
}

/** Salva os ajustes da loja. So o dono muda (a regra do banco tambem barra a equipe). Fica no historico (audit_log). */
export async function salvarAjustes(dados: FormData) {
  const eu = await exigirEquipe();
  if (eu.papel !== "dono") volta("erro", "Só o dono da loja pode mudar estes ajustes.");

  const frete = dinheiro(dados.get("frete_fixo"));
  const gratis = dinheiro(dados.get("frete_gratis_acima"));
  const pct = Number(String(dados.get("desconto_pix") ?? "0").replace(",", "."));
  const simulado = dados.get("pagamento_simulado") === "1";

  if (dados.get("confirmar") !== "1" && !simulado) {
    volta("erro", "Para receber pagamento de verdade, marque a confirmação.");
  }

  const r = ajustesZ.safeParse({
    frete_fixo_cents: frete ?? 0,
    frete_gratis_acima_cents: gratis,
    prazo_dias: Number(dados.get("prazo_dias")),
    retirada_ativa: dados.get("retirada_ativa") === "1",
    desconto_pix_pct: Number.isFinite(pct) ? pct : NaN,
    pagamento_simulado: simulado,
  });
  if (!r.success) volta("erro", "Confira os valores: algum número está fora do permitido.");

  const supabase = (await criarClienteServidor())!;
  const { error } = await supabase.from("channels").update({ settings: r.data }).eq("id", "loja");
  if (error) volta("erro", "Não consegui salvar. Tente de novo.");
  revalidatePath("/admin/loja");
  revalidatePath("/checkout");
  volta("ok", "Ajustes salvos.");
}
