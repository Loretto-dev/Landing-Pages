import "server-only";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";

export type Equipe = { userId: string; email: string; papel: "dono" | "equipe" };

/** Exige alguem logado E cadastrado na equipe. Do contrario manda para a tela de entrada. */
export async function exigirEquipe(): Promise<Equipe> {
  const supabase = await criarClienteServidor();
  if (!supabase) redirect("/admin/login");
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/admin/login");
  const { data: linha } = await supabase.from("staff").select("role").eq("user_id", userId).maybeSingle();
  if (!linha) redirect("/admin/login?erro=sem-acesso");
  return { userId, email: String(data?.claims?.email ?? ""), papel: linha.role as Equipe["papel"] };
}

/** Para rotas de API: devolve null em vez de redirecionar. */
export async function equipeOuNull(): Promise<Equipe | null> {
  const supabase = await criarClienteServidor();
  if (!supabase) return null;
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: linha } = await supabase.from("staff").select("role").eq("user_id", userId).maybeSingle();
  if (!linha) return null;
  return { userId, email: String(data?.claims?.email ?? ""), papel: linha.role as Equipe["papel"] };
}
