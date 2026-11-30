"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { BotaoAcao } from "@/components/ui";
import { aviso, caixa, erroCaixa } from "@/components/campos";
import type { Previa } from "@/lib/catalogo/importacao";
import { podeImportar } from "@/lib/catalogo/importacao";
import { conferirPlanilha, importarPlanilha, type ResultadoImport } from "./acoes";

export function PainelImportar() {
  const [texto, setTexto] = useState("");
  const [nome, setNome] = useState("");
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [erro, setErro] = useState("");
  const [fim, setFim] = useState<ResultadoImport | null>(null);
  const [ocupado, iniciar] = useTransition();

  async function escolher(f: File | undefined) {
    setPrevia(null); setErro(""); setFim(null);
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) { setErro("Use um arquivo .csv. No Excel: Arquivo > Salvar como > CSV (separado por vírgulas ou ponto e vírgula)."); return; }
    setNome(f.name);
    const t = await f.text();
    setTexto(t);
    iniciar(async () => {
      const r = await conferirPlanilha(t);
      if (r.erro) setErro(r.erro); else setPrevia(r.previa ?? null);
    });
  }
  function confirmar() {
    iniciar(async () => {
      const r = await importarPlanilha(texto);
      if (r.erro) { setErro(r.erro); return; }
      setFim(r); setPrevia(null); setTexto("");
    });
  }

  return (
    <div className="grid gap-6">
      <section className={`${caixa} grid gap-4`}>
        <h2 className="font-display text-xl font-semibold">1. Baixe o modelo e preencha</h2>
        <p className="text-muted">Uma linha por variação (cor ou tamanho). Linhas com o mesmo nome de produto viram um produto só. Os produtos entram como rascunho: você confere e ativa depois.</p>
        <a href="/admin/importar/modelo" className="tap inline-flex w-fit items-center rounded-[6px] border-2 border-fg px-6 font-semibold hover:bg-fg hover:text-bg" download>Baixar modelo (CSV)</a>
      </section>

      <section className={`${caixa} grid gap-4`}>
        <h2 className="font-display text-xl font-semibold">2. Envie a planilha</h2>
        <label className="tap inline-flex w-fit cursor-pointer items-center rounded-[6px] bg-accent px-6 font-semibold text-accent-fg hover:bg-accent-hover">
          Escolher arquivo CSV
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => escolher(e.target.files?.[0])} />
        </label>
        {nome && <p className="text-muted">Arquivo: {nome}</p>}
        {ocupado && <p role="status" className="font-medium">Trabalhando... pode levar um pouco se tiver fotos.</p>}
        {erro && <p role="alert" className={erroCaixa}>{erro}</p>}
      </section>

      {previa && (
        <section className={`${caixa} grid gap-4`} aria-labelledby="previa">
          <h2 id="previa" className="font-display text-xl font-semibold">3. Confira antes de importar</h2>
          <p className="font-medium">{previa.produtos.length} produto(s), {previa.produtos.reduce((n, p) => n + p.variacoes.length, 0)} variação(ões).{previa.categoriasNovas.length > 0 && ` Categorias novas que serão criadas: ${previa.categoriasNovas.join(", ")}.`}</p>
          {previa.erros.length > 0 && (
            <div role="alert" className={erroCaixa}>
              <p>{podeImportar(previa) ? "Avisos:" : "Corrija estes pontos na planilha e envie de novo:"}</p>
              <ul className="mt-2 list-disc pl-5">{previa.erros.slice(0, 50).map((e, i) => <li key={i}>Linha {e.linha}: {e.mensagem}</li>)}</ul>
              {previa.erros.length > 50 && <p className="mt-2">...e mais {previa.erros.length - 50}.</p>}
            </div>
          )}
          {podeImportar(previa) && (
            <>
              <ul className="grid gap-1">{previa.produtos.slice(0, 10).map((p) => <li key={p.titulo}><strong>{p.titulo}</strong> · {p.variacoes.length} variação(ões){p.categoria ? ` · ${p.categoria}` : ""}</li>)}</ul>
              <BotaoAcao type="button" onClick={confirmar} disabled={ocupado} className="w-fit">Importar agora</BotaoAcao>
            </>
          )}
        </section>
      )}

      {fim && (
        <section className={`${aviso} grid gap-2`} role="status">
          <p>Pronto: {fim.produtos} produto(s), {fim.variacoes} variação(ões) e {fim.fotos} foto(s) importados.</p>
          {fim.avisos && fim.avisos.length > 0 && <ul className="list-disc pl-5">{fim.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>}
          <Link href="/admin/produtos" className="font-semibold underline">Ver produtos</Link>
        </section>
      )}
    </div>
  );
}
