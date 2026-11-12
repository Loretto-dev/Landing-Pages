# Supabase da Aproxima

Tudo da Aproxima sai do projeto antigo (que é de outro negócio) para um projeto próprio, na conta bravonteconnect.

1. Criar o projeto novo (região São Paulo) e rodar `schema.sql`, trocando `__PROJECT_REF__` pelo ref do projeto novo.
2. Rodar `dados.sql` (fica em /mnt/project-files/aproxima-supabase/, porque tem dados de clientes).
3. Publicar as Edge Functions de `functions/` com verify_jwt desligado (as duas fazem a própria checagem).
4. Trocar a URL e a chave pública (publishable) nos arquivos que apontam para o projeto antigo
   (`grep -rl nlkcroygnjhwyhqywive`), redeployar no Vercel e testar pedido, prévia e aprovação.
5. Só então, com autorização, apagar as tabelas, funções, bucket e Edge Functions `aproxima*` do projeto antigo.

Segredos das funções (painel > Edge Functions > Secrets): RESEND_API_KEY, AVISO_EMAIL; CALLMEBOT_APIKEY e
CALLMEBOT_PHONE quando o CallMeBot abrir vaga; CORA_* só se voltar a usar a API do Cora.
