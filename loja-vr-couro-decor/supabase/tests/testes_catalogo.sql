\set ON_ERROR_STOP on
\set QUIET on
create schema testes; grant usage on schema testes to public;
create table testes._r(nome text, passou boolean); grant all on testes._r to public;
create function testes.espera(nome text, cond boolean) returns void language plpgsql as
$$ begin insert into testes._r values (nome, coalesce(cond,false)); end $$;
grant execute on function testes.espera(text, boolean) to public;
\o /dev/null
-- usuarios e equipe ja criados em testes.sql (e1 = equipe, c1 = cliente)

-- slug
select testes.espera('slugify acentos', public.slugify('Cinto de Couro Rústico, 4cm!') = 'cinto-de-couro-rustico-4cm');
select testes.espera('slugify vazio', public.slugify('???') = 'item');

set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
insert into categories (name) values ('Decoração Rústica'), ('Decoração Rústica');
select testes.espera('slug de categoria unico', (select array_agg(slug order by slug) = array['decoracao-rustica','decoracao-rustica-2'] from categories where name like 'Decora%'));

-- salvar produto novo com 2 variacoes
create temp table _p as select public.save_product('{
  "title":"Cinto Rústico","status":"ativo","fulfillment":"estoque","weight_g":300,
  "variants":[{"sku":" cinto-m ","attributes":{"tamanho":"M"},"cost_cents":4500},{"sku":"CINTO-G","attributes":{"tamanho":"G"},"cost_cents":4700}]}'::jsonb) as id;
select testes.espera('produto criado com slug', (select slug = 'cinto-rustico' from products where id = (select id from _p)));
select testes.espera('sku normalizado em maiusculas', (select count(*) = 2 and bool_and(sku = upper(sku)) from variants where product_id = (select id from _p)));

-- sem variacao nao salva
do $$ begin begin perform public.save_product('{"title":"Sem variacao","variants":[]}'::jsonb); insert into testes._r values ('exige variacao', false);
 exception when sqlstate '22023' then insert into testes._r values ('exige variacao', true); end; end $$;
-- sku duplicado barrado
do $$ begin begin perform public.save_product('{"title":"Outro","variants":[{"sku":"CINTO-M"}]}'::jsonb); insert into testes._r values ('sku duplicado barrado', false);
 exception when unique_violation then insert into testes._r values ('sku duplicado barrado', true); end; end $$;
-- titulo curto barrado
do $$ begin begin perform public.save_product('{"title":"A","variants":[{"sku":"AA1"}]}'::jsonb); insert into testes._r values ('titulo curto barrado', false);
 exception when check_violation then insert into testes._r values ('titulo curto barrado', true); end; end $$;
reset role;

-- estoque via servidor, depois editar produto removendo uma variacao
select apply_stock_movement((select id from variants where sku='CINTO-M'),(select id from stock_locations),'entrada',10,null,null,null,null,'e1');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select public.save_product(jsonb_build_object('id',(select id from _p),'title','Cinto Rústico Novo','status','ativo',
  'variants', jsonb_build_array(jsonb_build_object('id',(select id from variants where sku='CINTO-M'),'sku','CINTO-M')))) ;
select testes.espera('slug nao muda ao editar titulo', (select slug = 'cinto-rustico' and title = 'Cinto Rústico Novo' from products where id = (select id from _p)));
select testes.espera('variacao sem historico foi apagada', (select count(*) = 0 from variants where sku='CINTO-G'));
-- agora tira a variacao que tem estoque: so desativa
select public.save_product(jsonb_build_object('id',(select id from _p),'title','Cinto Rústico Novo',
  'variants', jsonb_build_array(jsonb_build_object('sku','CINTO-NOVO'))));
select testes.espera('variacao com estoque so desativa', (select active = false from variants where sku='CINTO-M'));
select testes.espera('variacao nova entrou', (select count(*) = 1 from variants where sku='CINTO-NOVO' and active));
-- editar variacao de outro produto e barrado
do $$ declare outro uuid; begin
  outro := public.save_product('{"title":"Carteira","variants":[{"sku":"CART-1"}]}'::jsonb);
  begin perform public.save_product(jsonb_build_object('id',outro,'title','Carteira','variants',jsonb_build_array(jsonb_build_object('id',(select id from variants where sku='CINTO-M'),'sku','CART-1'))));
        insert into testes._r values ('nao mexe em variacao de outro produto', false);
  exception when sqlstate 'P0002' then insert into testes._r values ('nao mexe em variacao de outro produto', true); end; end $$;

-- duplicar
create temp table _d as select public.duplicate_product((select id from _p)) as id;
select testes.espera('duplicado e rascunho', (select status = 'rascunho' and title like 'Cópia de %' from products where id = (select id from _d)));
select testes.espera('duplicado tem variacoes com sku novo', (select count(*) = 2 from variants where product_id = (select id from _d)));
select testes.espera('duplicado sem estoque', (select count(*) = 0 from inventory_items i join variants v on v.id = i.variant_id where v.product_id = (select id from _d)));

-- auditoria
reset role;
select testes.espera('auditoria grava o ator', (select count(*) > 0 from audit_log where entity='products' and actor = '00000000-0000-0000-0000-0000000000e1'));
select testes.espera('auditoria guarda antes e depois', (select before ->> 'title' = 'Cinto Rústico' and after ->> 'title' = 'Cinto Rústico Novo' from audit_log where entity='products' and action='update' order by id limit 1));

-- cliente logado nao salva produto nem le auditoria
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ begin begin perform public.save_product('{"title":"Invasor","variants":[{"sku":"X1"}]}'::jsonb); insert into testes._r values ('cliente nao salva produto', false);
 exception when insufficient_privilege then insert into testes._r values ('cliente nao salva produto', true); end; end $$;
select testes.espera('cliente nao le auditoria', (select count(*) = 0 from audit_log));
reset role;
set role anon;
do $$ begin begin perform public.save_product('{"title":"Invasor","variants":[{"sku":"X1"}]}'::jsonb); insert into testes._r values ('anon nao executa save_product', false);
 exception when insufficient_privilege then insert into testes._r values ('anon nao executa save_product', true); end; end $$;
reset role;

-- caminho de foto
do $$ declare pid uuid := (select id from products limit 1); begin
  begin insert into product_images (product_id, path_clean) values (pid, 'a/../b.jpg'); insert into testes._r values ('foto com .. barrada', false);
  exception when check_violation then insert into testes._r values ('foto com .. barrada', true); end;
  begin insert into product_images (product_id, path_clean) values (pid, 'Maiuscula/Ruim.JPG'); insert into testes._r values ('foto com caminho invalido barrada', false);
  exception when check_violation then insert into testes._r values ('foto com caminho invalido barrada', true); end;
  begin insert into product_images (product_id, path_clean) values (pid, 'produtos/abc/1.webp'); insert into testes._r values ('foto com caminho bom entra', true);
  exception when others then insert into testes._r values ('foto com caminho bom entra', false); end;
end $$;

-- estoque baixo
select apply_stock_movement((select id from variants where sku='CINTO-NOVO'),(select id from stock_locations),'entrada',1,null,null,null,null,'e2');
select testes.espera('estoque baixo lista a variacao', (select count(*) = 1 from low_stock where sku='CINTO-NOVO' and available = 1));
select apply_stock_movement((select id from variants where sku='CINTO-NOVO'),(select id from stock_locations),'entrada',20,null,null,null,null,'e3');
select testes.espera('estoque normal sai da lista', (select count(*) = 0 from low_stock where sku='CINTO-NOVO'));

\o
\pset tuples_only on
select case when passou then 'OK    ' else 'FALHOU' end || ' ' || nome from testes._r order by passou, nome;
select count(*) filter (where not passou) as falhas, count(*) as total from testes._r \gset
\if :falhas
\echo :falhas falhas de :total
do $$ begin raise exception 'Testes falharam'; end $$;
\else
\echo Catalogo: todos os :total testes passaram
\endif
