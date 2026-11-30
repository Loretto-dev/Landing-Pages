"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirEquipe } from "@/lib/admin-auth";
import { criarClienteAdmin } from "@/lib/supabase/admin";

// Caminhos permitidos. Cancelar pedido pago e estornar dinheiro NAO e feito aqui: exige conferir no Mercado Pago.
const PROXIMOS: Record<string, string[]> = { a_separar: ["embalado"], embalado: ["enviado", "a_separar"], enviado: ["entregue"], sem_estoque: ["a_separar"] };

const esquema = z.object({
  id: z.string().uuid(),
  novo: z.enum(["a_separar", "embalado", "enviado", "entregue"]),
  rastreio: z.string().trim().max(40).regex(/^[A-Za-z0-9-]*$/, "Código de rastreio: só letras, números e hífen.").optional(),
});

export async function mudarStatus(dados: FormData) {
  const equipe = await exigirEquipe();
  const l = esquema.safeParse({ id: dados.get("id"), novo: dados.get("novo"), rastreio: String(dados.get("rastreio") ?? "") });
  const base = `/admin/pedidos/${String(dados.get("id") ?? "")}`;
  if (!l.success) redirect(`${base}?erro=${encodeURIComponent(l.error.issues[0]?.message ?? "Dados inválidos.")}`);
  const admin = criarClienteAdmin();
  if (!admin) redirect(`${base}?erro=${encodeURIComponent("Chave de serviço não configurada.")}`);
  const { data: o } = await admin.from("orders").select("status,payment_status,notes").eq("id", l.data.id).single();
  if (!o || o.payment_status !== "pago" || !(PROXIMOS[o.status] ?? []).includes(l.data.novo)) redirect(`${base}?erro=${encodeURIComponent("Essa mudança não é permitida agora.")}`);
  const patch: Record<string, unknown> = { status: l.data.novo, updated_at: new Date().toISOString(), notes: `${o.notes ? o.notes + "\n" : ""}${new Date().toISOString().slice(0, 16)} ${equipe.email}: ${o.status} -> ${l.data.novo}` };
  if (l.data.novo === "enviado") {
    if (!l.data.rastreio) redirect(`${base}?erro=${encodeURIComponent("Informe o código de rastreio para marcar como enviado.")}`);
    patch.tracking_code = l.data.rastreio;
  }
  if (l.data.novo === "a_separar" && o.status === "sem_estoque") patch.needs_manual_review = false;
  await admin.from("orders").update(patch).eq("id", l.data.id);
  revalidatePath("/admin/pedidos");
  redirect(`${base}?ok=${encodeURIComponent("Pedido atualizado.")}`);
}
