import "server-only";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { formatarReais } from "@/lib/dinheiro";
import { NOME } from "@/lib/site";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Envia pelo Resend. Sem chave configurada, nao envia nada e devolve false (a loja continua funcionando). */
export async function enviarEmail(para: string, assunto: string, html: string): Promise<boolean> {
  const chave = process.env.RESEND_API_KEY, de = process.env.EMAIL_FROM;
  if (!chave || !de) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${chave}`, "content-type": "application/json" },
      body: JSON.stringify({ from: de, to: [para], subject: assunto, html }),
      signal: AbortSignal.timeout(10_000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

type Quando = "recebido" | "pago";

/** E-mail do pedido. Nunca derruba o fluxo da compra: qualquer falha so devolve false. */
export async function emailDoPedido(pedidoId: string, quando: Quando): Promise<boolean> {
  try {
    const admin = criarClienteAdmin();
    if (!admin) return false;
    const { data: o } = await admin.from("orders").select("order_number,public_token,total_cents,shipping_cents,discount_cents,customers(name,email),order_items(title,quantity,unit_price_cents)").eq("id", pedidoId).single();
    const cli = o?.customers as unknown as { name: string; email: string } | null;
    if (!o || !cli?.email) return false;
    const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
    const itens = (o.order_items as { title: string; quantity: number; unit_price_cents: number }[]).map((i) => `<li>${i.quantity}x ${esc(i.title)} - ${formatarReais(i.unit_price_cents * i.quantity)}</li>`).join("");
    const titulo = quando === "pago" ? `Pagamento confirmado: pedido ${o.order_number}` : `Recebemos seu pedido ${o.order_number}`;
    const texto = quando === "pago" ? "Seu pagamento foi confirmado. Já estamos separando seu pedido." : "Seu pedido foi registrado. Assim que o pagamento for confirmado, avisamos por aqui.";
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#2B1810"><h2>${esc(NOME)}</h2><p>Olá, ${esc(cli.name.split(" ")[0])}!</p><p>${texto}</p><ul>${itens}</ul><p>Frete: ${formatarReais(o.shipping_cents)}${o.discount_cents ? ` · Desconto: -${formatarReais(o.discount_cents)}` : ""}<br><strong>Total: ${formatarReais(o.total_cents)}</strong></p><p><a href="${base}/pedido/${o.public_token}">Acompanhar meu pedido</a></p></div>`;
    return await enviarEmail(cli.email, titulo, html);
  } catch {
    return false;
  }
}
