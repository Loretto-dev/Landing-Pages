import Image from "next/image";
import Link from "next/link";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { Botao, BotaoAcao, Titulo } from "@/components/ui";
import { aviso, campo, erroCaixa } from "@/components/campos";
import { exigirEquipe } from "@/lib/admin-auth";
import { urlImagem } from "@/lib/catalogo";
import { criarClienteServidor } from "@/lib/supabase/server";

const rotuloStatus = { rascunho: "Rascunho", ativo: "Ativo", arquivado: "Arquivado" } as const;

export default async function Produtos({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; baixo?: string; semfoto?: string; ok?: string; erro?: string }> }) {
  await exigirEquipe();
  const { q = "", status = "", baixo, semfoto, ok, erro } = await searchParams;
  const supabase = (await criarClienteServidor())!;
  let consulta = supabase
    .from("products")
    .select("id,title,status,categories(name),variants(id,sku,active),product_images(path_ambient,path_clean,is_cover,position)")
    .order("updated_at", { ascending: false })
    .limit(500);
  const busca = q.replace(/[%,()]/g, " ").trim().slice(0, 60);
  if (busca) consulta = consulta.ilike("title", `%${busca}%`);
  if (status === "rascunho" || status === "ativo" || status === "arquivado") consulta = consulta.eq("status", status);
  const { data } = await consulta;

  const { data: baixos } = await supabase.from("low_stock").select("product_id");
  const idsBaixos = new Set((baixos ?? []).map((b) => b.product_id));

  const linhas = (data ?? [])
    .map((p) => {
      const imgs = [...(p.product_images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.position - b.position);
      const cat = p.categories as unknown as { name: string } | null;
      return { ...p, capa: imgs[0] ? urlImagem(imgs[0].path_ambient ?? imgs[0].path_clean) : null, categoria: cat?.name ?? "Sem categoria", nVar: (p.variants ?? []).filter((v) => v.active).length };
    })
    .filter((p) => (baixo ? idsBaixos.has(p.id) : true) && (semfoto ? !p.capa : true));

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Titulo as="h1">Produtos</Titulo>
        <Botao href="/admin/produtos/novo"><Plus size={20} aria-hidden /> Novo produto</Botao>
      </div>
      {ok && <p role="status" className={aviso}>{ok}</p>}
      {erro && <p role="alert" className={erroCaixa}>{erro}</p>}

      <form className="grid gap-3 sm:grid-cols-[1fr_200px_auto]" role="search">
        <div className="grid gap-1"><label htmlFor="q" className="sr-only">Buscar pelo nome</label><input id="q" name="q" defaultValue={q} placeholder="Buscar pelo nome" className={campo} /></div>
        <div className="grid gap-1">
          <label htmlFor="st" className="sr-only">Situação</label>
          <select id="st" name="status" defaultValue={status} className={campo}>
            <option value="">Todas as situações</option><option value="ativo">Ativos</option><option value="rascunho">Rascunhos</option><option value="arquivado">Arquivados</option>
          </select>
        </div>
        <BotaoAcao type="submit" variante="secundario">Filtrar</BotaoAcao>
        <div className="flex flex-wrap gap-5 sm:col-span-3">
          <label className="inline-flex items-center gap-2 font-medium"><input type="checkbox" name="baixo" value="1" defaultChecked={Boolean(baixo)} className="size-5" /> Estoque baixo</label>
          <label className="inline-flex items-center gap-2 font-medium"><input type="checkbox" name="semfoto" value="1" defaultChecked={Boolean(semfoto)} className="size-5" /> Sem foto</label>
        </div>
      </form>

      {linhas.length === 0 ? (
        <div className="rounded-[6px] border border-line bg-surface p-8 text-center">
          <p className="font-semibold">{q || status || baixo || semfoto ? "Nenhum produto com esse filtro." : "Você ainda não cadastrou produtos."}</p>
          <p className="mt-1 text-muted">Cadastre um por um ou importe uma planilha.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3"><Botao href="/admin/produtos/novo">Cadastrar produto</Botao><Botao href="/admin/importar" variante="secundario">Importar planilha</Botao></div>
        </div>
      ) : (
        <ul className="grid gap-3">
          {linhas.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/produtos/${p.id}`} className="flex items-center gap-4 rounded-[6px] border border-line bg-surface p-3 hover:border-line-strong">
                <div className="relative size-20 shrink-0 overflow-hidden rounded-[4px] bg-bg">
                  {p.capa ? <Image src={p.capa} alt="" fill sizes="80px" className="object-cover" unoptimized /> : <span className="grid size-full place-items-center px-1 text-center text-xs text-muted">Sem foto</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.title}</p>
                  <p className="text-muted">{p.categoria} · {p.nVar} variação(ões)</p>
                  <p className="mt-1 flex flex-wrap gap-2 text-sm font-semibold">
                    <span className="rounded border border-line-strong px-2">{rotuloStatus[p.status as keyof typeof rotuloStatus]}</span>
                    {idsBaixos.has(p.id) && <span className="rounded border-2 border-danger px-2 text-danger">Estoque baixo</span>}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
