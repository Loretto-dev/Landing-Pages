export const CSV_MAX_BYTES = 2 * 1024 * 1024;
export const CSV_MAX_LINHAS = 2000;

/** Le CSV com aspas, ";" ou ",", BOM e quebras de linha do Windows. */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const primeira = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeira.match(/;/g) ?? []).length >= (primeira.match(/,/g) ?? []).length ? ";" : ",";
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo); campo = "";
      if (linha.some((x) => x.trim() !== "")) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim() !== "")) linhas.push(linha);
  return linhas;
}

export const COLUNAS_MODELO = [
  "produto", "descricao", "categoria", "material", "peso_g", "comprimento_mm", "largura_mm", "altura_mm",
  "sku", "cor", "tamanho", "acabamento", "medida", "custo", "preco", "estoque", "gtin", "fotos_urls",
] as const;

export function modeloCsv(): string {
  const exemplo = [
    ["Cinto Rústico", "Cinto de couro legítimo, fivela de metal.", "Cintos", "Couro", "300", "1100", "40", "5", "CINT-RUS-CAR-M", "Caramelo", "M", "", "", "45,90", "89,90", "10", "", ""],
    ["Cinto Rústico", "", "", "", "", "", "", "", "CINT-RUS-CAR-G", "Caramelo", "G", "", "", "47,90", "92,90", "6", "", ""],
  ];
  return "﻿" + [COLUNAS_MODELO.join(";"), ...exemplo.map((l) => l.join(";"))].join("\r\n") + "\r\n";
}
