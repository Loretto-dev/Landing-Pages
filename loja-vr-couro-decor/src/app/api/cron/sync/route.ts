import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { processarFila } from "@/lib/canais/fila";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

function igual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Chamado de tempos em tempos (Vercel Cron ou outro agendador) com "Authorization: Bearer CRON_SECRET". */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  const dado = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!segredo || segredo.length < 16 || !igual(dado, segredo)) return NextResponse.json({ erro: "nao autorizado" }, { status: 401 });
  const admin = criarClienteAdmin();
  const expirados = admin ? await admin.rpc("expire_unpaid_orders") : null;
  const fila = await processarFila(20);
  return NextResponse.json({ ok: true, fila, expirados: expirados?.data ?? null });
}
