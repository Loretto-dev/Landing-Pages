\set ON_ERROR_STOP on
\set QUIET on
create schema testes; grant usage on schema testes to public;
create table testes._r(nome text, passou boolean); grant all on testes._r to public;
create function testes.espera(nome text, cond boolean) returns void language plpgsql as
$$ begin insert into testes._r values (nome, coalesce(cond,false)); end $$;
grant execute on function testes.espera(text, boolean) to public;
\o /dev/null

-- produto com 2 variacoes: A (estoque 3, R$100), B (estoque 0), C sob encomenda; D sem preco na loja
insert into products (title, status, fulfillment) values ('Bolsa Teste Loja','ativo','estoque'), ('Quadro Encomenda','ativo','sob_encomenda'), ('Rascunho','rascunho','estoque');
insert into variants (product_id, sku, cost_cents) select id, case title when 'Bolsa Teste Loja' then 'LJ-A' when 'Quadro Encomenda' then 'LJ-C' else 'LJ-R' end, 4000 from products where title in ('Bolsa Teste Loja','Quadro Encomenda','Rascunho');
insert into variants (product_id, sku) select id, 'LJ-B' from products where title = 'Bolsa Teste Loja';
insert into variants (product_id, sku) select id, 'LJ-D' from products where title = 'Bolsa Teste Loja';
insert into channel_listings (variant_id, channel_id, price_cents) select id, 'loja', 10000 from variants where sku in ('LJ-A','LJ-B','LJ-C','LJ-R');
insert into channel_listings (variant_id, channel_id, price_cents, promo_price_cents, promo_ends_at) select id, 'loja', 20000, 15000, now() - interval '1 day' from variants where sku = 'LJ-D';
select apply_stock_movement((select id from variants where sku='LJ-A'),(select id from stock_locations),'entrada',3);

-- vitrine
set role anon;
select testes.espera('vitrine mostra so ativo com preco', (select array_agg(sku order by sku) = array['LJ-A','LJ-B','LJ-C'] from loja_variantes where sku like 'LJ-%' and sku <> 'LJ-D'));
select testes.espera('vitrine A disponivel 3', (select disponivel = 3 from loja_variantes where sku='LJ-A'));
select testes.espera('vitrine B esgotado', (select disponivel = 0 from loja_variantes where sku='LJ-B'));
select testes.espera('vitrine sob encomenda sempre disponivel', (select disponivel > 0 from loja_variantes where sku='LJ-C'));
select testes.espera('promocao vencida nao vale', (select promo_price_cents is null from loja_variantes where sku='LJ-D'));
select testes.espera('rascunho nao aparece', not exists (select 1 from loja_variantes where sku='LJ-R'));
reset role;
do $$ declare ok boolean; begin
  set role anon;
  begin perform count(*) from orders; ok := (select count(*) = 0 from orders); exception when insufficient_privilege then ok := true; end;
  reset role; insert into testes._r values ('anonimo nao ve pedidos', ok);
  set role anon;
  begin perform 1 from payments; ok := (select count(*) = 0 from payments); exception when insufficient_privilege then ok := true; end;
  reset role; insert into testes._r values ('anonimo nao ve pagamentos', ok);
  set role anon;
  begin perform count(*) from inventory_items; ok := (select count(*) = 0 from inventory_items); exception when insufficient_privilege then ok := true; end;
  reset role; insert into testes._r values ('anonimo nao ve saldo exato', ok);
end $$;

-- criar pedido
create temp table _o as select * from create_store_order(jsonb_build_object(
  'customer', jsonb_build_object('name','Maria Silva','email','Maria@Ex.com','phone','11999999999'),
  'address', jsonb_build_object('cep','01001000','rua','Rua A'),
  'payment_method','pix','shipping_cents',1500,'discount_cents',500,
  'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from variants where sku='LJ-A'),'qty',2), jsonb_build_object('variant_id',(select id from variants where sku='LJ-C'),'qty',1))));
select testes.espera('total = itens + frete - desconto', (select o_total = 30000 + 1500 - 500 from _o));
select testes.espera('preco vem do banco', (select subtotal_cents = 30000 from orders where id = (select o_id from _o)));
select testes.espera('pedido aguarda pagamento', (select status = 'aguardando_pagamento' and payment_status = 'pendente' and order_number like 'VR-%' and length(public_token) = 32 from orders where id = (select o_id from _o)));
select testes.espera('email em minusculas', (select email = 'maria@ex.com' from customers where id = (select customer_id from orders where id=(select o_id from _o))));
select testes.espera('reservou 2 de A', (select reserved = 2 and on_hand = 3 from inventory_items where variant_id=(select id from variants where sku='LJ-A')));
select testes.espera('sob encomenda nao reserva', not exists (select 1 from inventory_items where variant_id=(select id from variants where sku='LJ-C') and reserved > 0));
select testes.espera('vitrine desconta reserva', (select disponivel = 1 from loja_variantes where sku='LJ-A'));

-- sem estoque: nada fica reservado (rollback total)
do $$ declare ok boolean := false; begin
  begin perform * from create_store_order(jsonb_build_object('customer', jsonb_build_object('name','Joao Souza','email','j@ex.com'),
    'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from variants where sku='LJ-A'),'qty',1), jsonb_build_object('variant_id',(select id from variants where sku='LJ-B'),'qty',1))));
  exception when sqlstate 'P0001' then ok := true; end;
  insert into testes._r values ('sem estoque barra o pedido', ok); end $$;
select testes.espera('rollback nao deixa reserva presa', (select reserved = 2 from inventory_items where variant_id=(select id from variants where sku='LJ-A')));
select testes.espera('rollback nao deixa pedido', (select count(*) = 1 from orders where channel_id='loja'));
-- venda de mais do que existe
do $$ declare ok boolean := false; begin
  begin perform * from create_store_order(jsonb_build_object('customer', jsonb_build_object('name','Joao Souza','email','j@ex.com'),
    'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from variants where sku='LJ-A'),'qty',2))));
  exception when sqlstate 'P0001' then ok := true; end;
  insert into testes._r values ('nao vende reservado', ok); end $$;
-- item que nao esta a venda
do $$ declare ok boolean := false; begin
  begin perform * from create_store_order(jsonb_build_object('customer', jsonb_build_object('name','Joao Souza','email','j@ex.com'),
    'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from variants where sku='LJ-R'),'qty',1))));
  exception when sqlstate 'P0002' then ok := true; end;
  insert into testes._r values ('rascunho nao compra', ok); end $$;
do $$ declare ok boolean := false; begin
  begin perform * from create_store_order('{"customer":{"name":"Jo","email":"x"},"items":[]}'::jsonb);
  exception when sqlstate '22023' then ok := true; end;
  insert into testes._r values ('carrinho vazio barrado', ok); end $$;
do $$ declare ok boolean := false; begin
  begin perform * from create_store_order(jsonb_build_object('customer', jsonb_build_object('name','Joao Souza','email','sem-arroba'),
    'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from variants where sku='LJ-A'),'qty',1))));
  exception when sqlstate '22023' then ok := true; end;
  insert into testes._r values ('email invalido barrado', ok); end $$;

-- pagamento
select testes.espera('valor menor nao confirma', (select confirm_order_payment((select o_id from _o),'simulacao','p-menor','pix',100) = 'valor_diferente'));
select testes.espera('pedido marcado para revisao', (select needs_manual_review and payment_status = 'pendente' from orders where id=(select o_id from _o)));
select testes.espera('pagamento confirma', (select confirm_order_payment((select o_id from _o),'simulacao','p1','pix',31000) = 'confirmado'));
select testes.espera('pedido pago vai a separar', (select status='a_separar' and payment_status='pago' from orders where id=(select o_id from _o)));
select testes.espera('baixa estoque e solta reserva', (select on_hand = 1 and reserved = 0 from inventory_items where variant_id=(select id from variants where sku='LJ-A')));
select testes.espera('confirmar de novo e inofensivo', (select confirm_order_payment((select o_id from _o),'simulacao','p1','pix',31000) = 'ja_pago'));
select testes.espera('estoque nao baixa em dobro', (select on_hand = 1 from inventory_items where variant_id=(select id from variants where sku='LJ-A')));
select testes.espera('livro-razao bate com saldo', (select count(*) = 0 from inventory_drift));
select testes.espera('nao cancela pedido pago', (select cancel_unpaid_order((select o_id from _o)) = 'nao_cancelavel'));

-- cancelar e expirar
create temp table _o2 as select * from create_store_order(jsonb_build_object('customer', jsonb_build_object('name','Ana Lima','email','a@ex.com'),
  'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from variants where sku='LJ-A'),'qty',1))));
select testes.espera('reservou o ultimo', (select reserved = 1 from inventory_items where variant_id=(select id from variants where sku='LJ-A')));
select testes.espera('cancelar solta a reserva', (select cancel_unpaid_order((select o_id from _o2),'cliente desistiu') = 'cancelado'));
select testes.espera('reserva liberada', (select reserved = 0 and on_hand = 1 from inventory_items where variant_id=(select id from variants where sku='LJ-A')));
select testes.espera('cancelar duas vezes e seguro', (select cancel_unpaid_order((select o_id from _o2)) = 'nao_cancelavel'));
create temp table _o3 as select * from create_store_order(jsonb_build_object('customer', jsonb_build_object('name','Ana Lima','email','a@ex.com'),
  'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from variants where sku='LJ-A'),'qty',1))));
update orders set placed_at = now() - interval '3 days' where id = (select o_id from _o3);
select testes.espera('expira pedido velho', (select expire_unpaid_orders(48) = 1));
select testes.espera('pedido expirado cancelado', (select status = 'cancelado' from orders where id=(select o_id from _o3)));
-- pagamento chegando depois do cancelamento
select testes.espera('pagamento tardio com estoque', (select confirm_order_payment((select o_id from _o3),'simulacao','p-tarde','pix',10000) = 'confirmado'));
select testes.espera('pagamento tardio baixou estoque', (select on_hand = 0 from inventory_items where variant_id=(select id from variants where sku='LJ-A')));
-- pagamento tardio sem estoque
create temp table _o4 as select * from create_store_order(jsonb_build_object('customer', jsonb_build_object('name','Rui Costa','email','r@ex.com'),
  'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from variants where sku='LJ-C'),'qty',1))));
select testes.espera('sob encomenda confirma sem estoque', (select confirm_order_payment((select o_id from _o4),'simulacao','p4','pix',10000) = 'confirmado'));

-- permissoes
do $$ declare ok boolean := false; begin set role authenticated;
  begin perform * from create_store_order('{}'::jsonb); exception when insufficient_privilege then ok := true; end; reset role;
  insert into testes._r values ('logado nao cria pedido direto', ok); end $$;
do $$ declare ok boolean := false; begin set role anon;
  begin perform confirm_order_payment(gen_random_uuid(),'simulacao','x','pix',1); exception when insufficient_privilege then ok := true; end; reset role;
  insert into testes._r values ('anonimo nao confirma pagamento', ok); end $$;

\o
select nome, case when passou then 'ok' else 'FALHOU' end from testes._r where not passou;
select count(*) filter (where passou) || ' de ' || count(*) || ' testes da loja passaram' from testes._r;
do $$ begin if exists (select 1 from testes._r where not passou) then raise exception 'testes da loja falharam'; end if; end $$;
