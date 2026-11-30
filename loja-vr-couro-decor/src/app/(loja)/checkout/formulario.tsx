"use client";

import { useActionState, useState } from "react";
import { BotaoAcao } from "@/components/ui";
import { campo, erroCaixa } from "@/components/campos";
import { formatarReais } from "@/lib/dinheiro";
import { finalizarCompra, type EstadoCheckout } from "./acoes";

type Opcao = { id: "padrao" | "retirada"; nome: string; prazoDias: number; precoCents: number };
const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

export function FormularioCheckout({ subtotal, opcoes, descontoPixPct, simulado }: { subtotal: number; opcoes: Opcao[]; descontoPixPct: number; simulado: boolean }) {
  const [estado, acao, enviando] = useActionState<EstadoCheckout, FormData>(finalizarCompra, {});
  const [entrega, setEntrega] = useState<Opcao["id"]>(opcoes[0]?.id ?? "padrao");
  const [pag, setPag] = useState<"pix" | "cartao" | "boleto">("pix");
  const frete = opcoes.find((o) => o.id === entrega)?.precoCents ?? 0;
  const desconto = pag === "pix" ? Math.floor((subtotal * Math.round(descontoPixPct * 100)) / 10000) : 0;
  const total = subtotal + frete - desconto;
  const lab = "grid gap-1.5";
  const retirada = entrega === "retirada";

  return (
    <form action={acao} className="grid gap-8 lg:grid-cols-[1fr_340px]" noValidate>
      <div className="grid gap-8">
        <fieldset className="grid gap-4 rounded-[6px] border border-line bg-surface p-5">
          <legend className="font-display px-1 text-xl font-semibold">Seus dados</legend>
          <div className={lab}><label htmlFor="nome" className="font-semibold">Nome completo</label><input id="nome" name="nome" autoComplete="name" required className={campo} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={lab}><label htmlFor="email" className="font-semibold">E-mail</label><input id="email" name="email" type="email" autoComplete="email" required className={campo} /></div>
            <div className={lab}><label htmlFor="telefone" className="font-semibold">Telefone com DDD</label><input id="telefone" name="telefone" type="tel" autoComplete="tel" inputMode="tel" required className={campo} /></div>
          </div>
          <div className={lab}><label htmlFor="cpf" className="font-semibold">CPF</label><input id="cpf" name="cpf" inputMode="numeric" autoComplete="off" required className={campo} /><p className="text-sm text-muted">Usado só para o pagamento e a nota.</p></div>
        </fieldset>

        <fieldset className="grid gap-4 rounded-[6px] border border-line bg-surface p-5">
          <legend className="font-display px-1 text-xl font-semibold">Entrega</legend>
          <div className="grid gap-2">
            {opcoes.map((o) => (
              <label key={o.id} className="tap flex cursor-pointer items-center justify-between gap-3 rounded-[6px] border-2 border-line-strong px-4 py-3 has-[:checked]:border-fg">
                <span className="flex items-center gap-3"><input type="radio" name="entrega" value={o.id} checked={entrega === o.id} onChange={() => setEntrega(o.id)} className="size-5" /><span>{o.nome} <span className="text-muted">· até {o.prazoDias} dia(s)</span></span></span>
                <strong>{o.precoCents === 0 ? "Grátis" : formatarReais(o.precoCents)}</strong>
              </label>
            ))}
          </div>
          <div className={lab}><label htmlFor="cep" className="font-semibold">CEP</label><input id="cep" name="cep" inputMode="numeric" autoComplete="postal-code" required className={`${campo} sm:max-w-48`} /></div>
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <div className={lab}><label htmlFor="rua" className="font-semibold">Rua</label><input id="rua" name="rua" autoComplete="address-line1" required={!retirada} defaultValue={retirada ? "-" : undefined} className={campo} /></div>
            <div className={lab}><label htmlFor="numero" className="font-semibold">Número</label><input id="numero" name="numero" required={!retirada} defaultValue={retirada ? "-" : undefined} className={campo} /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={lab}><label htmlFor="complemento" className="font-semibold">Complemento (opcional)</label><input id="complemento" name="complemento" autoComplete="address-line2" className={campo} /></div>
            <div className={lab}><label htmlFor="bairro" className="font-semibold">Bairro</label><input id="bairro" name="bairro" required defaultValue={retirada ? "-" : undefined} className={campo} /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <div className={lab}><label htmlFor="cidade" className="font-semibold">Cidade</label><input id="cidade" name="cidade" autoComplete="address-level2" required defaultValue={retirada ? "-" : undefined} className={campo} /></div>
            <div className={lab}><label htmlFor="uf" className="font-semibold">Estado</label>
              <select id="uf" name="uf" required defaultValue="" className={campo}><option value="" disabled>UF</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
          </div>
        </fieldset>

        <fieldset className="grid gap-3 rounded-[6px] border border-line bg-surface p-5">
          <legend className="font-display px-1 text-xl font-semibold">Pagamento</legend>
          {([["pix", `Pix${descontoPixPct > 0 ? ` (${String(descontoPixPct).replace(".", ",")}% de desconto)` : ""}`], ["cartao", "Cartão de crédito"], ["boleto", "Boleto"]] as const).map(([id, nome]) => (
            <label key={id} className="tap flex cursor-pointer items-center gap-3 rounded-[6px] border-2 border-line-strong px-4 py-3 has-[:checked]:border-fg">
              <input type="radio" name="pagamento" value={id} checked={pag === id} onChange={() => setPag(id)} className="size-5" /> {nome}
            </label>
          ))}
          <p className="text-sm text-muted">{simulado ? "Loja em modo de teste: nenhum dinheiro é cobrado." : "Você paga em um ambiente seguro do Mercado Pago. Não guardamos dados do seu cartão."}</p>
        </fieldset>

        <label className="flex items-start gap-3"><input type="checkbox" name="aceite" required className="mt-1 size-5" /><span>Li e aceito a política de trocas e a política de privacidade.</span></label>
        <label className="flex items-start gap-3"><input type="checkbox" name="novidades" className="mt-1 size-5" /><span>Quero receber novidades e ofertas por e-mail (opcional).</span></label>
        <div aria-hidden className="absolute -left-[9999px]"><label>Não preencha<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      </div>

      <aside className="h-fit rounded-[6px] border border-line bg-surface p-5 lg:sticky lg:top-4">
        <h2 className="font-display text-xl font-semibold">Resumo</h2>
        <dl className="mt-4 grid gap-2">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatarReais(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Frete</dt><dd>{frete === 0 ? "Grátis" : formatarReais(frete)}</dd></div>
          {desconto > 0 && <div className="flex justify-between"><dt>Desconto Pix</dt><dd>-{formatarReais(desconto)}</dd></div>}
          <div className="flex justify-between border-t border-line pt-2 text-lg font-semibold"><dt>Total</dt><dd>{formatarReais(total)}</dd></div>
        </dl>
        {estado.erro && <p role="alert" className={`mt-4 ${erroCaixa}`}>{estado.erro}</p>}
        <BotaoAcao type="submit" disabled={enviando} className="mt-5 w-full">{enviando ? "Enviando..." : "Fazer pedido"}</BotaoAcao>
      </aside>
    </form>
  );
}
