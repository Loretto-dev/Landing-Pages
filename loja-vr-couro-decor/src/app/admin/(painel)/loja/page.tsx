import { BotaoAcao, Titulo } from "@/components/ui";
import { aviso, caixa, campo, erroCaixa } from "@/components/campos";
import { exigirEquipe } from "@/lib/admin-auth";
import { centavosParaCampo } from "@/lib/dinheiro";
import { carregarAjustes } from "@/lib/loja/ajustes";
import { pagamentoReal } from "@/lib/pagamento";
import { salvarAjustes } from "./acoes";

export default async function AjustesLoja({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const eu = await exigirEquipe();
  const { ok, erro } = await searchParams;
  const a = await carregarAjustes();
  const tokenMP = pagamentoReal();
  const dono = eu.papel === "dono";

  return (
    <div className="grid gap-8">
      <div>
        <Titulo as="h1">Ajustes da loja</Titulo>
        <p className="mt-2 text-muted">Frete, desconto no Pix e modo de pagamento da loja própria.</p>
      </div>
      {ok && <p role="status" className={aviso}>{ok}</p>}
      {erro && <p role="alert" className={erroCaixa}>{erro}</p>}
      {!dono && <p className={erroCaixa}>Só o dono da loja pode mudar estes ajustes.</p>}

      <form action={salvarAjustes} className={`${caixa} grid gap-5`}>
        <div className="grid gap-2">
          <label htmlFor="frete_fixo" className="font-semibold">Frete fixo (R$)</label>
          <input id="frete_fixo" name="frete_fixo" inputMode="decimal" defaultValue={centavosParaCampo(a.frete_fixo_cents)} className={campo} />
          <p className="text-sm text-muted">Valor cobrado em toda entrega, até conectarmos o Melhor Envio.</p>
        </div>
        <div className="grid gap-2">
          <label htmlFor="frete_gratis_acima" className="font-semibold">Frete grátis acima de (R$)</label>
          <input id="frete_gratis_acima" name="frete_gratis_acima" inputMode="decimal" defaultValue={a.frete_gratis_acima_cents == null ? "" : centavosParaCampo(a.frete_gratis_acima_cents)} className={campo} placeholder="Deixe vazio para nunca dar frete grátis" />
        </div>
        <div className="grid gap-2">
          <label htmlFor="prazo_dias" className="font-semibold">Prazo de entrega (dias)</label>
          <input id="prazo_dias" name="prazo_dias" type="number" min={1} max={60} defaultValue={a.prazo_dias} className={campo} />
        </div>
        <div className="grid gap-2">
          <label htmlFor="desconto_pix" className="font-semibold">Desconto no Pix (%)</label>
          <input id="desconto_pix" name="desconto_pix" inputMode="decimal" defaultValue={String(a.desconto_pix_pct)} className={campo} />
          <p className="text-sm text-muted">De 0 a 30. Use 0 para não dar desconto.</p>
        </div>
        <label className="tap flex items-center gap-3 font-semibold">
          <input type="checkbox" name="retirada_ativa" value="1" defaultChecked={a.retirada_ativa} className="size-6" />
          Aceitar retirada com o cliente (sem frete)
        </label>

        <fieldset className="grid gap-3 rounded-[6px] border-2 border-line-strong p-4">
          <legend className="px-2 font-semibold">Pagamento</legend>
          <p className="text-sm text-muted">
            {tokenMP ? "A chave do Mercado Pago está configurada no servidor." : "A chave do Mercado Pago ainda não foi configurada: o pagamento fica em simulação."}
          </p>
          <label className="tap flex items-center gap-3 font-semibold">
            <input type="checkbox" name="pagamento_simulado" value="1" defaultChecked={a.pagamento_simulado} className="size-6" />
            Modo de teste (simulação, ninguém paga de verdade)
          </label>
          <label className="tap flex items-center gap-3">
            <input type="checkbox" name="confirmar" value="1" className="size-6" />
            Entendo que, com o modo de teste desligado, os clientes pagam de verdade.
          </label>
        </fieldset>

        <BotaoAcao type="submit" disabled={!dono}>Salvar ajustes</BotaoAcao>
      </form>
    </div>
  );
}
