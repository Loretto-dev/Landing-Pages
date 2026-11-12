# Aproxima · aprovação de clientes

Cada cliente tem uma pasta com nome aleatório (`<cliente>-<hex>/`) com `index.html` e `img/` (prévias com marca d'água, QR coberto).
O link enviado é `https://<dominio>/<pasta>/#t=<token>`. O token fica só no link (depois do #, não vai ao servidor) e o banco guarda apenas o sha256.

Supabase (projeto enixxhvgrngiavaktvol): tabelas `aproxima_aprovacoes` e `aproxima_aprovacao_respostas` (RLS, sem acesso direto),
RPCs `aproxima_aprovacao_get(slug, token)` e `aproxima_aprovacao_responder(...)`. Ver respostas:

    select a.cliente, r.* from aproxima_aprovacao_respostas r
    join aproxima_aprovacoes a on a.id = r.aprovacao_id order by r.created_at desc;

Deploy: `npx vercel --scope lorettodevs-projects deploy --prod --yes --name aproxima-aprovacao` dentro desta pasta.

Página de links publicada no mesmo projeto: `atwo-site/` (cópia de `../a-two-links/`) é servida na raiz de
`atwo.aproximebrasil.online` por rewrite de host (`/` e `/assets/*`). Ao mudar `a-two-links/`, copie de novo para `atwo-site/`.
Outros hosts caem em `inicio.html` (placeholder).
