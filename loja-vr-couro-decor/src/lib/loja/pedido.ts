import { z } from "zod";
import { normalizarCep } from "./frete";

export function cpfValido(texto: string): boolean {
  const d = texto.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dig = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dig(9) === Number(d[9]) && dig(10) === Number(d[10]);
}

const so = (n: number) => z.string().trim().min(1, "Preencha todos os campos do endereço.").max(n);
export const checkoutZ = z.object({
  nome: z.string().trim().min(3, "Digite seu nome completo.").max(120),
  email: z.string().trim().toLowerCase().email("Digite um e-mail válido.").max(160),
  telefone: z.string().trim().refine((t) => /^\d{10,11}$/.test(t.replace(/\D/g, "")), "Digite o telefone com DDD."),
  cpf: z.string().trim().refine(cpfValido, "CPF inválido. Confira os números."),
  cep: z.string().refine((c) => normalizarCep(c) !== null, "CEP inválido."),
  rua: so(120), numero: so(20), complemento: z.string().trim().max(60).default(""), bairro: so(80), cidade: so(80),
  uf: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Escolha o estado (sigla com 2 letras)."),
  entrega: z.enum(["padrao", "retirada"]),
  pagamento: z.enum(["pix", "cartao", "boleto"]),
  aceite: z.literal("on", { error: "Marque que você leu e aceita a política de trocas e privacidade." }),
  novidades: z.string().optional(),
});
export type DadosCheckout = z.infer<typeof checkoutZ>;
