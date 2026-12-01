import "server-only";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/server";
import { lerAjustes, type Ajustes } from "./config";

/** Ajustes publicos da loja (frete, desconto no Pix). Le com a chave do servidor para nao depender de permissao do visitante. */
export async function carregarAjustes(): Promise<Ajustes> {
  const admin = criarClienteAdmin();
  const cliente = admin ?? (await criarClienteServidor());
  if (!cliente) return lerAjustes({});
  const { data } = await cliente.from("channels").select("settings").eq("id", "loja").maybeSingle();
  return lerAjustes(data?.settings);
}
