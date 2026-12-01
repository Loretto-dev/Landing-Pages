import { NextResponse } from "next/server";

// Sem dados sensiveis: so confirma que o servidor respondeu e quais configuracoes existem (sim/nao).
export function GET() {
  return NextResponse.json({
    ok: true,
    supabase: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    chaveServidor: Boolean(process.env.SUPABASE_SECRET_KEY),
  });
}
