# VR Couro e Decor: loja virtual e painel de gestão

Next.js (App Router) + TypeScript + Tailwind + Supabase. Loja própria, painel em `/admin` e, nas fases seguintes, integração com Mercado Livre e Shopee com estoque único.

## Estado atual

**Fases 1 a 5 prontas (a 5 sem teste na API real):** base e banco, catálogo e estoque, loja própria, preço por canal e Mercado Livre (`/admin/canais`).
Próximas: 6 Shopee, 7 operação e relatórios.

## Loja própria (Fase 3)

- Preço, frete e estoque são sempre recalculados no servidor; o carrinho guarda só variação e quantidade.
- O pedido reserva o estoque na hora; o pagamento confirmado baixa a reserva. Pedido não pago expira (`expire_unpaid_orders`): agende essa função a cada 15 minutos (Supabase cron / pg_cron).
- Pagamento em **simulação** enquanto não houver `MERCADOPAGO_ACCESS_TOKEN` ou enquanto o modo de teste estiver ligado em `/admin/loja`.
- Webhook do Mercado Pago: configure `https://SEU-DOMINIO/api/webhooks/mercadopago` no painel deles e guarde a assinatura secreta em `MERCADOPAGO_WEBHOOK_SECRET`.
- E-mails dos pedidos: `RESEND_API_KEY` e `EMAIL_FROM` (domínio verificado). Sem eles, nada é enviado.
- Frete é um valor fixo configurável até conectarmos o Melhor Envio.

## Mercado Livre (Fase 5)

- Tudo em simulação até existirem `ML_CLIENT_ID`, `ML_CLIENT_SECRET` e `CHANNEL_TOKEN_ENCRYPTION_KEY`. Conexão (OAuth) só pelo dono em `/admin/canais`; os tokens ficam criptografados (AES-GCM) no banco.
- Webhook: `https://SEU-DOMINIO/api/webhooks/mercadolivre`. Ele só registra o aviso e entra na fila; o pedido é buscado na API do Mercado Livre (o corpo do aviso nunca é confiado).
- Fila: `/api/cron/sync` (protegida por `CRON_SECRET`) roda 1 vez por dia (09:00 UTC) pelo `vercel.json`, porque o plano gratuito da Vercel não aceita mais que isso. Para rodar a cada 15 minutos use o plano Pro ou um agendador externo que chame a rota com o `CRON_SECRET`. Ela também libera reservas de pedidos não pagos.
- Mudou o estoque ou o preço de um anúncio publicado: o banco enfileira o envio sozinho. Pedido do marketplace baixa o estoque uma única vez; cancelamento devolve.

## Como rodar

```bash
cd loja-vr-couro-decor
npm install
cp .env.example .env.local   # preencha o que tiver; o que ficar vazio some do site
npm run dev                  # http://localhost:3000
```

Sem Supabase configurado a página inicial funciona (mostra o catálogo vazio) e o painel avisa que falta conectar o banco.

## Conectar o banco (Supabase)

1. Crie um projeto no Supabase e copie a URL e a chave publicável para o arquivo de configuração local. A chave secreta (`SUPABASE_SECRET_KEY`) só vai no servidor.
2. Aplique `supabase/migrations/*.sql` (pelo CLI `supabase db push` ou colando no editor SQL).
3. Crie o primeiro usuário em Authentication > Users e rode `supabase/seed/liberar-dono.sql` no editor SQL (troque o e-mail dentro dele).
4. Entre em `/admin/login`.

## Testes

```bash
npm test          # regras do site (link de WhatsApp etc.)
npm run db:test   # migrations, RLS, estoque, idempotência e 30 vendas simultâneas (precisa de Postgres local)
npm run typecheck
```

`db:test` usa `PGUSER`, `PGHOST` e `PGPASSWORD` (padrão postgres/localhost/postgres) e cria um banco descartável.

## Regras de segurança já valendo

- Todas as tabelas têm RLS. A vitrine pública só lê o que está ativo.
- Estoque só muda pela função `apply_stock_movement`, que trava a linha do saldo. Duas vendas da última peça: uma passa, a outra recebe `sem_estoque`. A mesma chave de idempotência nunca baixa duas vezes. O histórico não pode ser editado nem apagado.
- Escrita de estoque, pedidos, filas e credenciais só com a chave secreta, no servidor. `channel_credentials` não tem política nenhuma: nem a equipe lê.
- Papéis de equipe vêm da tabela `staff`, nunca de dados que o usuário edita.
- Todo canal começa desligado e em modo simulação.

## Dados que a loja ainda precisa receber

Cidade/UF, WhatsApp, e-mail, Instagram, CNPJ, categorias e produtos reais, fotos. Tudo é configurável; nada foi inventado.
As seis categorias da página inicial (cintos, carteiras, bolsas, selaria, decoração rústica, acessórios) são sugestões baseadas na descrição da loja e aparecem só até o dono cadastrar as reais.
