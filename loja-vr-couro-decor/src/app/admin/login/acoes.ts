"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { mensagemDeLogin } from "@/lib/mensagens";
import { criarClienteServidor } from "@/lib/supabase/server";

const esquema = z.object({
  email: z.string().trim().email("Digite um e-mail válido."),
  senha: z.string().min(6, "A senha tem pelo menos 6 caracteres."),
});

export type EstadoLogin = { erro?: string };

export async function entrar(_anterior: EstadoLogin, dados: FormData): Promise<EstadoLogin> {
  const lido = esquema.safeParse({ email: dados.get("email"), senha: dados.get("senha") });
  if (!lido.success) return { erro: lido.error.issues[0]?.message ?? "Confira os dados." };

  const supabase = await criarClienteServidor();
  if (!supabase) return { erro: "O Supabase ainda não foi configurado. Veja o modelo de configuração do projeto." };

  const { error } = await supabase.auth.signInWithPassword({ email: lido.data.email, password: lido.data.senha });
  if (error) return { erro: mensagemDeLogin(error.message) };
  redirect("/admin");
}

export async function sair() {
  const supabase = await criarClienteServidor();
  await supabase?.auth.signOut();
  redirect("/admin/login");
}
