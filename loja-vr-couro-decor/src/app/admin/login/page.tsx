import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { supabaseConfigurado, criarClienteServidor } from "@/lib/supabase/server";
import { NOME } from "@/lib/site";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar no painel", robots: { index: false, follow: false } };

export default async function Entrada({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const supabase = await criarClienteServidor();
  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (data?.claims && !erro) redirect("/admin");
  }

  return (
    <main className="grid min-h-[100dvh] place-items-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 flex items-center gap-4">
          <Image src="/marca/selo-160.webp" alt="" width={56} height={63} priority />
          <div>
            <p className="font-display text-xl font-semibold">{NOME}</p>
            <h1 className="text-muted">Painel de gestão</h1>
          </div>
        </div>
        <div className="rounded-[6px] border border-line bg-surface p-6 sm:p-8">
          {!supabaseConfigurado ? (
            <p role="status" className="font-medium">
              O banco ainda não está conectado. Preencha as chaves do Supabase na configuração local do projeto (o modelo está no arquivo de exemplo) e reinicie o servidor.
            </p>
          ) : (
            <>
              {erro === "sem-acesso" && (
                <p role="alert" className="mb-5 rounded-[6px] border-2 border-danger px-4 py-3 font-medium text-danger">
                  Este e-mail entrou, mas ainda não faz parte da equipe da loja. Peça ao dono para liberar o acesso.
                </p>
              )}
              <FormularioLogin />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
