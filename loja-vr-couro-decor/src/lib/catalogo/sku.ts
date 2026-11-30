const PALAVRAS_SOLTAS = new Set(["de", "da", "do", "das", "dos", "e", "com", "para", "em", "a", "o"]);

function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** "Caramelo" vira "CAR"; "M" e "42" ficam como estao. */
export function abreviar(valor: string): string {
  const limpo = semAcento(valor).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return limpo.length <= 3 ? limpo : limpo.slice(0, 3);
}

/** "Cinto Rústico de Couro" vira "CINT-RUS". */
export function skuBase(titulo: string): string {
  const palavras = semAcento(titulo)
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((p) => p && !PALAVRAS_SOLTAS.has(p.toLowerCase()));
  if (palavras.length === 0) return "PROD";
  const [a, b] = palavras;
  return b ? `${a.slice(0, 4)}-${b.slice(0, 3)}` : a.slice(0, 6);
}

export type Opcao = { nome: string; valores: string[] };
export type LinhaVariacao = { atributos: Record<string, string>; sku: string };

export const MAX_VARIACOES = 200;

/** Combina as opcoes (cor x tamanho x ...) em linhas de variacao com SKU sugerido unico. */
export function gerarVariacoes(titulo: string, opcoes: Opcao[]): LinhaVariacao[] {
  const validas = opcoes
    .map((o) => ({ nome: o.nome.trim(), valores: [...new Set(o.valores.map((v) => v.trim()).filter(Boolean))] }))
    .filter((o) => o.nome && o.valores.length > 0);

  const total = validas.reduce((n, o) => n * o.valores.length, 1);
  if (total > MAX_VARIACOES) throw new Error(`Essas opções geram ${total} variações. O máximo é ${MAX_VARIACOES}.`);

  let combos: Record<string, string>[] = [{}];
  for (const o of validas) {
    combos = combos.flatMap((c) => o.valores.map((v) => ({ ...c, [o.nome]: v })));
  }

  const base = skuBase(titulo);
  const usados = new Set<string>();
  return combos.map((atributos) => {
    const partes = Object.values(atributos).map(abreviar).filter(Boolean);
    let sku = [base, ...partes].join("-");
    let n = 1;
    while (usados.has(sku)) sku = `${[base, ...partes].join("-")}-${++n}`;
    usados.add(sku);
    return { atributos, sku };
  });
}

export const SKU_VALIDO = /^[A-Z0-9][A-Z0-9._-]{1,63}$/;
export function normalizarSku(s: string): string {
  return s.trim().toUpperCase();
}
