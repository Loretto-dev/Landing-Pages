import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Star } from "@phosphor-icons/react/dist/ssr";
import { Titulo } from "@/components/ui";
import { aviso, caixa, campo } from "@/components/campos";
import { exigirEquipe } from "@/lib/admin-auth";
import { urlImagem } from "@/lib/catalogo";
import { htmlParaTexto } from "@/lib/catalogo/html";
import { centavosParaCampo } from "@/lib/dinheiro";
import { criarClienteServidor } from "@/lib/supabase/server";
import { arquivarProduto, definirCapa, duplicarProduto, moverFoto, removerFoto, textoDaFoto } from "./acoes";
import { EnviarFotos } from "./enviar-fotos";
import { FormularioProduto, type ProdutoForm } from "./formulario";

const vazio: ProdutoForm = {
  id: null, titulo: "", descricaoTexto: "", categoria: "", material: "", pesoG: "", compMm: "", largMm: "", altMm: "",
  status: "rascunho", tipo: "estoque", prazo: "", minimo: "2", cuidados: "",
  variacoes: [{ id: null, sku: "", atributos: {}, custo: "", preco: "", estoque: "", gtin: "" }],
};

export default async function PaginaProduto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string; foto?: string; semPreco?: string }> }) {
  await exigirEquipe();
  const { id } = await params;
  const { salvo, foto, semPreco } = await searchParams;
  const supabase = (await criarClienteServidor())!;
  const { data: categorias } = await supabase.from("categories").select("id,name").order("position").order("name");

  if (id === "novo") {
    return (
      <div className="grid gap-6">
        <Link href="/admin/produtos" className="inline-flex items-center gap-2 font-semibold underline"><ArrowLeft aria-hidden /> Produtos</Link>
        <Titulo as="h1">Novo produto</Titulo>
        <p className="text-muted">Primeiro salve os dados. Em seguida você adiciona as fotos.</p>
        <FormularioProduto inicial={vazio} categorias={categorias ?? []} />
      </div>
    );
  }

  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: p } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const { data: vars } = await supabase.from("variants").select("*").eq("product_id", id).eq("active", true).order("position");
  const { data: saldos } = await supabase.from("inventory_items").select("variant_id,on_hand,reserved").in("variant_id", (vars ?? []).map((v) => v.id));
  const { data: precos } = await supabase.from("channel_listings").select("variant_id,price_cents").eq("channel_id", "loja").in("variant_id", (vars ?? []).map((v) => v.id));
  const { data: fotos } = await supabase.from("product_images").select("*").eq("product_id", id).order("position").order("created_at");

  const inicial: ProdutoForm = {
    id: p.id, titulo: p.title, descricaoTexto: htmlParaTexto(p.description_html), categoria: p.category_id ?? "", material: p.material ?? "",
    pesoG: p.weight_g?.toString() ?? "", compMm: p.length_mm?.toString() ?? "", largMm: p.width_mm?.toString() ?? "", altMm: p.height_mm?.toString() ?? "",
    status: p.status, tipo: p.fulfillment, prazo: p.lead_time_days?.toString() ?? "", minimo: String(p.low_stock_threshold), cuidados: p.care_notes ?? "",
    variacoes: (vars ?? []).map((v) => ({
      id: v.id, sku: v.sku, atributos: (v.attributes ?? {}) as Record<string, string>, custo: v.cost_cents ? centavosParaCampo(v.cost_cents) : "", preco: (precos ?? []).find((x) => x.variant_id === v.id)?.price_cents != null ? centavosParaCampo((precos ?? []).find((x) => x.variant_id === v.id)!.price_cents) : "", estoque: "", gtin: v.gtin ?? "",
      saldo: (saldos ?? []).filter((s) => s.variant_id === v.id).reduce((n, s) => n + s.on_hand - s.reserved, 0),
    })),
  };
  const mensagens: Record<string, string> = { "1": "Produto salvo.", copia: "Cópia criada como rascunho. Troque o nome e confira os SKUs." };
  const mfoto: Record<string, string> = { removida: "Foto removida.", capa: "Capa trocada.", texto: "Texto da foto salvo." };
  const botao = "tap inline-flex items-center justify-center gap-1 rounded-[6px] border-2 border-line-strong px-3 text-sm font-semibold hover:bg-fg hover:text-bg";

  return (
    <div className="grid gap-6">
      <Link href="/admin/produtos" className="inline-flex items-center gap-2 font-semibold underline"><ArrowLeft aria-hidden /> Produtos</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Titulo as="h1">{p.title}</Titulo>
        <div className="flex flex-wrap gap-2">
          <form action={duplicarProduto}><input type="hidden" name="produto" value={p.id} /><button className={botao}>Duplicar</button></form>
          {p.status !== "arquivado" && (
            <details>
              <summary className={`${botao} cursor-pointer border-danger text-danger`}>Arquivar</summary>
              <form action={arquivarProduto} className="absolute z-10 mt-2 grid max-w-xs gap-2 rounded-[6px] border-2 border-danger bg-surface p-3">
                <input type="hidden" name="produto" value={p.id} />
                <p className="font-medium">Arquivar tira o produto da loja. O histórico e as vendas continuam guardados.</p>
                <button className="tap rounded-[6px] bg-danger px-4 font-semibold text-white">Sim, arquivar</button>
              </form>
            </details>
          )}
        </div>
      </div>
      {salvo && mensagens[salvo] && <p role="status" className={aviso}>{mensagens[salvo]}</p>}

      {semPreco && <p role="alert" className="rounded-[6px] border-2 border-danger px-4 py-3 font-medium text-danger">Produto salvo, mas há variação sem preço. Ela não aparece na loja até você preencher o preço.</p>}
      <FormularioProduto inicial={inicial} categorias={categorias ?? []} />

      <section className={`${caixa} grid gap-5`} aria-labelledby="s-fotos">
        <h2 id="s-fotos" className="font-display text-xl font-semibold">Fotos</h2>
        {foto && mfoto[foto] && <p role="status" className={aviso}>{mfoto[foto]}</p>}
        <EnviarFotos produtoId={p.id} />
        {(fotos ?? []).length === 0 ? (
          <p className="text-muted">Nenhuma foto ainda. Produto sem foto não aparece bem na loja nem nos marketplaces.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(fotos ?? []).map((f, i, todas) => (
              <li key={f.id} className="grid gap-3 rounded-[6px] border border-line p-3">
                <div className="relative aspect-square overflow-hidden rounded-[4px] bg-bg">
                  <Image src={urlImagem(f.path_ambient ?? f.path_clean)} alt={f.alt_text || `Foto ${i + 1} de ${p.title}`} fill sizes="(min-width: 1024px) 300px, 50vw" className="object-cover" unoptimized />
                  {f.is_cover && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-fg px-2 py-1 text-sm font-semibold text-bg"><Star weight="fill" aria-hidden /> Capa</span>}
                </div>
                <form action={textoDaFoto} className="flex gap-2">
                  <input type="hidden" name="foto" value={f.id} /><input type="hidden" name="produto" value={p.id} />
                  <input name="alt" defaultValue={f.alt_text} maxLength={200} aria-label={`Texto da foto ${i + 1} para quem não enxerga`} placeholder="Descreva a foto" className={`${campo} !py-2 text-sm`} />
                  <button className={botao}>Salvar</button>
                </form>
                <div className="flex flex-wrap gap-2">
                  <form action={moverFoto}><input type="hidden" name="foto" value={f.id} /><input type="hidden" name="produto" value={p.id} /><input type="hidden" name="sentido" value="antes" /><button className={botao} disabled={i === 0} aria-label={`Mover foto ${i + 1} para antes`}><ArrowLeft aria-hidden /></button></form>
                  <form action={moverFoto}><input type="hidden" name="foto" value={f.id} /><input type="hidden" name="produto" value={p.id} /><input type="hidden" name="sentido" value="depois" /><button className={botao} disabled={i === todas.length - 1} aria-label={`Mover foto ${i + 1} para depois`}><ArrowRight aria-hidden /></button></form>
                  {!f.is_cover && <form action={definirCapa}><input type="hidden" name="foto" value={f.id} /><input type="hidden" name="produto" value={p.id} /><button className={botao}>Usar como capa</button></form>}
                  <details className="ml-auto">
                    <summary className={`${botao} cursor-pointer border-danger text-danger`}>Remover</summary>
                    <form action={removerFoto} className="mt-2 grid gap-2 rounded-[6px] border-2 border-danger p-2">
                      <input type="hidden" name="foto" value={f.id} /><input type="hidden" name="produto" value={p.id} />
                      <button className="tap rounded-[6px] bg-danger px-3 text-sm font-semibold text-white">Sim, remover</button>
                    </form>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
