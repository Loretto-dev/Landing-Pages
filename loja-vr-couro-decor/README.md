# VR Couro e Decor: loja virtual e painel de gestão

Next.js (App Router) + TypeScript + Tailwind + Supabase. Loja própria, painel em `/admin` e, nas fases seguintes, integração com Mercado Livre e Shopee com estoque único.

## Estado atual

**Fase 1 (base) pronta:** banco com migrations e RLS, estoque em livro-razão com baixa atômica, login do painel, identidade visual e página inicial.
Próximas: 2 catálogo e estoque, 3 loja própria com Mercado Pago, 4 preço por canal, 5 Mercado Livre, 6 Shopee, 7 operação e relatórios.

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
3. Crie o primeiro usuário em Authentication > Users e libere como dono:
   ```sql
   insert into public.staff (user_id, role) values ('<id do usuario>', 'dono');
   ```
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
