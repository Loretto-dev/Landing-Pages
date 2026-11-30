import { Titulo } from "@/components/ui";
import { exigirEquipe } from "@/lib/admin-auth";
import { PainelImportar } from "./painel";

export const maxDuration = 60;

export default async function Importar() {
  await exigirEquipe();
  return (
    <div className="grid gap-6">
      <div>
        <Titulo as="h1">Importar planilha</Titulo>
        <p className="mt-2 text-muted">Cadastre vários produtos de uma vez. Aceita arquivo CSV. Se sua planilha está em Excel, salve como CSV antes.</p>
      </div>
      <PainelImportar />
    </div>
  );
}
