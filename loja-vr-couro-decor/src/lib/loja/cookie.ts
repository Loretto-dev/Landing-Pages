import "server-only";
import { cookies } from "next/headers";
import { COOKIE_CARRINHO, gravarCarrinho, lerCarrinho, type ItemCarrinho } from "./carrinho";

export async function carrinhoAtual(): Promise<ItemCarrinho[]> {
  return lerCarrinho((await cookies()).get(COOKIE_CARRINHO)?.value);
}
export async function salvarCarrinho(itens: ItemCarrinho[]): Promise<void> {
  const c = await cookies();
  if (itens.length === 0) { c.delete(COOKIE_CARRINHO); return; }
  c.set(COOKIE_CARRINHO, gravarCarrinho(itens), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
}
