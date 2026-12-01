import { BotaoAcao, Titulo } from "@/components/ui";
import { aviso, caixa, campo, erroCaixa } from "@/components/campos";
import { exigirEquipe } from "@/lib/admin-auth";
import { mlConfigurado } from "@/lib/canais/ml-api";
import { criarClienteServidor } from "@/lib/supabase/server";
import { conectarML, desconectarML, publicarML, salvarCategoriaML } from "./acoes";

const rotuloJob: Record<string, string> = { publicar: "Publicar anúncio", enviar_estoque: "Enviar estoque", enviar_preco: "Enviar preço", importar_pedido: "Importar pedido" };
const rotuloStatus: Record<string, string> = { nao_publicado: "Não publicado", publicado: "Publicado", pausado: "Pausado", erro: "Com erro", encerrado: "Encerrado" };

export default async function Canais({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const eu = await exigirEquipe();
  const { ok, erro } = await searchParams;
  if (eu.papel !== "dono") return <p className={erroCaixa}>Só o dono da loja gerencia os canais.</p>;
  const supabase = (await criarClienteServidor())!;
  const [{ data: canal }, { data: listagens }, { data: jobs }, { data: eventos }] = await Promise.all([
    supabase.from("channels").select("settings").eq("id", "mercadolivre").single(),
    supabase.from("channel_listings").select("variant_id,status,external_id,url,price_cents,last_error,last_sync_at,variants(sku,attributes,products(title))").eq("channel_id", "mercadolivre").order("variant_id").limit(100),
    supabase.from("sync_jobs").select("id,kind,status,attempts,last_error,created_at").eq("channel_id", "mercadolivre").order("created_at", { ascending: false }).limit(15),
    supabase.from("webhook_events").select("id,topic,status,received_at").eq("channel_id", "mercadolivre").order("received_at", { ascending: false }).limit(10),
  ]);
  const { count: conectado } = await supabase.from("channel_credentials").select("channel_id", { count: "exact", head: true }).eq("channel_id", "mercadolivre");
  const configurado = mlConfigurado();
  const categoria = String((canal?.settings as { categoria_padrao?: string } | null)?.categoria_padrao ?? "");
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://SEU-DOMINIO").replace(/\/$/, "");
  const hora = (d: string) => new Date(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

  return (
    <div className="grid gap-8">
      <div>
        <Titulo as="h1">Canais de venda</Titulo>
        <p className="mt-2 text-muted">Mercado Livre. Enquanto não estiver conectado, tudo fica em simulação: nada é enviado para fora.</p>
      </div>
      {ok && <p role="status" className={aviso}>{ok}</p>}
      {erro && <p role="alert" className={erroCaixa}>{erro}</p>}

      <section className={`${caixa} grid gap-4`} aria-labelledby="conexao">
        <h2 id="conexao" className="font-display text-xl font-semibold">Conexão</h2>
        <p>
          Estado: <strong>{conectado ? "Conectado" : configurado ? "Pronto para conectar" : "Em simulação (faltam as chaves do app no servidor)"}</strong>
        </p>
        {!configurado && (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>No portal de desenvolvedores do Mercado Livre, crie um app.</li>
            <li>Em &quot;URL de redirecionamento&quot; coloque: <code>{base}/api/canais/mercadolivre/callback</code></li>
            <li>Em &quot;URL de notificações&quot; coloque: <code>{base}/api/webhooks/mercadolivre</code> (tópicos de pedidos).</li>
            <li>Coloque o ID e a chave do app nas variáveis do servidor (ML_CLIENT_ID e ML_CLIENT_SECRET), junto com CHANNEL_TOKEN_ENCRYPTION_KEY e CRON_SECRET.</li>
          </ol>
        )}
        <div className="flex flex-wrap gap-3">
          <form action={conectarML}><BotaoAcao type="submit" disabled={!configurado}>{conectado ? "Reconectar" : "Conectar Mercado Livre"}</BotaoAcao></form>
        </div>
        {conectado ? (
          <form action={desconectarML} className="flex flex-wrap items-center gap-3">
            <label className="tap flex items-center gap-3"><input type="checkbox" name="confirmar" value="1" className="size-6" /> Confirmo que quero desconectar</label>
            <BotaoAcao type="submit" variante="secundario">Desconectar</BotaoAcao>
          </form>
        ) : null}
      </section>

      <form action={salvarCategoriaML} className={`${caixa} grid gap-3 sm:max-w-xl`}>
        <label htmlFor="cat" className="font-semibold">Categoria padrão do Mercado Livre</label>
        <input id="cat" name="categoria" defaultValue={categoria} placeholder="Ex.: MLB1234" className={campo} />
        <p className="text-sm text-muted">Código da categoria onde seus anúncios serão criados. Algumas categorias exigem campos extras; se o Mercado Livre recusar, o motivo aparece abaixo.</p>
        <div><BotaoAcao type="submit" variante="secundario">Salvar categoria</BotaoAcao></div>
      </form>

      <section aria-labelledby="anuncios" className="grid gap-3">
        <h2 id="anuncios" className="font-display text-xl font-semibold">Anúncios</h2>
        {(listagens ?? []).length === 0 && <p className="text-muted">Nenhuma variação tem preço do Mercado Livre ainda. Defina na aba Preços.</p>}
        {(listagens ?? []).map((l) => {
          const v = l.variants as unknown as { sku: string; attributes: Record<string, string>; products: { title: string } | null } | null;
          return (
            <div key={l.variant_id} className={`${caixa} grid gap-2`}>
              <p className="font-semibold">{v?.products?.title} {Object.values(v?.attributes ?? {}).join(" / ")}</p>
              <p className="text-sm text-muted">SKU {v?.sku} · {rotuloStatus[l.status] ?? l.status}{l.last_sync_at ? ` · sincronizado ${hora(l.last_sync_at)}` : ""}</p>
              {l.last_error && <p className="text-sm text-danger">Último erro: {l.last_error}</p>}
              <div className="flex flex-wrap items-center gap-3">
                {l.url && <a href={l.url} target="_blank" rel="noopener" className="underline">Ver anúncio</a>}
                {l.status !== "publicado" && (
                  <form action={publicarML}><input type="hidden" name="variante" value={l.variant_id} /><BotaoAcao type="submit" variante="secundario">Publicar</BotaoAcao></form>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <section aria-labelledby="fila" className="grid gap-3">
        <h2 id="fila" className="font-display text-xl font-semibold">Fila e avisos recentes</h2>
        <ul className="grid gap-2 text-sm">
          {(jobs ?? []).map((j) => (
            <li key={j.id} className="rounded-[6px] border border-line px-3 py-2">
              {rotuloJob[j.kind] ?? j.kind} · {j.status}{j.attempts > 1 ? ` (${j.attempts} tentativas)` : ""} · {hora(j.created_at)}
              {j.last_error && <span className="block text-muted">{j.last_error}</span>}
            </li>
          ))}
          {(eventos ?? []).map((e) => <li key={e.id} className="rounded-[6px] border border-line px-3 py-2">Aviso do Mercado Livre: {e.topic} · {e.status} · {hora(e.received_at)}</li>)}
          {(jobs ?? []).length === 0 && (eventos ?? []).length === 0 && <li className="text-muted">Nada ainda.</li>}
        </ul>
      </section>
    </div>
  );
}
