import { NextResponse } from "next/server";
import { notificacaoValida } from "@/lib/canais/ml";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { decifrar } from "@/lib/cripto";

export const runtime = "nodejs";

/**
 * O Mercado Livre nao assina as notificacoes. Por isso: so aceitamos as do nosso app e do nosso vendedor,
 * guardamos o evento e entramos na fila. O pedido de verdade e buscado na API pelo processador (nunca confiamos no corpo).
 */
export async function POST(req: Request) {
  const admin = criarClienteAdmin();
  const appId = process.env.ML_CLIENT_ID;
  if (!admin || !appId) return NextResponse.json({ erro: "canal nao configurado" }, { status: 503 });
  const bruto = await req.text();
  if (bruto.length > 4000) return NextResponse.json({ erro: "grande" }, { status: 413 });
  const corpo = (() => { try { return JSON.parse(bruto); } catch { return null; } })();

  const { data: cred } = await admin.from("channel_credentials").select("ciphertext").eq("channel_id", "mercadolivre").maybeSingle();
  if (!cred) return NextResponse.json({ erro: "canal nao conectado" }, { status: 503 });
  const userId = (JSON.parse(decifrar(cred.ciphertext)) as { userId: string }).userId;
  const n = notificacaoValida(corpo, { appId, userId });
  if (!n) return NextResponse.json({ erro: "invalido" }, { status: 400 });

  const idEvento = String((corpo as { _id?: string })._id ?? `${n.topico}:${n.recurso}:${(corpo as { sent?: string }).sent ?? ""}`).slice(0, 120);
  const { error } = await admin.from("webhook_events").insert({ channel_id: "mercadolivre", topic: n.topico, external_event_id: idEvento, payload: { recurso: n.recurso, topico: n.topico } });
  if (error?.code === "23505") return NextResponse.json({ ok: true, repetido: true });
  if (error) return NextResponse.json({ erro: "nao gravou" }, { status: 500 });

  if (n.topico.startsWith("orders")) {
    await admin.rpc("enqueue_sync_job", { p_channel: "mercadolivre", p_kind: "importar_pedido", p_payload: { resource: n.recurso }, p_key: `pedido:${n.recurso}`, p_priority: 1 });
  }
  return NextResponse.json({ ok: true });
}
