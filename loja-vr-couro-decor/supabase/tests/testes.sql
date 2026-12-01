\set ON_ERROR_STOP on
\set QUIET on
create schema testes; grant usage on schema testes to public;
create table testes._r(nome text, passou boolean); grant all on testes._r to public;
\o /dev/null
create function testes.espera(nome text, cond boolean) returns void language plpgsql as
$$ begin insert into testes._r values (nome, coalesce(cond,false)); end $$;
grant execute on function testes.espera(text, boolean) to public;

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000d1','dono@teste'),('00000000-0000-0000-0000-0000000000e1','equipe@teste'),('00000000-0000-0000-0000-0000000000c1','cliente@teste');
insert into staff values ('00000000-0000-0000-0000-0000000000d1','dono'),('00000000-0000-0000-0000-0000000000e1','equipe');
insert into categories (slug,name) values ('cintos','Cintos');
insert into products (slug,title,status,category_id) select 'cinto-a','Cinto A','ativo',id from categories;
insert into products (slug,title,status) values ('rascunho-x','Rascunho X','rascunho');
insert into variants (product_id,sku) select id,'CINTO-A-M' from products where slug='cinto-a';
insert into variants (product_id,sku) select id,'RASC-X' from products where slug='rascunho-x';

-- 1. estoque: entrada, venda, saldo
select testes.espera('entrada soma', (select ok and on_hand=5 from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'entrada',5,'loja',null,null,null,'k-ent-1')));
select testes.espera('venda baixa', (select ok and on_hand=4 from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'venda',1,'mercadolivre',null,null,null,'ml-1')));
-- 2. idempotencia
select testes.espera('mesma chave nao baixa duas vezes', (select ok and code='duplicado' and on_hand=4 from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'venda',1,'mercadolivre',null,null,null,'ml-1')));
-- 3. sem estoque
select testes.espera('venda acima do saldo falha', (select not ok and code='sem_estoque' from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'venda',9,'shopee',null,null,null,'sh-big')));
-- 4. reserva
select testes.espera('reserva', (select ok and reserved=2 and on_hand=4 from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'reserva',2,'loja',null,null,null,'r1')));
select testes.espera('reserva nao deixa vender o reservado', (select not ok from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'venda',3,'shopee',null,null,null,'sh-3')));
select testes.espera('venda consumindo reserva', (select ok and reserved=0 and on_hand=2 from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'venda',2,'loja',null,null,null,'pay1',true)));
select testes.espera('reserva de 1', (select ok and reserved=1 from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'reserva',1,'loja',null,null,null,'r2')) );
select testes.espera('liberacao devolve', (select ok and reserved=0 from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'liberacao_reserva',1,'loja',null,null,null,'r2-free')));
-- 5. folga de seguranca
select testes.espera('folga de seguranca bloqueia', (select not ok from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'venda',2,'mercadolivre',null,null,null,'ml-safe',false,1)));
-- 6. ajuste exige motivo
do $$ begin
  begin perform * from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'ajuste',-1,null,null,null,null,'aj-sem-motivo');
        insert into testes._r values ('ajuste sem motivo deve falhar', false);
  exception when check_violation then insert into testes._r values ('ajuste sem motivo deve falhar', true); end;
end $$;
select testes.espera('ajuste com motivo', (select ok and on_hand=1 from apply_stock_movement((select id from variants where sku='CINTO-A-M'),(select id from stock_locations),'ajuste',-1,null,null,'quebra',null,'aj1')));
-- 7. historico imutavel
do $$ begin
  begin update inventory_movements set reason='x'; insert into testes._r values ('historico imutavel', false);
  exception when others then insert into testes._r values ('historico imutavel', true); end;
end $$;
-- 8. cache bate com livro-razao
select testes.espera('sem divergencia', (select count(*)=0 from inventory_drift));
-- 9. disponivel por canal
select testes.espera('available_stock', (select available_stock((select id from variants where sku='CINTO-A-M'))=1));
-- 10. pedido duplicado
insert into orders (channel_id, channel_order_id) values ('mercadolivre','123');
do $$ begin
  begin insert into orders (channel_id, channel_order_id) values ('mercadolivre','123'); insert into testes._r values ('pedido duplicado barrado', false);
  exception when unique_violation then insert into testes._r values ('pedido duplicado barrado', true); end;
end $$;
-- 11. fila com recuo
insert into sync_jobs (kind, dedupe_key, max_attempts) values ('enviar_estoque','v1',2);
select testes.espera('claim pega job', (select count(*)=1 from claim_sync_job()));
do $$ begin begin insert into sync_jobs (kind, dedupe_key) values ('enviar_estoque','v1'); insert into testes._r values ('fila barra job repetido', false);
  exception when unique_violation then insert into testes._r values ('fila barra job repetido', true); end; end $$;
select fail_sync_job((select id from sync_jobs limit 1),'erro 1');
select testes.espera('job volta com atraso', (select status='pendente' and run_at > now() from sync_jobs limit 1));
update sync_jobs set run_at=now();
select count(*) from claim_sync_job() \gset
select fail_sync_job((select id from sync_jobs limit 1),'erro 2');
select testes.espera('job falha no limite', (select status='falhou' from sync_jobs limit 1));

-- 12. RLS: visitante
set role anon;
select testes.espera('anon ve produto ativo', (select count(*)=1 from products));
select testes.espera('anon so ve variante de ativo', (select count(*)=1 from variants));
select testes.espera('anon ve categoria', (select count(*)=1 from categories));
do $$ begin begin perform count(*) from orders; insert into testes._r values ('anon nao le pedidos', false);
  exception when insufficient_privilege then insert into testes._r values ('anon nao le pedidos', true); end; end $$;
do $$ begin begin perform count(*) from channel_credentials; insert into testes._r values ('anon nao le credenciais', false);
  exception when insufficient_privilege then insert into testes._r values ('anon nao le credenciais', true); end; end $$;
do $$ begin begin perform * from apply_stock_movement(gen_random_uuid(), gen_random_uuid(),'entrada',1);  insert into testes._r values ('anon nao mexe em estoque', false);
  exception when insufficient_privilege then insert into testes._r values ('anon nao mexe em estoque', true); end; end $$;
reset role;

-- 13. RLS: cliente logado nao e equipe
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select testes.espera('cliente logado so ve ativo', (select count(*)=1 from products));
select testes.espera('cliente logado nao ve pedidos', (select count(*)=0 from orders));
select testes.espera('cliente logado nao e equipe', (select not is_staff()));
do $$ begin begin insert into products (slug,title) values ('hack','Hack produto'); insert into testes._r values ('cliente nao cria produto', false);
  exception when others then insert into testes._r values ('cliente nao cria produto', true); end; end $$;
reset role;

-- 14. RLS: equipe
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select testes.espera('equipe ve rascunho', (select count(*)=2 from products));
select testes.espera('equipe le pedidos', (select count(*)=1 from orders));
insert into products (slug,title) values ('novo','Produto novo');
select testes.espera('equipe cria produto', (select count(*)=1 from products where slug='novo'));
select testes.espera('equipe nao le auditoria (so dono)', (select count(*)=0 from audit_log));
update price_rules set commission_pct=50;
reset role;
select testes.espera('equipe nao altera regra de preco', (select commission_pct=0 from price_rules where channel_id='shopee'));
do $$ begin set role authenticated; begin perform * from apply_stock_movement(gen_random_uuid(), gen_random_uuid(),'entrada',1); insert into testes._r values ('equipe nao chama funcao de estoque direto', false);
  exception when insufficient_privilege then insert into testes._r values ('equipe nao chama funcao de estoque direto', true); end; reset role; end $$;

-- 15. dono
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
update price_rules set commission_pct=14 where channel_id='shopee';
select testes.espera('dono altera regra de preco', (select commission_pct=14 from price_rules where channel_id='shopee'));
reset role;

\o
\pset tuples_only on
select case when passou then 'OK    ' else 'FALHOU' end || ' ' || nome as resultado from testes._r order by passou, nome;
select count(*) filter (where not passou) as falhas, count(*) as total from testes._r \gset
\if :falhas
\echo :falhas falhas de :total
do $$ begin raise exception 'Testes falharam'; end $$;
\else
\echo Todos os :total testes passaram
\endif
