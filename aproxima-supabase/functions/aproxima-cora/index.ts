// Aproxima x Cora (Integração Direta): cobrança Pix, consulta e webhook de pagamento.
// Segredos (Supabase > Edge Functions > Secrets): CORA_CLIENT_ID, CORA_CERT, CORA_KEY.
// Opcional: CORA_BASE (padrão produção). Ações de admin exigem x-admin = aproxima_config.cora_admin.
// (Sem uso desde 05/11/2026: o pagamento é Pix estático. Mantida para o caso de voltar à API do Cora.)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const PRECO_CENTAVOS = 14990;
const BASE = (Deno.env.get("CORA_BASE") || "https://matls-clients.api.cora.com.br").replace(/\/$/, "");
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-admin",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "content-type": "application/json" } });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const pem = (v?: string) => (v || "").replace(/\\n/g, "\n").trim() + "\n";
const configurado = () => !!(Deno.env.get("CORA_CLIENT_ID") && Deno.env.get("CORA_CERT") && Deno.env.get("CORA_KEY"));

let http: Deno.HttpClient | null = null;
let token: { v: string; ate: number } | null = null;

function cliente() {
  if (!http) http = Deno.createHttpClient({ cert: pem(Deno.env.get("CORA_CERT")), key: pem(Deno.env.get("CORA_KEY")) });
  return http;
}

async function obterToken() {
  if (token && token.ate > Date.now()) return token.v;
  const r = await fetch(BASE + "/token", {
    method: "POST",
    client: cliente(),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: Deno.env.get("CORA_CLIENT_ID")! }),
  } as RequestInit);
  const t = await r.json().catch(() => ({}));
  if (!r.ok || !t.access_token) throw new Error("token " + r.status + " " + JSON.stringify(t).slice(0, 300));
  token = { v: t.access_token, ate: Date.now() + ((t.expires_in || 3600) - 120) * 1000 };
  return token.v;
}

async function cora(path: string, init: RequestInit = {}) {
  const h = new Headers(init.headers);
  h.set("Authorization", "Bearer " + (await obterToken()));
  if (init.body) h.set("Content-Type", "application/json");
  const r = await fetch(BASE + path, { ...init, headers: h, client: cliente() } as RequestInit);
  const txt = await r.text();
  let corpo: any = {};
  try { corpo = txt ? JSON.parse(txt) : {}; } catch { corpo = { raw: txt.slice(0, 300) }; }
  if (!r.ok) throw new Error(path + " " + r.status + " " + JSON.stringify(corpo).slice(0, 400));
  return corpo;
}

const digitos = (s: unknown) => String(s ?? "").replace(/\D/g, "");
function cpfOk(c: string) {
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (const n of [9, 10]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i);
    if (((s * 10) % 11) % 10 !== +c[n]) return false;
  }
  return true;
}
function cnpjOk(c: string) {
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (n: number) => {
    const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = p.reduce((a, w, i) => a + +c[i] * w, 0) % 11;
    return s < 2 ? 0 : 11 - s;
  };
  return calc(12) === +c[12] && calc(13) === +c[13];
}
const uuidOk = (s: unknown) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ""));

function amanhaSP() {
  const d = new Date(Date.now() - 3 * 3600 * 1000 + 24 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

async function marcarPago(id: string, inv: any) {
  await db.from("aproxima_pedidos").update({ pagamento_conferido: true, pago_em: new Date().toISOString() })
    .eq("id", id).eq("pagamento_conferido", false);
  const { data } = await db.from("aproxima_pedidos").select("dados").eq("id", id).maybeSingle();
  const dados = { ...(data?.dados || {}), pagamento: { via: "cora", invoice: inv.id, status: inv.status, total_pago: inv.total_paid ?? null } };
  await db.from("aproxima_pedidos").update({ dados }).eq("id", id);
}

async function cobrar(b: any) {
  if (!uuidOk(b.id)) return json({ erro: "pedido_invalido" }, 400);
  const { data: p } = await db.from("aproxima_pedidos")
    .select("id,status,pagamento_conferido,dados,cora_invoice_id,cora_emv").eq("id", b.id).maybeSingle();
  if (!p || ["cancelado"].includes(p.status)) return json({ erro: "pedido_nao_encontrado" }, 404);
  if (p.pagamento_conferido) return json({ pago: true });
  if (!configurado()) return json({ erro: "nao_configurado" }, 503);

  if (p.cora_invoice_id && p.cora_emv) {
    const inv = await cora("/v2/invoices/" + p.cora_invoice_id).catch(() => null);
    if (inv?.status === "PAID") { await marcarPago(p.id, inv); return json({ pago: true }); }
    if (inv && ["OPEN", "LATE", "IN_PAYMENT"].includes(inv.status)) return json({ emv: p.cora_emv, valor: PRECO_CENTAVOS });
  }

  const doc = digitos(b.documento);
  const tipo = doc.length === 14 ? "CNPJ" : "CPF";
  if (!(tipo === "CPF" ? cpfOk(doc) : cnpjOk(doc))) return json({ erro: "documento_invalido" }, 400);
  const nome = String(b.nome || p.dados?.nome || "").trim().slice(0, 60);
  if (nome.length < 3) return json({ erro: "nome_invalido" }, 400);
  const email = String(b.email || p.dados?.email || "").trim();

  const corpo: any = {
    code: p.id,
    customer: { name: nome, document: { identity: doc, type: tipo } },
    services: [{ name: "Cartão Aproxima", description: "Cartão NFC com arte, página de links e QR Code", amount: PRECO_CENTAVOS }],
    payment_terms: { due_date: amanhaSP() },
    payment_forms: ["PIX"],
  };
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) corpo.customer.email = email;

  const inv = await cora("/v2/invoices/", {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify(corpo),
  });
  const emv = inv?.pix?.emv;
  if (!emv) throw new Error("sem pix.emv na resposta " + JSON.stringify(inv).slice(0, 300));
  const dados = { ...(p.dados || {}), documento_pagador: tipo };
  await db.from("aproxima_pedidos").update({ cora_invoice_id: inv.id, cora_emv: emv, dados }).eq("id", p.id);
  return json({ emv, valor: PRECO_CENTAVOS });
}

async function status(b: any) {
  if (!uuidOk(b.id)) return json({ erro: "pedido_invalido" }, 400);
  const { data: p } = await db.from("aproxima_pedidos").select("id,pagamento_conferido,cora_invoice_id").eq("id", b.id).maybeSingle();
  if (!p) return json({ erro: "pedido_nao_encontrado" }, 404);
  if (p.pagamento_conferido) return json({ pago: true });
  if (!p.cora_invoice_id || !configurado()) return json({ pago: false });
  const inv = await cora("/v2/invoices/" + p.cora_invoice_id).catch(() => null);
  if (inv?.status === "PAID") { await marcarPago(p.id, inv); return json({ pago: true }); }
  return json({ pago: false, situacao: inv?.status || null });
}

// Cora avisa com corpo vazio e cabeçalhos webhook-*. Não há assinatura: conferimos o boleto direto na API.
async function webhook(req: Request) {
  const inv_id = req.headers.get("webhook-resource-id") || "";
  if (!/^inv_[A-Za-z0-9]+$/.test(inv_id) || !configurado()) return json({ success: true });
  const { data: p } = await db.from("aproxima_pedidos").select("id,pagamento_conferido").eq("cora_invoice_id", inv_id).maybeSingle();
  if (p && !p.pagamento_conferido) {
    const inv = await cora("/v2/invoices/" + inv_id).catch(() => null);
    if (inv?.status === "PAID") await marcarPago(p.id, inv);
  }
  return json({ success: true });
}

async function admin(req: Request, b: any) {
  const { data: cfg } = await db.from("aproxima_config").select("valor").eq("chave", "cora_admin").maybeSingle();
  const chave = cfg?.valor;
  if (!chave || req.headers.get("x-admin") !== chave) return json({ erro: "proibido" }, 403);
  if (!configurado()) return json({ configurado: false });
  if (b.acao === "teste") { await obterToken(); return json({ configurado: true, token: "ok", base: BASE }); }
  if (b.acao === "listar_webhooks") return json(await cora("/endpoints/"));
  if (b.acao === "registrar_webhook") {
    const url = Deno.env.get("SUPABASE_URL") + "/functions/v1/aproxima-cora/webhook";
    return json(await cora("/endpoints/", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ url, resource: "invoice", trigger: "paid" }),
    }));
  }
  return json({ erro: "acao_desconhecida" }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const url = new URL(req.url);
  try {
    if (url.pathname.endsWith("/webhook")) return await webhook(req);
    if (req.method !== "POST") return json({ ok: true, configurado: configurado() });
    const b = await req.json().catch(() => ({}));
    if (b.acao === "cobrar") return await cobrar(b);
    if (b.acao === "status") return await status(b);
    return await admin(req, b);
  } catch (e) {
    console.error(String(e));
    return json({ erro: "falha_cora" }, 502);
  }
});
