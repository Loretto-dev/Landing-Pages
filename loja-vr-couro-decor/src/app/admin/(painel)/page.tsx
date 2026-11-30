import { CheckCircle, Circle } from "@phosphor-icons/react/dist/ssr";
import { exigirEquipe } from "@/lib/admin-auth";
import { site, whatsappHref } from "@/lib/site";
import { criarClienteServidor } from "@/lib/supabase/server";
import { Titulo } from "@/components/ui";

type Passo = { feito: boolean; titulo: string; detalhe: string };

export default async function VisaoGeral() {
  const equipe = await exigirEquipe();
  const supabase = await criarClienteServidor();
  const { data: canais } = (await supabase?.from("channels").select("id,name,enabled,simulate").order("name")) ?? { data: [] };
  const { count: totalProdutos } = (await supabase?.from("products").select("id", { count: "exact", head: true })) ?? { count: 0 };

  const passos: Passo[] = [
    { feito: true, titulo: "Painel e login funcionando", detalhe: `Você entrou como ${equipe.papel === "dono" ? "dono" : "equipe"}.` },
    {
      feito: Boolean(whatsappHref && site.cidadeUf && site.cnpj),
      titulo: "Dados da loja preenchidos",
      detalhe: "Faltam WhatsApp, cidade ou CNPJ na configuração do projeto. Eles aparecem no site e no rodapé assim que forem preenchidos.",
    },
    {
      feito: (totalProdutos ?? 0) > 0,
      titulo: "Primeiros produtos cadastrados",
      detalhe: "O cadastro de produtos chega na próxima etapa (Fase 2), com fotos, variações e estoque.",
    },
    {
      feito: false,
      titulo: "Contas dos canais conectadas",
      detalhe: "Mercado Livre, Shopee e Mercado Pago entram nas fases 3, 5 e 6. Por segurança, todos começam em modo simulação.",
    },
  ];

  return (
    <div className="grid gap-10">
      <div>
        <Titulo as="h1">Visão geral</Titulo>
        <p className="mt-2 text-muted">Aqui você vai acompanhar vendas, estoque e erros dos canais. Por enquanto, o primeiro passo é deixar tudo configurado.</p>
      </div>

      <section aria-labelledby="passos">
        <h2 id="passos" className="font-display text-xl font-semibold">Primeiros passos</h2>
        <ul className="mt-4 grid gap-3">
          {passos.map((p) => (
            <li key={p.titulo} className="flex gap-4 rounded-[6px] border border-line bg-surface p-4">
              {p.feito ? <CheckCircle size={28} weight="fill" className="shrink-0 text-ok" aria-label="Feito" /> : <Circle size={28} className="shrink-0 text-muted" aria-label="Pendente" />}
              <div>
                <p className="font-semibold">{p.titulo}</p>
                <p className="text-muted">{p.detalhe}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="canais">
        <h2 id="canais" className="font-display text-xl font-semibold">Canais de venda</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {(canais ?? []).map((c) => (
            <li key={c.id} className="rounded-[6px] border border-line bg-surface p-4">
              <p className="font-semibold">{c.name}</p>
              <p className="text-muted">{c.enabled ? "Ligado" : "Desligado"}</p>
              {c.simulate && <p className="mt-2 inline-block rounded border border-line-strong px-2 py-0.5 text-sm font-semibold">Modo simulação</p>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
