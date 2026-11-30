import { parseReais } from "../dinheiro";
import { normalizarSku, SKU_VALIDO } from "./sku";
import { COLUNAS_MODELO, CSV_MAX_LINHAS } from "./csv";

export type VariacaoImportada = {
  linha: number;
  sku: string;
  atributos: Record<string, string>;
  custoCentavos: number;
  precoCentavos: number | null;
  estoque: number;
  gtin: string | null;
  fotos: string[];
};
export type ProdutoImportado = {
  titulo: string;
  descricao: string;
  categoria: string | null;
  material: string | null;
  pesoG: number | null;
  comprimentoMm: number | null;
  larguraMm: number | null;
  alturaMm: number | null;
  variacoes: VariacaoImportada[];
};
export type ErroLinha = { linha: number; mensagem: string };
export type Previa = { produtos: ProdutoImportado[]; erros: ErroLinha[]; categoriasNovas: string[]; totalLinhas: number };

const ATRIBUTOS = ["cor", "tamanho", "acabamento", "medida"] as const;

function inteiro(v: string): number | null {
  const t = v.trim();
  if (t === "") return null;
  return /^\d+$/.test(t) ? Number(t) : NaN;
}

/** Valida a planilha inteira sem gravar nada. Cada problema vira uma frase com o numero da linha. */
export function validarPlanilha(linhas: string[][], categoriasExistentes: string[]): Previa {
  const erros: ErroLinha[] = [];
  if (linhas.length === 0) return { produtos: [], erros: [{ linha: 1, mensagem: "A planilha está vazia." }], categoriasNovas: [], totalLinhas: 0 };

  const cab = linhas[0].map((c) => c.trim().toLowerCase());
  const faltando = (["produto", "sku"] as const).filter((c) => !cab.includes(c));
  if (faltando.length) {
    return { produtos: [], erros: [{ linha: 1, mensagem: `Faltam as colunas: ${faltando.join(", ")}. Baixe o modelo e use os mesmos títulos.` }], categoriasNovas: [], totalLinhas: 0 };
  }
  const desconhecidas = cab.filter((c) => c && !(COLUNAS_MODELO as readonly string[]).includes(c));
  if (desconhecidas.length) erros.push({ linha: 1, mensagem: `Colunas ignoradas por não existirem no modelo: ${desconhecidas.join(", ")}.` });

  const dados = linhas.slice(1);
  if (dados.length > CSV_MAX_LINHAS) {
    return { produtos: [], erros: [{ linha: 1, mensagem: `A planilha tem ${dados.length} linhas. O máximo por importação é ${CSV_MAX_LINHAS}.` }], categoriasNovas: [], totalLinhas: dados.length };
  }

  const col = (l: string[], nome: string) => (l[cab.indexOf(nome)] ?? "").trim();
  const produtos = new Map<string, ProdutoImportado>();
  const skusVistos = new Map<string, number>();
  const catExistentes = new Map(categoriasExistentes.map((c) => [c.toLowerCase(), c]));
  const catNovas = new Map<string, string>();

  dados.forEach((l, i) => {
    const n = i + 2;
    const antes = erros.length;
    const titulo = col(l, "produto");
    const skuBruto = col(l, "sku");
    if (titulo.length < 3) erros.push({ linha: n, mensagem: "O nome do produto precisa ter pelo menos 3 letras." });
    if (titulo.length > 200) erros.push({ linha: n, mensagem: "O nome do produto passa de 200 letras." });

    const sku = normalizarSku(skuBruto);
    if (!SKU_VALIDO.test(sku)) erros.push({ linha: n, mensagem: `SKU "${skuBruto}" inválido. Use 2 a 64 letras maiúsculas, números, ponto, hífen ou sublinhado.` });
    else if (skusVistos.has(sku)) erros.push({ linha: n, mensagem: `SKU ${sku} repetido (já aparece na linha ${skusVistos.get(sku)}).` });
    else skusVistos.set(sku, n);

    const custoTxt = col(l, "custo");
    const custo = custoTxt === "" ? 0 : parseReais(custoTxt);
    if (custo === null) erros.push({ linha: n, mensagem: `Custo "${custoTxt}" inválido. Exemplo: 45,90.` });

    const precoTxt = col(l, "preco");
    const preco = precoTxt === "" ? null : parseReais(precoTxt);
    if (precoTxt !== "" && preco === null) erros.push({ linha: n, mensagem: `Preço "${precoTxt}" inválido. Exemplo: 89,90.` });

    const estTxt = col(l, "estoque");
    const estoque = inteiro(estTxt);
    if (Number.isNaN(estoque)) erros.push({ linha: n, mensagem: `Estoque "${estTxt}" inválido. Use um número inteiro, sem sinal.` });
    if (estoque !== null && estoque > 100000) erros.push({ linha: n, mensagem: "Estoque acima de 100.000 parece engano." });

    const gtin = col(l, "gtin");
    if (gtin && !/^\d{8,14}$/.test(gtin)) erros.push({ linha: n, mensagem: `Código de barras "${gtin}" inválido (8 a 14 números).` });

    const fotos = col(l, "fotos_urls").split(/[|\s]+/).filter(Boolean);
    for (const u of fotos) if (!/^https:\/\//i.test(u)) erros.push({ linha: n, mensagem: `Foto "${u.slice(0, 60)}" precisa começar com https://.` });
    if (fotos.length > 10) erros.push({ linha: n, mensagem: "No máximo 10 fotos por linha." });

    const medidas: Record<string, number | null> = {};
    for (const campo of ["peso_g", "comprimento_mm", "largura_mm", "altura_mm"]) {
      const v = inteiro(col(l, campo));
      if (Number.isNaN(v)) erros.push({ linha: n, mensagem: `${campo} inválido. Use número inteiro.` });
      medidas[campo] = Number.isNaN(v) ? null : v;
    }

    const atributos: Record<string, string> = {};
    for (const a of ATRIBUTOS) if (col(l, a)) atributos[a] = col(l, a).slice(0, 60);

    if (erros.length > antes || titulo.length < 3) return;

    const chave = titulo.toLowerCase();
    let p = produtos.get(chave);
    if (!p) {
      const cat = col(l, "categoria");
      let categoria: string | null = null;
      if (cat) {
        categoria = catExistentes.get(cat.toLowerCase()) ?? catNovas.get(cat.toLowerCase()) ?? null;
        if (!categoria) { categoria = cat; catNovas.set(cat.toLowerCase(), cat); }
      }
      p = {
        titulo, descricao: col(l, "descricao"), categoria, material: col(l, "material") || null,
        pesoG: medidas.peso_g, comprimentoMm: medidas.comprimento_mm, larguraMm: medidas.largura_mm, alturaMm: medidas.altura_mm,
        variacoes: [],
      };
      produtos.set(chave, p);
    }
    p.variacoes.push({ linha: n, sku, atributos, custoCentavos: custo ?? 0, precoCentavos: preco, estoque: estoque ?? 0, gtin: gtin || null, fotos });
  });

  return { produtos: [...produtos.values()], erros, categoriasNovas: [...catNovas.values()], totalLinhas: dados.length };
}

/** So pode importar se nao ha nenhum erro de linha (so o aviso de colunas ignoradas nao impede). */
export function podeImportar(p: Previa): boolean {
  return p.produtos.length > 0 && p.erros.every((e) => e.linha === 1 && e.mensagem.startsWith("Colunas ignoradas"));
}
