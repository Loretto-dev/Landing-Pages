import "server-only";
import { cifrar, decifrar } from "@/lib/cripto";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { ML_API } from "./ml";

/** O canal so funciona com as 3 variaveis. Sem elas tudo fica em simulacao e nada sai do servidor. */
export function mlConfigurado(): boolean {
  return Boolean(process.env.ML_CLIENT_ID && process.env.ML_CLIENT_SECRET && process.env.CHANNEL_TOKEN_ENCRYPTION_KEY);
}

export class ErroPermanente extends Error {}

type Tokens = { access: string; refresh: string; userId: string };

async function gravarTokens(t: Tokens, expiraEmSeg: number) {
  const admin = criarClienteAdmin();
  if (!admin) throw new Error("servidor_sem_chave");
  const { error } = await admin.from("channel_credentials").upsert({
    channel_id: "mercadolivre", ciphertext: cifrar(JSON.stringify(t)), expires_at: new Date(Date.now() + expiraEmSeg * 1000).toISOString(), scopes: ["offline_access", "read", "write"], updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("nao_gravou_tokens");
}

async function pedirToken(corpo: Record<string, string>) {
  const r = await fetch(`${ML_API}/oauth/token`, {
    method: "POST", headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.ML_CLIENT_ID!, client_secret: process.env.ML_CLIENT_SECRET!, ...corpo }), signal: AbortSignal.timeout(15000),
  });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; user_id?: number | string; expires_in?: number };
  if (!r.ok || !j.access_token || !j.refresh_token) throw new Error(`ml_oauth_${r.status}`);
  return j;
}

/** Troca o codigo devolvido pelo ML pelos tokens e guarda tudo criptografado. */
export async function conectarComCodigo(code: string, redirectUri: string): Promise<string> {
  const j = await pedirToken({ grant_type: "authorization_code", code, redirect_uri: redirectUri });
  const userId = String(j.user_id ?? "");
  await gravarTokens({ access: j.access_token!, refresh: j.refresh_token!, userId }, j.expires_in ?? 21600);
  return userId;
}

/** Devolve um token valido (renova se faltar menos de 5 minutos). O refresh token do ML so vale uma vez, entao gravamos o novo na hora. */
export async function tokenValido(): Promise<Tokens | null> {
  if (!mlConfigurado()) return null;
  const admin = criarClienteAdmin();
  if (!admin) return null;
  const { data } = await admin.from("channel_credentials").select("ciphertext,expires_at").eq("channel_id", "mercadolivre").maybeSingle();
  if (!data) return null;
  const t = JSON.parse(decifrar(data.ciphertext)) as Tokens;
  if (new Date(data.expires_at ?? 0).getTime() - Date.now() > 5 * 60_000) return t;
  const j = await pedirToken({ grant_type: "refresh_token", refresh_token: t.refresh });
  const novo = { access: j.access_token!, refresh: j.refresh_token!, userId: t.userId };
  await gravarTokens(novo, j.expires_in ?? 21600);
  return novo;
}

export async function desconectar() {
  const admin = criarClienteAdmin();
  await admin?.from("channel_credentials").delete().eq("channel_id", "mercadolivre");
}

/** Chamada autenticada. Erros 4xx (exceto 429) sao permanentes: repetir nao adianta. */
export async function mlFetch<T = unknown>(caminho: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const t = await tokenValido();
  if (!t) throw new ErroPermanente("canal_nao_conectado");
  if (!caminho.startsWith("/")) throw new ErroPermanente("caminho_invalido");
  const r = await fetch(`${ML_API}${caminho}`, {
    method: init.method ?? "GET", redirect: "error",
    headers: { authorization: `Bearer ${t.access}`, accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined, signal: AbortSignal.timeout(20000),
  });
  const texto = await r.text();
  if (!r.ok) {
    const msg = `ml_${r.status}: ${texto.slice(0, 300)}`;
    if (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 408) throw new ErroPermanente(msg);
    throw new Error(msg);
  }
  return (texto ? JSON.parse(texto) : {}) as T;
}
