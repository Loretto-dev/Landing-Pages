\set ON_ERROR_STOP on
\set QUIET on
create schema testes; grant usage on schema testes to public;
create table testes._r(nome text, passou boolean); grant all on testes._r to public;
\o /dev/null
insert into products (title, status) values ('Cinto Canal','ativo');
insert into variants (product_id, sku, cost_cents) select id, 'CN-A', 3000 from products where title='Cinto Canal';
select apply_stock_movement((select id from variants where sku='CN-A'),(select id from stock_locations),'entrada',5);

create temp table res(n text, v text);
insert into res select 'imp1', import_channel_order('mercadolivre','ML-1','{"paid":true,"total_cents":20000,"shipping_cents":0,"buyer":{"name":"Ana","email":"a@a.com"},"items":[{"sku":"cn-a","qty":2,"unit_price_cents":10000,"title":"Cinto"}]}'::jsonb);
insert into res select 'imp2', import_channel_order('mercadolivre','ML-1','{"paid":true,"items":[{"sku":"CN-A","qty":2,"unit_price_cents":10000}]}'::jsonb);
insert into testes._r values ('importa pedido do marketplace', (select v = 'importado' from res where n='imp1'));
insert into testes._r values ('webhook repetido nao duplica', (select v = 'ja_importado' from res where n='imp2'));
insert into testes._r values ('estoque baixou 2 uma vez', (select on_hand = 3 from inventory_items where variant_id = (select id from variants where sku='CN-A')));
insert into testes._r values ('pedido gravado com total', (select total_cents = 20000 and payment_status='pago' and status='a_separar' from orders where channel_order_id='ML-1'));

insert into res select 'neg', import_channel_order('mercadolivre','ML-2','{"paid":true,"items":[{"sku":"CN-A","qty":5,"unit_price_cents":10000}]}'::jsonb);
insert into testes._r values ('falta de estoque vai para revisao', (select v = 'importado_com_revisao' from res where n='neg') and (select needs_manual_review from orders where channel_order_id='ML-2'));
insert into res select 'sku', import_channel_order('shopee','SH-1','{"paid":true,"items":[{"sku":"NAO-EXISTE","qty":1,"unit_price_cents":500}]}'::jsonb);
insert into testes._r values ('sku desconhecido vai para revisao', (select v = 'importado_com_revisao' from res where n='sku'));

insert into res select 'c1', cancel_channel_order('mercadolivre','ML-1');
insert into res select 'c2', cancel_channel_order('mercadolivre','ML-1');
insert into testes._r values ('cancelamento devolve estoque uma vez', (select v='cancelado' from res where n='c1') and (select v='ja_cancelado' from res where n='c2'));
insert into testes._r values ('saldo apos cancelar = 0 (5-2-5+2)', (select on_hand = 0 from inventory_items where variant_id = (select id from variants where sku='CN-A')));


-- gatilhos de sincronizacao: so avisam o canal onde o item esta publicado
insert into channel_listings (variant_id, channel_id, status, external_id, price_cents) select id, 'mercadolivre', 'publicado', 'MLB1', 10000 from variants where sku='CN-A';
delete from sync_jobs;
select apply_stock_movement((select id from variants where sku='CN-A'),(select id from stock_locations),'entrada',2);
insert into testes._r values ('estoque mudou enfileira envio ao ML', (select count(*) = 1 from sync_jobs where kind='enviar_estoque' and channel_id='mercadolivre'));
select apply_stock_movement((select id from variants where sku='CN-A'),(select id from stock_locations),'entrada',1);
insert into testes._r values ('mudancas seguidas nao duplicam o job', (select count(*) = 1 from sync_jobs where kind='enviar_estoque'));
update channel_listings set price_cents = 12000 where channel_id='mercadolivre';
insert into testes._r values ('preco mudou enfileira envio', (select count(*) = 1 from sync_jobs where kind='enviar_preco'));
update channel_listings set status='pausado' where channel_id='mercadolivre'; delete from sync_jobs;
select apply_stock_movement((select id from variants where sku='CN-A'),(select id from stock_locations),'entrada',1);
insert into testes._r values ('item nao publicado nao enfileira', (select count(*) = 0 from sync_jobs));
do $$ declare ok boolean := false; begin begin perform import_channel_order('loja','X','{"items":[{"sku":"A","qty":1,"unit_price_cents":1}]}'::jsonb); exception when others then ok := true; end;
  insert into testes._r values ('canal invalido recusado', ok); end $$;

select enqueue_sync_job('mercadolivre','enviar_estoque','{}','k1'); select enqueue_sync_job('mercadolivre','enviar_estoque','{}','k1');
insert into testes._r values ('fila nao duplica job igual', (select count(*) = 1 from sync_jobs where dedupe_key='k1'));

do $$ declare ok boolean := false; begin set role anon;
  begin perform import_channel_order('shopee','Z','{}'::jsonb); exception when insufficient_privilege then ok := true; end; reset role;
  insert into testes._r values ('anonimo nao importa pedido', ok); end $$;
do $$ declare ok boolean := false; begin set role authenticated;
  begin perform import_channel_order('shopee','Z','{}'::jsonb); exception when insufficient_privilege then ok := true; end; reset role;
  insert into testes._r values ('logado nao importa pedido', ok); end $$;

\o
select nome, case when passou then 'ok' else 'FALHOU' end from testes._r where not passou;
select count(*) filter (where passou) || ' de ' || count(*) || ' testes de canais passaram' from testes._r;
do $$ begin if exists (select 1 from testes._r where not passou) then raise exception 'testes de canais falharam'; end if; end $$;
