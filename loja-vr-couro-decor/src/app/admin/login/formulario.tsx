"use client";

import { useActionState } from "react";
import { BotaoAcao } from "@/components/ui";
import { entrar, type EstadoLogin } from "./acoes";

const campo =
  "tap w-full rounded-[6px] border-2 border-line-strong bg-surface px-4 py-3 text-base text-fg placeholder:text-muted focus:border-fg";

export function FormularioLogin() {
  const [estado, acao, enviando] = useActionState<EstadoLogin, FormData>(entrar, {});
  return (
    <form action={acao} className="grid gap-5" noValidate>
      <div className="grid gap-2">
        <label htmlFor="email" className="font-semibold">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={campo} aria-describedby={estado.erro ? "erro" : undefined} />
      </div>
      <div className="grid gap-2">
        <label htmlFor="senha" className="font-semibold">Senha</label>
        <input id="senha" name="senha" type="password" autoComplete="current-password" required minLength={6} className={campo} />
      </div>
      {estado.erro && (
        <p id="erro" role="alert" className="rounded-[6px] border-2 border-danger px-4 py-3 font-medium text-danger">
          {estado.erro}
        </p>
      )}
      <BotaoAcao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Entrando..." : "Entrar"}
      </BotaoAcao>
    </form>
  );
}
