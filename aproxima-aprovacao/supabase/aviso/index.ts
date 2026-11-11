// Avisa o Elivelton por e-mail (Resend) e WhatsApp (CallMeBot) a cada resposta na página de aprovação.
// Quem chama é o gatilho do banco (pg_net) com {"id": "<id da resposta>"}. A função busca a resposta com a
// chave de serviço e só avisa uma vez, para respostas dos últimos 10 minutos (sem segredo compartilhado).
// Segredos (painel Supabase > Edge Functions > Secrets): RESEND_API_KEY + AVISO_EMAIL, CALLMEBOT_APIKEY + CALLMEBOT_PHONE.
// Canal sem segredo é pulado ("nao_configurado"). O resultado fica em aproxima_aprovacao_respostas.aviso_status.
import { createClient } from "jsr:@supabase/supabase-js@2";

type Aviso = { cliente: string; item: string; decisao: string; comentario: string | null; nome: string | null; quando: string; aprovados: number; total: number };

const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { "Content-Type": "application/json" } });
const env = (k: string) => (Deno.env.get(k) || "").trim();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

function texto(a: Aviso) {
  const ok = a.decisao === "aprovado";
  const linhas = [
    (ok ? "✅ APROVADO" : "✏️ PEDIU AJUSTES") + " · " + a.cliente,
    "Item: " + a.item,
    "Por: " + (a.nome || "(sem nome)") + " · " + a.quando,
  ];
  if (a.comentario) linhas.push("Comentário: " + a.comentario);
  linhas.push("Andamento: " + a.aprovados + " de " + a.total + " itens aprovados" + (a.aprovados === a.total ? ". Tudo aprovado!" : ""));
  return { assunto: (ok ? "Aprovado" : "Ajustes pedidos") + " · " + a.cliente + " · " + a.item, linhas };
}

async function email(a: Aviso) {
  const key = env("RESEND_API_KEY"), para = env("AVISO_EMAIL");
  if (!key || !para) return "nao_configurado";
  const t = texto(a);
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0C1B33">` +
    t.linhas.map((l, i) => i === 0 ? `<p style="font-size:18px;font-weight:bold;margin:0 0 12px">${esc(l)}</p>` : `<p style="margin:0 0 6px">${esc(l)}</p>`).join("") +
    `<p style="margin-top:18px;color:#5a6b85;font-size:13px">Aviso automático da página de aprovação Aproxima.</p></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("AVISO_REMETENTE") || "Aproxima <onboarding@resend.dev>", to: [para], subject: t.assunto, html, text: t.linhas.join("\n") }),
  });
  const corpo = await r.text();
  return r.ok ? "enviado" : "erro " + r.status + " " + corpo.slice(0, 200);
}

async function whatsapp(a: Aviso) {
  const key = env("CALLMEBOT_APIKEY"), fone = env("CALLMEBOT_PHONE").replace(/\D/g, "");
  if (!key || !fone) return "nao_configurado";
  const t = texto(a);
  const msg = "*" + t.linhas[0] + "*\n" + t.linhas.slice(1).join("\n");
  const r = await fetch("https://api.callmebot.com/whatsapp.php?phone=" + fone + "&text=" + encodeURIComponent(msg) + "&apikey=" + encodeURIComponent(key));
  const corpo = (await r.text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  return r.ok && !/error|invalid|not /i.test(corpo.slice(0, 300)) ? "enviado" : "erro " + r.status + " " + corpo.slice(0, 200);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  let id = "";
  try { id = String((await req.json()).id || ""); } catch { /* */ }
  if (!/^\d{1,18}$/.test(id) && !/^[0-9a-f-]{36}$/i.test(id)) return json({ erro: "id" }, 400);
  const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  // reserva o aviso (uma vez só, e só para resposta recente)
  const { data: r } = await sb.from("aproxima_aprovacao_respostas")
    .update({ avisado_em: new Date().toISOString(), aviso_status: "enviando" })
    .eq("id", id).is("avisado_em", null).gt("created_at", new Date(Date.now() - 10 * 60e3).toISOString())
    .select("id, aprovacao_id, item, decisao, comentario, nome, created_at").maybeSingle();
  if (!r) return json({ ok: false, motivo: "ja_avisado_ou_antigo" });
  const { data: ap } = await sb.from("aproxima_aprovacoes").select("cliente, itens").eq("id", r.aprovacao_id).single();
  const itens = (ap?.itens || []) as { id: string; titulo: string }[];
  const { data: todas } = await sb.from("aproxima_aprovacao_respostas").select("item, decisao, created_at").eq("aprovacao_id", r.aprovacao_id).order("created_at", { ascending: false });
  const ultima = new Map<string, string>();
  for (const x of todas || []) if (!ultima.has(x.item)) ultima.set(x.item, x.decisao);
  const a: Aviso = {
    cliente: ap?.cliente || "Cliente",
    item: itens.find((i) => i.id === r.item)?.titulo || r.item,
    decisao: r.decisao, comentario: r.comentario, nome: r.nome,
    quando: new Date(r.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }),
    aprovados: itens.filter((i) => ultima.get(i.id) === "aprovado").length, total: itens.length,
  };
  const [e, w] = await Promise.all([email(a).catch((x) => "erro " + x), whatsapp(a).catch((x) => "erro " + x)]);
  const status = "email: " + e + " | whatsapp: " + w;
  await sb.from("aproxima_aprovacao_respostas").update({ aviso_status: status.slice(0, 500) }).eq("id", id);
  return json({ ok: true, email: e, whatsapp: w });
});
