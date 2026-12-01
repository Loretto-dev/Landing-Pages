/** Converte texto digitado ("R$ 1.234,50", "45,9", "45.90") em centavos. Devolve null se nao for um valor valido. */
export function parseReais(texto: string | null | undefined): number | null {
  if (texto == null) return null;
  let t = String(texto).trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (t === "" || /[^0-9.,]/.test(t)) return null;
  if (t.includes(",")) {
    t = t.replace(/\./g, "").replace(",", ".");
  } else if ((t.match(/\./g) ?? []).length === 1 && /\.\d{1,2}$/.test(t)) {
    // "45.90": ponto decimal
  } else {
    t = t.replace(/\./g, "");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const centavos = Math.round(parseFloat(t) * 100);
  return Number.isSafeInteger(centavos) && centavos <= 100_000_000_00 ? centavos : null;
}

export function formatarReais(centavos: number | null | undefined): string {
  if (centavos == null) return "";
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Valor para preencher um campo de texto ("45,90"). */
export function centavosParaCampo(centavos: number | null | undefined): string {
  if (centavos == null) return "";
  return (centavos / 100).toFixed(2).replace(".", ",");
}
