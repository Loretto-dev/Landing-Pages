import "server-only";
import { urlImagem } from "@/lib/catalogo";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { descricaoTexto, montarItem, pedidoParaImportacao } from "./ml";
import { ErroPermanente, mlConfigurado, mlFetch, tokenValido } from "./ml-api";

type Job = { id: string; channel_id: string; kind: string; payload: Record<string, unknown> };
type Admin = NonNullable<ReturnType<typeof criarClienteAdmin>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function listing(admin: Admin, variantId: string) {
  const { data } = await admin.from("channel_listings").select("id,external_id,status,price_cents,promo_price_cents,safety_stock").eq("variant_id", variantId).eq("channel_id", "mercadolivre").maybeSingle();
  return data;
}
async function disponivel(admin: Admin, variantId: string): Promise<number> {
  const { data } = await admin.rpc("available_stock", { p_variant: variantId, p_channel: "mercadolivre" });
  return Number(data ?? 0);
}
const efetivo = (l: { price_cents: number | null; promo_price_cents: number | null }) => l.promo_price_cents ?? l.price_cents ?? 0;

async function publicar(admin: Admin, variantId: string) {
  const l = await listing(admin, variantId);
  if (!l?.price_cents) throw new ErroPermanente("sem_preco");
  const { data: v } = await admin.from("variants").select("sku,attributes,gtin,products(title,description_html,product_images(path_clean,is_cover,position))").eq("id", variantId).single();
  const p = v?.products as unknown as { title: string; description_html: string; product_images: { path_clean: string; is_cover: boolean; position: number }[] } | null;
  if (!v || !p) throw new ErroPermanente("variacao_nao_existe");
  const { data: canal } = await admin.from("channels").select("settings").eq("id", "mercadolivre").single();
  const categoriaId = String((canal?.settings as { categoria_padrao?: string } | null)?.categoria_padrao ?? "");
  const fotos = [...p.product_images].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.position - b.position).map((i) => urlImagem(i.path_clean));
  let corpo;
  try {
    corpo = montarItem({ sku: v.sku, titulo: p.title, atributos: (v.attributes ?? {}) as Record<string, string>, descricao: p.description_html, precoCents: efetivo(l), estoque: await disponivel(admin, variantId), fotos, categoriaId, gtin: v.gtin });
  } catch (e) {
    throw new ErroPermanente(e instanceof Error ? e.message : "dados_invalidos");
  }
  const criado = await mlFetch<{ id: string; permalink?: string }>("/items", { method: "POST", body: corpo });
  await admin.from("channel_listings").update({ external_id: criado.id, status: "publicado", url: criado.permalink ?? null, published_stock: corpo.available_quantity, last_sync_at: new Date().toISOString(), last_error: null }).eq("id", l.id);
  await mlFetch(`/items/${criado.id}/description`, { method: "POST", body: { plain_text: descricaoTexto(p.description_html) || p.title } }).catch(() => undefined);
}

async function enviar(admin: Admin, variantId: string, o: "estoque" | "preco") {
  const l = await listing(admin, variantId);
  if (!l?.external_id || l.status !== "publicado") return;
  const qtd = await disponivel(admin, variantId);
  const corpo = o === "estoque" ? { available_quantity: qtd } : { price: efetivo(l) / 100 };
  await mlFetch(`/items/${l.external_id}`, { method: "PUT", body: corpo });
  await admin.from("channel_listings").update({ last_sync_at: new Date().toISOString(), last_error: null, ...(o === "estoque" ? { published_stock: qtd } : {}) }).eq("id", l.id);
}

async function importarPedido(admin: Admin, recurso: string) {
  const m = recurso.match(/^\/orders\/(\d{1,20})$/);
  if (!m) throw new ErroPermanente("recurso_nao_suportado");
  const pedido = await mlFetch<Parameters<typeof pedidoParaImportacao>[0]>(`/orders/${m[1]}`);
  const dados = pedidoParaImportacao(pedido);
  if (dados.items.length === 0) throw new ErroPermanente("pedido_sem_itens");
  const { data, error } = await admin.rpc("import_channel_order", { p_channel: "mercadolivre", p_external_id: m[1], p_data: dados });
  if (error) throw new Error("importar_falhou");
  if (dados.status === "cancelado" || data === "ja_importado") {
    if (dados.status === "cancelado") await admin.rpc("cancel_channel_order", { p_channel: "mercadolivre", p_external_id: m[1] });
  }
}

async function executar(admin: Admin, j: Job) {
  if (!mlConfigurado() || !(await tokenValido())) return "simulado";
  const variantId = String(j.payload.variant_id ?? "");
  switch (j.kind) {
    case "publicar": if (!UUID.test(variantId)) throw new ErroPermanente("variante_invalida"); await publicar(admin, variantId); break;
    case "enviar_estoque": if (!UUID.test(variantId)) throw new ErroPermanente("variante_invalida"); await enviar(admin, variantId, "estoque"); break;
    case "enviar_preco": if (!UUID.test(variantId)) throw new ErroPermanente("variante_invalida"); await enviar(admin, variantId, "preco"); break;
    case "importar_pedido": await importarPedido(admin, String(j.payload.resource ?? "")); break;
    default: throw new ErroPermanente(`tipo_desconhecido:${j.kind}`);
  }
  return "ok";
}

/** Processa ate `max` jobs. Sem conexao com o canal, o job e dado como feito em "simulado" (nada foi enviado). */
export async function processarFila(max = 20): Promise<{ feitos: number; simulados: number; falhas: number }> {
  const admin = criarClienteAdmin();
  const r = { feitos: 0, simulados: 0, falhas: 0 };
  if (!admin) return r;
  for (let n = 0; n < max; n++) {
    const { data } = await admin.rpc("claim_sync_job");
    const job = (Array.isArray(data) ? data[0] : data) as Job | undefined;
    if (!job) break;
    try {
      if (job.channel_id !== "mercadolivre") throw new ErroPermanente("canal_ainda_nao_suportado");
      const res = await executar(admin, job);
      await admin.from("sync_jobs").update({ status: "feito", locked_at: null, last_error: res === "simulado" ? "simulado: canal nao conectado, nada foi enviado" : null }).eq("id", job.id);
      if (res === "simulado") r.simulados++; else r.feitos++;
    } catch (e) {
      const msg = (e instanceof Error ? e.message : "erro").slice(0, 400);
      r.falhas++;
      if (e instanceof ErroPermanente) await admin.from("sync_jobs").update({ status: "falhou", locked_at: null, last_error: msg }).eq("id", job.id);
      else await admin.rpc("fail_sync_job", { p_id: job.id, p_error: msg });
      if (job.kind !== "importar_pedido" && UUID.test(String(job.payload.variant_id ?? ""))) {
        await admin.from("channel_listings").update({ last_error: msg, ...(job.kind === "publicar" ? { status: "erro" } : {}) }).eq("variant_id", job.payload.variant_id as string).eq("channel_id", job.channel_id);
      }
    }
  }
  return r;
}
