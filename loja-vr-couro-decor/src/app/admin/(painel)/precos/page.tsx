import { BotaoAcao, Titulo } from "@/components/ui";
import { aviso, caixa, campo, erroCaixa } from "@/components/campos";
import { exigirEquipe } from "@/lib/admin-auth";
import { centavosParaCampo, formatarReais } from "@/lib/dinheiro";
import { avaliarPreco, classificar, regraDoBanco, rotuloAlerta, sugerirPreco, type Regra } from "@/lib/precos/calculadora";
import { criarClienteServidor } from "@/lib/supabase/server";
import { salvarPrecos, salvarRegra } from "./acoes";

const CANAIS = [
  { id: "loja", nome: "Loja própria" },
  { id: "mercadolivre", nome: "Mercado Livre" },
  { id: "shopee", nome: "Shopee" },
] as const;

const cor: Record<string, string> = { ok: "text-ok", abaixo_alvo: "text-muted", abaixo_minimo: "text-danger", prejuizo: "text-danger" };

export default async function Precos({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const eu = await exigirEquipe();
  const { ok, erro } = await searchParams;
  if (eu.papel !== "dono") {
    return <p className={erroCaixa}>Só o dono da loja vê custos e margens.</p>;
  }
  const supabase = (await criarClienteServidor())!;
  const [{ data: regrasDb }, { data: vars }] = await Promise.all([
    supabase.from("price_rules").select("*"),
    supabase
      .from("variants")
      .select("id,sku,attributes,cost_cents,products(title,status),channel_listings(channel_id,price_cents)")
      .eq("active", true)
      .order("sku")
      .limit(200),
  ]);
  const regras = new Map<string, { bruto: NonNullable<typeof regrasDb>[number]; r: Regra }>();
  for (const l of regrasDb ?? []) regras.set(l.channel_id, { bruto: l, r: regraDoBanco(l) });

  return (
    <div className="grid gap-8">
      <div>
        <Titulo as="h1">Preços por canal</Titulo>
        <p className="mt-2 text-muted">Cada canal cobra taxas diferentes. Informe as regras de cada um e veja quanto sobra em cada preço. Só o dono vê esta página.</p>
      </div>
      {ok && <p role="status" className={aviso}>{ok}</p>}
      {erro && <p role="alert" className={erroCaixa}>{erro}</p>}

      <section aria-labelledby="regras" className="grid gap-4">
        <h2 id="regras" className="font-display text-xl font-semibold">Regras de cada canal</h2>
        <p className="text-sm text-muted">Confira as taxas atuais no site de cada marketplace: elas mudam. A data da última conferência fica registrada.</p>
        {CANAIS.map((c) => {
          const b = regras.get(c.id)?.bruto;
          if (!b) return null;
          return (
            <form key={c.id} action={salvarRegra} className={`${caixa} grid gap-4`}>
              <input type="hidden" name="canal" value={c.id} />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold">{c.nome}</h3>
                <span className="text-sm text-muted">{b.checked_on ? `Conferido em ${new Date(b.checked_on + "T12:00:00").toLocaleDateString("pt-BR")}` : "Ainda não conferido"}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Campo n="comissao" t="Comissão (%)" v={String(b.commission_pct)} />
                <Campo n="imposto" t="Imposto (%)" v={String(b.tax_pct)} />
                <Campo n="taxa_fixa" t="Taxa fixa por venda (R$)" v={centavosParaCampo(b.fixed_fee_cents)} />
                <Campo n="embalagem" t="Embalagem (R$)" v={centavosParaCampo(b.packaging_cents)} />
                <Campo n="frete" t="Frete que você paga (R$)" v={centavosParaCampo(b.subsidized_shipping_cents)} />
                <Campo n="alvo" t="Margem desejada (%)" v={String(b.target_margin_pct)} />
                <Campo n="minima" t="Margem mínima (%)" v={String(b.min_margin_pct)} />
                <Campo n="termina_em" t="Preço termina em (centavos)" v={b.rounding_ending_cents == null ? "" : String(b.rounding_ending_cents)} placeholder="ex.: 90" />
              </div>
              <div><BotaoAcao type="submit" variante="secundario">Salvar regras de {c.nome}</BotaoAcao></div>
            </form>
          );
        })}
      </section>

      <section aria-labelledby="precos" className="grid gap-4">
        <h2 id="precos" className="font-display text-xl font-semibold">Preços das variações</h2>
        {(vars ?? []).length === 0 && <p className="text-muted">Cadastre produtos primeiro.</p>}
        {(vars ?? []).map((v) => {
          const p = v.products as unknown as { title: string; status: string } | null;
          const lst = (v.channel_listings ?? []) as { channel_id: string; price_cents: number | null }[];
          const attrs = Object.values((v.attributes ?? {}) as Record<string, string>).join(" / ");
          return (
            <form key={v.id} action={salvarPrecos} className={`${caixa} grid gap-4`}>
              <input type="hidden" name="variante" value={v.id} />
              <div>
                <p className="font-semibold">{p?.title}{attrs ? ` · ${attrs}` : ""}</p>
                <p className="text-sm text-muted">SKU {v.sku}{p?.status !== "ativo" ? " · produto não está ativo" : ""}</p>
              </div>
              <div className="grid gap-2 sm:max-w-xs">
                <label htmlFor={`c-${v.id}`} className="text-sm font-semibold">Custo (R$)</label>
                <input id={`c-${v.id}`} name="custo" inputMode="decimal" defaultValue={centavosParaCampo(v.cost_cents)} className={campo} />
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {CANAIS.map((c) => {
                  const reg = regras.get(c.id)?.r;
                  const atual = lst.find((l) => l.channel_id === c.id)?.price_cents ?? null;
                  const res = reg && atual != null ? avaliarPreco(atual, v.cost_cents, reg) : null;
                  const alerta = res && reg ? classificar(res, reg) : null;
                  const sug = reg ? sugerirPreco(v.cost_cents, reg) : null;
                  return (
                    <div key={c.id} className="grid content-start gap-2 rounded-[6px] border border-line p-3">
                      <label htmlFor={`p-${v.id}-${c.id}`} className="text-sm font-semibold">{c.nome} (R$)</label>
                      <input id={`p-${v.id}-${c.id}`} name={`preco_${c.id}`} inputMode="decimal" defaultValue={centavosParaCampo(atual)} className={campo} placeholder="Sem preço" />
                      {res && alerta && (
                        <p className={`text-sm font-medium ${cor[alerta]}`}>
                          {rotuloAlerta[alerta]}: sobra {formatarReais(res.lucroCents)} ({res.margemPct.toString().replace(".", ",")}%)
                        </p>
                      )}
                      {sug != null && v.cost_cents > 0 && <p className="text-sm text-muted">Para a margem desejada: {formatarReais(sug)}</p>}
                    </div>
                  );
                })}
              </div>
              <div><BotaoAcao type="submit">Salvar custo e preços</BotaoAcao></div>
            </form>
          );
        })}
      </section>
    </div>
  );
}

function Campo({ n, t, v, placeholder }: { n: string; t: string; v: string; placeholder?: string }) {
  return (
    <div className="grid gap-1">
      <label htmlFor={`r-${n}`} className="text-sm font-semibold">{t}</label>
      <input id={`r-${n}`} name={n} inputMode="decimal" defaultValue={v} placeholder={placeholder} className={campo} />
    </div>
  );
}
