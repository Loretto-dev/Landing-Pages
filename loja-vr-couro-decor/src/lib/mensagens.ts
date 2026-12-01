/** Traduz erros do Supabase Auth para frases simples, com a acao sugerida. */
export function mensagemDeLogin(erro?: string | null): string {
  if (!erro) return "Não foi possível entrar agora. Tente de novo em instantes.";
  const e = erro.toLowerCase();
  if (e.includes("invalid login")) return "E-mail ou senha incorretos. Confira e tente de novo.";
  if (e.includes("email not confirmed")) return "Este e-mail ainda não foi confirmado. Abra o e-mail de confirmação que o Supabase enviou.";
  if (e.includes("rate limit") || e.includes("too many")) return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
  return "Não foi possível entrar agora. Tente de novo em instantes.";
}
