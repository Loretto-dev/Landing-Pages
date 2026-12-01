import { equipeOuNull } from "@/lib/admin-auth";
import { modeloCsv } from "@/lib/catalogo/csv";

export async function GET() {
  if (!(await equipeOuNull())) return new Response("Entre no painel.", { status: 401 });
  return new Response(modeloCsv(), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="modelo-produtos.csv"', "cache-control": "no-store" },
  });
}
