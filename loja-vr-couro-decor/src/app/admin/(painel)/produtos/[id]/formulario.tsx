"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import { BotaoAcao } from "@/components/ui";
import { campo, caixa, erroCaixa } from "@/components/campos";
import { gerarVariacoes, skuBase } from "@/lib/catalogo/sku";
import { textoParaHtml } from "@/lib/catalogo/html";
import { salvarProduto, type EstadoProduto } from "./acoes";

export type VariacaoForm = { id: string | null; sku: string; atributos: Record<string, string>; custo: string; preco: string; estoque: string; gtin: string; saldo?: number };
export type ProdutoForm = {
  id: string | null; titulo: string; descricaoTexto: string; categoria: string; material: string;
  pesoG: string; compMm: string; largMm: string; altMm: string; status: "rascunho" | "ativo" | "arquivado";
  tipo: "estoque" | "peca_unica" | "sob_encomenda"; prazo: string; minimo: string; cuidados: string; variacoes: VariacaoForm[];
};
type Opcao = { nome: string; valores: string };

export function FormularioProduto({ inicial, categorias }: { inicial: ProdutoForm; categorias: { id: string; name: string }[] }) {
  const [estado, acao, enviando] = useActionState<EstadoProduto, FormData>(salvarProduto, {});
  const [f, setF] = useState(inicial);
  const [opcoes, setOpcoes] = useState<Opcao[]>([{ nome: "Cor", valores: "" }, { nome: "Tamanho", valores: "" }]);
  const [aviso, setAviso] = useState("");
  const [erroLocal, setErroLocal] = useState("");
  const caixaErro = useRef<HTMLParagraphElement>(null);
  const erro = erroLocal || estado.erro || "";
  useEffect(() => { if (erro) caixaErro.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [erro, estado]);
  function conferir(e: React.FormEvent<HTMLFormElement>) {
    let msg = "";
    if (f.titulo.trim().length < 3) msg = "Preencha o Nome do produto (pelo menos 3 letras), lá no topo da página.";
    else if (f.variacoes.length === 0) msg = "Clique em \"Produto simples\" ou gere as variações antes de criar.";
    else {
      const ruim = f.variacoes.find((v) => !/^[A-Z0-9][A-Z0-9._-]{1,63}$/.test(v.sku.trim().toUpperCase()));
      if (ruim) msg = `O SKU "${ruim.sku}" não vale. Use pelo menos 2 caracteres, por exemplo CINTO-01.`;
    }
    setErroLocal(msg);
    if (msg) e.preventDefault();
  }
  const novo = !inicial.id;
  const set = <K extends keyof ProdutoForm>(k: K, v: ProdutoForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const setVar = (i: number, patch: Partial<VariacaoForm>) => setF((x) => ({ ...x, variacoes: x.variacoes.map((v, j) => (j === i ? { ...v, ...patch } : v)) }));

  function gerar() {
    setAviso("");
    try {
      const linhas = gerarVariacoes(f.titulo || "Produto", opcoes.map((o) => ({ nome: o.nome, valores: o.valores.split(",") })));
      const existentes = new Map(f.variacoes.map((v) => [v.sku, v]));
      const base = linhas.length === 1 && Object.keys(linhas[0].atributos).length === 0 ? [] : linhas;
      if (base.length === 0) return setAviso("Digite pelo menos uma opção, por exemplo Cor: Caramelo, Preto.");
      set("variacoes", base.map((l) => existentes.get(l.sku) ?? { id: null, sku: l.sku, atributos: l.atributos, custo: "", preco: "", estoque: "", gtin: "" }));
    } catch (e) { setAviso(e instanceof Error ? e.message : "Não consegui gerar."); }
  }
  function simples() {
    set("variacoes", [{ id: f.variacoes[0]?.id ?? null, sku: f.variacoes[0]?.sku || skuBase(f.titulo || "Produto"), atributos: {}, custo: f.variacoes[0]?.custo ?? "", preco: f.variacoes[0]?.preco ?? "", estoque: f.variacoes[0]?.estoque ?? "", gtin: "" }]);
  }

  const payload = JSON.stringify({
    id: f.id, titulo: f.titulo, descricao: textoParaHtml(f.descricaoTexto), categoria: f.categoria || null, material: f.material,
    pesoG: f.pesoG, compMm: f.compMm, largMm: f.largMm, altMm: f.altMm, status: f.status, tipo: f.tipo, prazo: f.prazo, minimo: f.minimo, cuidados: f.cuidados,
    variacoes: f.variacoes.map((v) => ({ id: v.id, sku: v.sku, atributos: v.atributos, custo: v.custo, preco: v.preco, estoque: v.estoque, gtin: v.gtin })),
  });
  const lab = "grid gap-2";

  return (
    <form action={acao} onSubmit={conferir} className="grid gap-6" noValidate>
      <input type="hidden" name="payload" value={payload} />

      <section className={`${caixa} grid gap-5`} aria-labelledby="s-dados">
        <h2 id="s-dados" className="font-display text-xl font-semibold">Dados do produto</h2>
        <div className={lab}>
          <label htmlFor="titulo" className="font-semibold">Nome do produto</label>
          <input id="titulo" className={campo} value={f.titulo} onChange={(e) => set("titulo", e.target.value)} required maxLength={200} placeholder="Ex.: Cinto Rústico de Couro" />
        </div>
        <div className={lab}>
          <label htmlFor="desc" className="font-semibold">Descrição</label>
          <textarea id="desc" className={`${campo} min-h-40`} value={f.descricaoTexto} onChange={(e) => set("descricaoTexto", e.target.value)} />
          <p className="text-sm text-muted">Linha em branco separa parágrafos. Comece a linha com &ldquo;- &rdquo; para fazer lista.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className={lab}>
            <label htmlFor="cat" className="font-semibold">Categoria</label>
            <select id="cat" className={campo} value={f.categoria} onChange={(e) => set("categoria", e.target.value)}>
              <option value="">Sem categoria</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className={lab}>
            <label htmlFor="mat" className="font-semibold">Material</label>
            <input id="mat" className={campo} value={f.material} onChange={(e) => set("material", e.target.value)} placeholder="Ex.: Couro legítimo" maxLength={80} />
          </div>
        </div>
        <fieldset className="grid gap-3">
          <legend className="font-semibold">Peso e medidas da embalagem (para o frete)</legend>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {([["pesoG", "Peso (g)"], ["compMm", "Comprimento (mm)"], ["largMm", "Largura (mm)"], ["altMm", "Altura (mm)"]] as const).map(([k, nome]) => (
              <div key={k} className={lab}>
                <label htmlFor={k} className="text-sm">{nome}</label>
                <input id={k} inputMode="numeric" className={campo} value={f[k]} onChange={(e) => set(k, e.target.value.replace(/\D/g, ""))} />
              </div>
            ))}
          </div>
        </fieldset>
      </section>

      <section className={`${caixa} grid gap-5`} aria-labelledby="s-venda">
        <h2 id="s-venda" className="font-display text-xl font-semibold">Como vende</h2>
        <div className="grid gap-5 sm:grid-cols-3">
          <div className={lab}>
            <label htmlFor="tipo" className="font-semibold">Tipo</label>
            <select id="tipo" className={campo} value={f.tipo} onChange={(e) => set("tipo", e.target.value as ProdutoForm["tipo"])}>
              <option value="estoque">Tem estoque</option>
              <option value="peca_unica">Peça única (só 1)</option>
              <option value="sob_encomenda">Sob encomenda</option>
            </select>
          </div>
          {f.tipo === "sob_encomenda" && (
            <div className={lab}>
              <label htmlFor="prazo" className="font-semibold">Prazo de produção (dias)</label>
              <input id="prazo" inputMode="numeric" className={campo} value={f.prazo} onChange={(e) => set("prazo", e.target.value.replace(/\D/g, ""))} />
            </div>
          )}
          <div className={lab}>
            <label htmlFor="min" className="font-semibold">Avisar quando restar até</label>
            <input id="min" inputMode="numeric" className={campo} value={f.minimo} onChange={(e) => set("minimo", e.target.value.replace(/\D/g, ""))} />
          </div>
          <div className={lab}>
            <label htmlFor="status" className="font-semibold">Situação</label>
            <select id="status" className={campo} value={f.status} onChange={(e) => set("status", e.target.value as ProdutoForm["status"])}>
              <option value="rascunho">Rascunho (não aparece na loja)</option>
              <option value="ativo">Ativo (aparece na loja)</option>
              <option value="arquivado">Arquivado</option>
            </select>
          </div>
        </div>
        <div className={lab}>
          <label htmlFor="cuid" className="font-semibold">Cuidados com o produto (opcional)</label>
          <input id="cuid" className={campo} value={f.cuidados} onChange={(e) => set("cuidados", e.target.value)} maxLength={1000} placeholder="Ex.: Limpar com pano seco. Evitar água." />
        </div>
      </section>

      <section className={`${caixa} grid gap-5`} aria-labelledby="s-var">
        <h2 id="s-var" className="font-display text-xl font-semibold">Variações, SKU, custo e estoque</h2>
        <p className="text-muted">Produto simples tem uma linha só. Se muda cor ou tamanho, preencha as opções abaixo e gere as variações.</p>
        <div className="grid gap-3 rounded-[6px] border border-line p-4">
          {opcoes.map((o, i) => (
            <div key={i} className="grid gap-3 sm:grid-cols-[180px_1fr]">
              <input aria-label={`Nome da opção ${i + 1}`} className={campo} value={o.nome} onChange={(e) => setOpcoes(opcoes.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} placeholder="Ex.: Cor" />
              <input aria-label={`Valores da opção ${i + 1}, separados por vírgula`} className={campo} value={o.valores} onChange={(e) => setOpcoes(opcoes.map((x, j) => (j === i ? { ...x, valores: e.target.value } : x)))} placeholder="Ex.: Caramelo, Preto, Café" />
            </div>
          ))}
          <div className="flex flex-wrap gap-3">
            <BotaoAcao type="button" variante="secundario" onClick={() => setOpcoes([...opcoes, { nome: "", valores: "" }])}><Plus size={18} aria-hidden /> Outra opção</BotaoAcao>
            <BotaoAcao type="button" onClick={gerar}>Gerar variações</BotaoAcao>
            <BotaoAcao type="button" variante="secundario" onClick={simples}>Produto simples</BotaoAcao>
          </div>
          {aviso && <p role="alert" className={erroCaixa}>{aviso}</p>}
        </div>

        {f.variacoes.length === 0 && <p className="font-medium">Nenhuma variação ainda. Clique em &ldquo;Produto simples&rdquo; ou gere as variações.</p>}
        <ul className="grid gap-4">
          {f.variacoes.map((v, i) => {
            const nomeV = Object.values(v.atributos).join(" / ") || "Produto simples";
            return (
              <li key={v.id ?? `${v.sku}-${i}`} className="grid gap-3 rounded-[6px] border border-line p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">{nomeV}</p>
                  <button type="button" onClick={() => set("variacoes", f.variacoes.filter((_, j) => j !== i))} className="tap inline-flex items-center gap-2 rounded-[6px] border-2 border-line-strong px-3 font-semibold hover:border-danger hover:text-danger" aria-label={`Remover ${nomeV}`}>
                    <Trash size={18} aria-hidden /> Remover
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-5">
                  <div className={lab}><label htmlFor={`sku-${i}`} className="text-sm">SKU</label><input id={`sku-${i}`} className={campo} value={v.sku} onChange={(e) => setVar(i, { sku: e.target.value.toUpperCase() })} /></div>
                  <div className={lab}><label htmlFor={`custo-${i}`} className="text-sm">Custo (R$)</label><input id={`custo-${i}`} inputMode="decimal" className={campo} value={v.custo} onChange={(e) => setVar(i, { custo: e.target.value })} placeholder="45,90" /></div>
                  <div className={lab}><label htmlFor={`preco-${i}`} className="text-sm">Preço na loja (R$)</label><input id={`preco-${i}`} inputMode="decimal" className={campo} value={v.preco} onChange={(e) => setVar(i, { preco: e.target.value })} placeholder="89,90" /></div>
                  <div className={lab}>
                    <label htmlFor={`est-${i}`} className="text-sm">{novo ? "Estoque inicial" : "Estoque atual"}</label>
                    {novo ? (
                      <input id={`est-${i}`} inputMode="numeric" className={campo} value={v.estoque} onChange={(e) => setVar(i, { estoque: e.target.value.replace(/\D/g, "") })} />
                    ) : (
                      <p id={`est-${i}`} className="tap flex items-center font-semibold">{v.saldo ?? 0} <span className="ml-2 font-normal text-muted">(muda na aba Estoque)</span></p>
                    )}
                  </div>
                  <div className={lab}><label htmlFor={`gtin-${i}`} className="text-sm">Código de barras (opcional)</label><input id={`gtin-${i}`} inputMode="numeric" className={campo} value={v.gtin} onChange={(e) => setVar(i, { gtin: e.target.value.replace(/\D/g, "") })} /></div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {erro && <p ref={caixaErro} role="alert" className={erroCaixa}>{erro}</p>}
      <div className="flex flex-wrap gap-3">
        <BotaoAcao type="submit" disabled={enviando}>{enviando ? "Salvando..." : novo ? "Criar produto" : "Salvar alterações"}</BotaoAcao>
      </div>
    </form>
  );
}
