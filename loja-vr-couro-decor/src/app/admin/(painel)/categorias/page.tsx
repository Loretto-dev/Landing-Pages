import { ArrowDown, ArrowUp, Eye, EyeSlash } from "@phosphor-icons/react/dist/ssr";
import { BotaoAcao, Titulo } from "@/components/ui";
import { aviso, caixa, campo, erroCaixa } from "@/components/campos";
import { exigirEquipe } from "@/lib/admin-auth";
import { categoriasSugeridas } from "@/lib/site";
import { criarClienteServidor } from "@/lib/supabase/server";
import { alternarCategoria, criarCategoria, excluirCategoria, moverCategoria, renomearCategoria } from "./acoes";

export default async function Categorias({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await exigirEquipe();
  const { ok, erro } = await searchParams;
  const supabase = (await criarClienteServidor())!;
  const { data: cats } = await supabase.from("categories").select("id,name,active,position").order("position").order("name");
  const { data: prods } = await supabase.from("products").select("category_id");
  const contagem = new Map<string, number>();
  for (const p of prods ?? []) if (p.category_id) contagem.set(p.category_id, (contagem.get(p.category_id) ?? 0) + 1);
  const botao = "tap inline-flex items-center justify-center rounded-[6px] border-2 border-line-strong px-3 hover:bg-fg hover:text-bg";

  return (
    <div className="grid gap-8">
      <div>
        <Titulo as="h1">Categorias</Titulo>
        <p className="mt-2 text-muted">Crie quantas categorias quiser. A ordem daqui é a ordem na loja.</p>
      </div>

      {ok && <p role="status" className={aviso}>{ok}</p>}
      {erro && <p role="alert" className={erroCaixa}>{erro}</p>}

      <form action={criarCategoria} className={`${caixa} flex flex-col gap-3 sm:flex-row sm:items-end`}>
        <div className="grid flex-1 gap-2">
          <label htmlFor="nova" className="font-semibold">Nova categoria</label>
          <input id="nova" name="nome" required minLength={2} maxLength={60} className={campo} placeholder="Ex.: Cintos" autoComplete="off" />
        </div>
        <BotaoAcao type="submit">Adicionar</BotaoAcao>
      </form>

      {(cats ?? []).length === 0 && (
        <p className="text-muted">
          Ainda não há categorias. Sugestões para começar: {categoriasSugeridas.map((c) => c.nome).join(", ")}. Digite as suas acima.
        </p>
      )}

      <ul className="grid gap-3">
        {(cats ?? []).map((c, i, todas) => (
          <li key={c.id} className={`${caixa} grid gap-4`}>
            <form action={renomearCategoria} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <input type="hidden" name="id" value={c.id} />
              <div className="grid flex-1 gap-2">
                <label htmlFor={`n-${c.id}`} className="text-sm text-muted">
                  {contagem.get(c.id) ?? 0} produto(s){c.active ? "" : " · escondida da loja"}
                </label>
                <input id={`n-${c.id}`} name="nome" defaultValue={c.name} required minLength={2} maxLength={60} className={campo} />
              </div>
              <BotaoAcao type="submit" variante="secundario">Salvar nome</BotaoAcao>
            </form>
            <div className="flex flex-wrap items-center gap-2">
              <form action={moverCategoria}>
                <input type="hidden" name="id" value={c.id} /><input type="hidden" name="sentido" value="cima" />
                <button className={botao} disabled={i === 0} aria-label={`Subir ${c.name}`}><ArrowUp size={20} aria-hidden /></button>
              </form>
              <form action={moverCategoria}>
                <input type="hidden" name="id" value={c.id} /><input type="hidden" name="sentido" value="baixo" />
                <button className={botao} disabled={i === todas.length - 1} aria-label={`Descer ${c.name}`}><ArrowDown size={20} aria-hidden /></button>
              </form>
              <form action={alternarCategoria}>
                <input type="hidden" name="id" value={c.id} /><input type="hidden" name="ativa" value={c.active ? "0" : "1"} />
                <button className={`${botao} gap-2 font-semibold`}>
                  {c.active ? <EyeSlash size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
                  {c.active ? "Esconder da loja" : "Mostrar na loja"}
                </button>
              </form>
              <details className="ml-auto">
                <summary className="tap inline-flex cursor-pointer items-center rounded-[6px] border-2 border-danger px-4 font-semibold text-danger">Excluir</summary>
                <form action={excluirCategoria} className="mt-2 grid gap-2 rounded-[6px] border-2 border-danger p-3">
                  <input type="hidden" name="id" value={c.id} />
                  <p className="font-medium">Excluir &ldquo;{c.name}&rdquo;? Os {contagem.get(c.id) ?? 0} produto(s) dela ficam sem categoria. Isso não pode ser desfeito.</p>
                  <button className="tap rounded-[6px] bg-danger px-4 font-semibold text-white">Sim, excluir</button>
                </form>
              </details>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
