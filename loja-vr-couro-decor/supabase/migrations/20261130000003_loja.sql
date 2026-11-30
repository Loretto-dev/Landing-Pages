-- Fase 3: loja propria. Pedidos com reserva de estoque, pagamentos e vitrine publica.

-- ============ pedidos: numero e chave de acompanhamento ============
create sequence public.loja_numero_pedido start 1001;
alter table public.orders add column public_token text not null default replace(gen_random_uuid()::text, '-', '');
alter table public.orders add column order_number text;
alter table public.orders add column payment_method text check (payment_method in ('pix','cartao','boleto'));
alter table public.orders add column shipping_service text;
create unique index orders_public_token_idx on public.orders (public_token);

-- ============ pagamentos ============
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null check (provider in ('mercadopago','simulacao')),
  provider_payment_id text,
  method text,
  status text not null default 'pendente' check (status in ('pendente','aprovado','recusado','estornado','cancelado')),
  amount_cents int not null check (amount_cents >= 0),
  raw jsonb,                                  -- resposta do provedor, sem dados de cartao
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index payments_provider_idx on public.payments (provider, provider_payment_id) where provider_payment_id is not null;
create index payments_order_idx on public.payments (order_id);
alter table public.payments enable row level security;
create policy equipe_le_pagamentos on public.payments for select to authenticated using (public.is_staff());
revoke all on public.payments from public, anon, authenticated;
grant select on public.payments to authenticated;

-- ============ vitrine publica: so o que pode aparecer na loja ============
-- Visao com os direitos do dono: expoe preco e "tem ou nao tem", nunca saldo exato nem custo.
create view public.loja_variantes as
select v.id as variant_id, v.product_id, v.sku, v.attributes, v.position,
       l.price_cents,
       case when l.promo_price_cents is not null
             and (l.promo_starts_at is null or l.promo_starts_at <= now())
             and (l.promo_ends_at is null or l.promo_ends_at >= now())
            then l.promo_price_cents end as promo_price_cents,
       case when p.fulfillment = 'sob_encomenda' then 99
            else least(99, greatest(coalesce(s.disp, 0) - l.safety_stock, 0)) end::int as disponivel
from public.variants v
join public.products p on p.id = v.product_id and p.status = 'ativo'
join public.channel_listings l on l.variant_id = v.id and l.channel_id = 'loja' and l.price_cents is not null
left join (select variant_id, sum(on_hand - reserved)::int as disp from public.inventory_items group by 1) s on s.variant_id = v.id
where v.active;
revoke all on public.loja_variantes from public, anon, authenticated;
grant select on public.loja_variantes to anon, authenticated, service_role;

-- ============ criar pedido (reserva o estoque na mesma transacao) ============
create function public.create_store_order(p jsonb) returns table (o_id uuid, o_token text, o_number text, o_total int)
language plpgsql security invoker set search_path = public as $$
declare
  v_loc uuid; v_cust uuid; v_order uuid; v_num text; v_tok text;
  it jsonb; v_var record; v_qty int; v_price int; v_sub int := 0;
  v_ship int := coalesce(nullif(p ->> 'shipping_cents','')::int, 0);
  v_disc int := coalesce(nullif(p ->> 'discount_cents','')::int, 0);
  r record; v_n int := 0;
begin
  if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') = 0 then
    raise exception 'carrinho_vazio' using errcode = '22023';
  end if;
  if jsonb_array_length(p -> 'items') > 50 then raise exception 'carrinho_grande' using errcode = '22023'; end if;
  if v_ship < 0 or v_disc < 0 then raise exception 'valor_invalido' using errcode = '22023'; end if;
  if coalesce(p #>> '{customer,email}', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'email_invalido' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p #>> '{customer,name}', ''))) < 3 then raise exception 'nome_invalido' using errcode = '22023'; end if;
  select id into v_loc from public.stock_locations where is_default;

  insert into public.customers (name, email, phone, document, marketing_consent, consent_at)
  values (btrim(p #>> '{customer,name}'), lower(btrim(p #>> '{customer,email}')), nullif(btrim(p #>> '{customer,phone}'), ''),
          nullif(btrim(p #>> '{customer,document}'), ''), coalesce((p #>> '{customer,marketing_consent}')::boolean, false),
          case when coalesce((p #>> '{customer,marketing_consent}')::boolean, false) then now() end)
  returning id into v_cust;

  v_num := 'VR-' || nextval('public.loja_numero_pedido');
  insert into public.orders (channel_id, channel_order_id, order_number, customer_id, status, payment_status, payment_method,
                             shipping_address, shipping_service, notes, subtotal_cents, shipping_cents, discount_cents, total_cents)
  values ('loja', v_num, v_num, v_cust, 'aguardando_pagamento', 'pendente', nullif(p ->> 'payment_method',''),
          p -> 'address', nullif(p ->> 'shipping_service',''), nullif(left(p ->> 'notes', 500),''), 0, v_ship, 0, v_ship)
  returning id, public_token into v_order, v_tok;

  -- ordena por variante: evita travas cruzadas entre dois pedidos simultaneos
  for it in select e from jsonb_array_elements(p -> 'items') e order by e ->> 'variant_id' loop
    v_qty := (it ->> 'qty')::int;
    if v_qty is null or v_qty < 1 or v_qty > 20 then raise exception 'quantidade_invalida' using errcode = '22023'; end if;
    select lv.variant_id, lv.sku, lv.price_cents, lv.promo_price_cents, lv.attributes, pr.title, pr.fulfillment, va.cost_cents
      into v_var
      from public.loja_variantes lv join public.products pr on pr.id = lv.product_id join public.variants va on va.id = lv.variant_id
     where lv.variant_id = (it ->> 'variant_id')::uuid;
    if not found then raise exception 'indisponivel:%', coalesce(it ->> 'variant_id', '?') using errcode = 'P0002'; end if;
    v_price := coalesce(v_var.promo_price_cents, v_var.price_cents);
    if v_var.fulfillment <> 'sob_encomenda' then
      select * into r from public.apply_stock_movement(v_var.variant_id, v_loc, 'reserva', v_qty, 'loja', v_order,
        'Reserva do pedido ' || v_num, null, 'reserva:' || v_order || ':' || v_var.variant_id);
      if not r.ok then raise exception 'sem_estoque:%', v_var.sku using errcode = 'P0001'; end if;
    end if;
    insert into public.order_items (order_id, variant_id, sku, title, quantity, unit_price_cents, cost_cents)
    values (v_order, v_var.variant_id, v_var.sku, v_var.title ||
            case when v_var.attributes <> '{}'::jsonb then ' (' || (select string_agg(value, ' / ') from jsonb_each_text(v_var.attributes)) || ')' else '' end,
            v_qty, v_price, v_var.cost_cents);
    v_sub := v_sub + v_price * v_qty; v_n := v_n + 1;
  end loop;

  if v_disc > v_sub then raise exception 'valor_invalido' using errcode = '22023'; end if;
  update public.orders set subtotal_cents = v_sub, discount_cents = v_disc, total_cents = v_sub + v_ship - v_disc where id = v_order;
  return query select v_order, v_tok, v_num, v_sub + v_ship - v_disc;
end $$;

-- ============ confirmar pagamento (idempotente) ============
create function public.confirm_order_payment(p_order uuid, p_provider text, p_provider_id text, p_method text, p_amount int, p_raw jsonb default null)
returns text language plpgsql security invoker set search_path = public as $$
declare
  o public.orders%rowtype; v_loc uuid; it record; r record; v_falta boolean := false;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then return 'pedido_nao_existe'; end if;
  if o.payment_status = 'pago' then return 'ja_pago'; end if;
  if p_amount < o.total_cents then
    update public.orders set needs_manual_review = true, notes = coalesce(notes || E'\n', '') || 'Pagamento com valor menor que o total.' where id = p_order;
    insert into public.payments (order_id, provider, provider_payment_id, method, status, amount_cents, raw)
      values (p_order, p_provider, p_provider_id, p_method, 'aprovado', p_amount, p_raw) on conflict (provider, provider_payment_id) where provider_payment_id is not null do nothing;
    return 'valor_diferente';
  end if;
  select id into v_loc from public.stock_locations where is_default;
  for it in select oi.* , pr.fulfillment from public.order_items oi
            join public.variants va on va.id = oi.variant_id join public.products pr on pr.id = va.product_id
            where oi.order_id = p_order and pr.fulfillment <> 'sob_encomenda' order by oi.variant_id loop
    -- pedido ainda com reserva: consome. Pedido cancelado por prazo: tenta vender direto.
    select * into r from public.apply_stock_movement(it.variant_id, v_loc, 'venda', it.quantity, 'loja', p_order,
      'Venda do pedido ' || o.order_number, null, 'venda:' || p_order || ':' || it.variant_id, o.status <> 'cancelado');
    if not r.ok then v_falta := true; end if;
  end loop;
  insert into public.payments (order_id, provider, provider_payment_id, method, status, amount_cents, raw)
    values (p_order, p_provider, p_provider_id, p_method, 'aprovado', p_amount, p_raw)
    on conflict (provider, provider_payment_id) where provider_payment_id is not null do update set status = 'aprovado', updated_at = now();
  update public.orders set payment_status = 'pago', payment_method = coalesce(p_method, payment_method),
         status = case when v_falta then 'sem_estoque' else 'a_separar' end, needs_manual_review = needs_manual_review or v_falta, updated_at = now()
   where id = p_order;
  return case when v_falta then 'pago_sem_estoque' else 'confirmado' end;
end $$;

-- ============ cancelar pedido nao pago (solta a reserva) ============
create function public.cancel_unpaid_order(p_order uuid, p_reason text default null) returns text
language plpgsql security invoker set search_path = public as $$
declare o public.orders%rowtype; v_loc uuid; it record;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then return 'pedido_nao_existe'; end if;
  if o.payment_status <> 'pendente' or o.status <> 'aguardando_pagamento' then return 'nao_cancelavel'; end if;
  select id into v_loc from public.stock_locations where is_default;
  for it in select oi.* from public.order_items oi join public.variants va on va.id = oi.variant_id join public.products pr on pr.id = va.product_id
            where oi.order_id = p_order and pr.fulfillment <> 'sob_encomenda' order by oi.variant_id loop
    perform public.apply_stock_movement(it.variant_id, v_loc, 'liberacao_reserva', it.quantity, 'loja', p_order,
      coalesce(p_reason, 'Pedido nao pago'), null, 'libera:' || p_order || ':' || it.variant_id);
  end loop;
  update public.orders set status = 'cancelado', notes = coalesce(notes || E'\n', '') || coalesce(p_reason, 'Cancelado por falta de pagamento.'), updated_at = now() where id = p_order;
  update public.payments set status = 'cancelado', updated_at = now() where order_id = p_order and status = 'pendente';
  return 'cancelado';
end $$;

create function public.expire_unpaid_orders(p_hours int default 48) returns int
language plpgsql security invoker set search_path = public as $$
declare x record; n int := 0;
begin
  for x in select id from public.orders where channel_id = 'loja' and status = 'aguardando_pagamento' and payment_status = 'pendente'
           and placed_at < now() - make_interval(hours => p_hours) loop
    if public.cancel_unpaid_order(x.id, 'Prazo para pagar acabou.') = 'cancelado' then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- pedidos da loja: o cliente nunca mexe direto; so o servidor (chave de servico)
revoke execute on function public.create_store_order(jsonb), public.confirm_order_payment(uuid, text, text, text, int, jsonb),
  public.cancel_unpaid_order(uuid, text), public.expire_unpaid_orders(int) from public, anon, authenticated;
grant execute on function public.create_store_order(jsonb), public.confirm_order_payment(uuid, text, text, text, int, jsonb),
  public.cancel_unpaid_order(uuid, text), public.expire_unpaid_orders(int) to service_role;

-- ============ auditoria dos pedidos e pagamentos ============
create trigger orders_audit after update on public.orders for each row execute function public.audit_row();
create trigger payments_audit after insert or update on public.payments for each row execute function public.audit_row();
