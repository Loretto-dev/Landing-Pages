import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a chave secreta: ignora RLS. SO para codigo de servidor que ja confirmou
 * quem esta chamando (webhooks assinados, acoes do painel depois de checar a equipe, filas).
 * Nunca importe isto em componente de cliente.
 */
export function criarClienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !chave) return null;
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
