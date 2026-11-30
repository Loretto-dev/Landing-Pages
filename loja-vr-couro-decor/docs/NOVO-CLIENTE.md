# Como criar uma copia da plataforma para um novo cliente

Modelo escolhido: **uma copia por cliente**. Cada cliente tem seu proprio projeto Supabase e seu proprio deploy. Os dados nunca se misturam.

1. Fork ou copia desta pasta para o repositorio do cliente.
2. Crie um projeto Supabase novo (conta do cliente ou sua). Aplique `supabase/migrations/*.sql` e rode `supabase/seed/liberar-dono.sql` com o e-mail do dono.
3. Crie um projeto Vercel novo e preencha as variaveis de ambiente a partir do `.env.example`. A chave secreta so no servidor.
4. Marca: troque `NEXT_PUBLIC_BRAND_NAME` e `NEXT_PUBLIC_BRAND_SLOGAN`, os arquivos de `public/marca/` e `public/og.png`, e as cores em `src/app/globals.css` (bloco `:root`). Confira o contraste (texto 4,5:1).
5. Dados da loja: cidade, WhatsApp, e-mail, Instagram, CNPJ (vazio some do site).
6. Categorias e produtos: pelo painel.
7. Canais: cada cliente cria o proprio app no Mercado Livre e na Shopee. Os canais comecam em modo simulacao.
8. Rode `npm run db:test` e `npm run build` antes de entregar.

Pendente para quando virar produto: textos da pagina inicial (hoje falam de couro) virarem configuraveis pelo painel.
