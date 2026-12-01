import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { equipeOuNull } from "@/lib/admin-auth";
import { conectarComCodigo, mlConfigurado } from "@/lib/canais/ml-api";

export const runtime = "nodejs";
const volta = (req: Request, tipo: "ok" | "erro", msg: string) => NextResponse.redirect(new URL(`/admin/canais?${tipo}=${encodeURIComponent(msg)}`, req.url));

/** Volta do Mercado Livre: confere quem esta logado (so o dono), confere o "state" e troca o codigo pelos tokens. */
export async function GET(req: Request) {
  const eu = await equipeOuNull();
  if (!eu || eu.papel !== "dono") return NextResponse.redirect(new URL("/admin/login", req.url));
  if (!mlConfigurado()) return volta(req, "erro", "Faltam as chaves do Mercado Livre no servidor.");
  const url = new URL(req.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const jar = await cookies();
  const guardado = jar.get("ml_state")?.value ?? "";
  jar.delete("ml_state");
  const a = Buffer.from(state), b = Buffer.from(guardado);
  if (!guardado || a.length !== b.length || !timingSafeEqual(a, b)) return volta(req, "erro", "Conexão recusada: confirmação de segurança não bateu. Tente de novo.");
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(code)) return volta(req, "erro", "O Mercado Livre não devolveu um código válido.");
  try {
    const base = (process.env.NEXT_PUBLIC_SITE_URL ?? url.origin).replace(/\/$/, "");
    await conectarComCodigo(code, `${base}/api/canais/mercadolivre/callback`);
  } catch {
    return volta(req, "erro", "Não consegui conectar com o Mercado Livre. Confira o ID e a chave do app.");
  }
  return volta(req, "ok", "Mercado Livre conectado.");
}
