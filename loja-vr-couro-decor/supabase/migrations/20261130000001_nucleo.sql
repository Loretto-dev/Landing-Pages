-- VR Couro e Decor: nucleo do banco (catalogo, estoque, canais, pedidos, filas, auditoria).
-- Valores em dinheiro ficam em centavos (inteiro). Percentuais em numeric.
-- Toda tabela tem RLS ligada. Escrita de estoque, pedidos, filas e credenciais so pelo servidor (service_role).

create extension if not exists pgcrypto;

-- ============ equipe ============
create table public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'equipe' check (role in ('dono','equipe')),
  created_at timestamptz not null default now()
);
alter table public.staff enable row level security;

-- Quem e da equipe. security invoker: so enxerga a propria linha (politica abaixo).
create function public.is_staff() returns boolean
language sql stable security invoker set search_path = public
as $$ select exists (select 1 from public.staff s where s.user_id = (select auth.uid())) $$;

create function public.is_owner() returns boolean
language sql stable security invoker set search_path = public
as $$ select exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role = 'dono') $$;

create policy staff_le_propria_linha on public.staff for select to authenticated
  using (user_id = (select auth.uid()));

-- ============ catalogo ============
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 3 and 200),
  description_html text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  brand text,
  material text,
  weight_g int check (weight_g is null or weight_g > 0),
  length_mm int, width_mm int, height_mm int,
  status text not null default 'rascunho' check (status in ('rascunho','ativo','arquivado')),
  -- estoque normal, peca unica (estoque 1) ou sob encomenda (nao baixa estoque)
  fulfillment text not null default 'estoque' check (fulfillment in ('estoque','peca_unica','sob_encomenda')),
  lead_time_days int check (lead_time_days is null or lead_time_days >= 0),
  low_stock_threshold int not null default 2 check (low_stock_threshold >= 0),
  seo_title text, seo_description text,
  care_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_status_idx on public.products (status);
create index products_category_idx on public.products (category_id);

create table public.variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique check (sku = upper(btrim(sku)) and char_length(sku) between 2 and 64),
  attributes jsonb not null default '{}'::jsonb,   -- ex.: {"cor":"Caramelo","tamanho":"M"}
  gtin text,
  cost_cents int not null default 0 check (cost_cents >= 0),
  weight_g int, length_mm int, width_mm int, height_mm int,
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index variants_product_idx on public.variants (product_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.variants(id) on delete set null,
  path_clean text not null,        -- versao limpa, fundo neutro (marketplaces)
  path_ambient text,               -- versao ambientada com a marca (so loja propria)
  alt_text text not null default '',
  position int not null default 0,
  is_cover boolean not null default false,
  width int, height int,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, position);
create unique index product_images_one_cover on public.product_images (product_id) where is_cover;

-- ============ canais ============
create table public.channels (
  id text primary key check (id in ('loja','mercadolivre','shopee')),
  name text not null,
  enabled boolean not null default false,
  simulate boolean not null default true,   -- comeca sempre em modo simulacao
  settings jsonb not null default '{}'::jsonb,
  needs_reconnect boolean not null default false,
  last_error text
);

create table public.channel_listings (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.variants(id) on delete cascade,
  channel_id text not null references public.channels(id),
  external_id text,
  status text not null default 'nao_publicado' check (status in ('nao_publicado','publicado','pausado','erro','encerrado')),
  price_cents int check (price_cents is null or price_cents >= 0),
  promo_price_cents int check (promo_price_cents is null or promo_price_cents >= 0),
  promo_starts_at timestamptz, promo_ends_at timestamptz,
  published_stock int,
  safety_stock int not null default 0 check (safety_stock >= 0),
  url text,
  title_override text, description_override text,
  last_sync_at timestamptz,
  last_error text,
  unique (variant_id, channel_id)
);
create unique index channel_listings_external_idx on public.channel_listings (channel_id, external_id) where external_id is not null;

create table public.price_rules (
  channel_id text primary key references public.channels(id),
  commission_pct numeric(5,2) not null default 0 check (commission_pct >= 0 and commission_pct < 100),
  fixed_fee_cents int not null default 0 check (fixed_fee_cents >= 0),
  tax_pct numeric(5,2) not null default 0 check (tax_pct >= 0 and tax_pct < 100),
  packaging_cents int not null default 0 check (packaging_cents >= 0),
  subsidized_shipping_cents int not null default 0 check (subsidized_shipping_cents >= 0),
  target_margin_pct numeric(5,2) not null default 20,
  min_margin_pct numeric(5,2) not null default 10,
  rounding_ending_cents int check (rounding_ending_cents between 0 and 99),  -- 90 = termina em ,90
  checked_on date,                 -- data da ultima conferencia das taxas
  source_note text
);

create table public.channel_credentials (
  channel_id text primary key references public.channels(id),
  ciphertext text not null,        -- tokens criptografados pela aplicacao (AES-GCM); nunca em texto puro
  expires_at timestamptz,
  scopes text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- ============ estoque (livro-razao) ============
create table public.stock_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_default boolean not null default false
);
create unique index stock_locations_one_default on public.stock_locations (is_default) where is_default;

-- Saldo em cache. Ninguem edita direto: so o gatilho do livro-razao mexe aqui.
create table public.inventory_items (
  variant_id uuid not null references public.variants(id) on delete cascade,
  location_id uuid not null references public.stock_locations(id),
  on_hand int not null default 0,
  reserved int not null default 0 check (reserved >= 0),
  updated_at timestamptz not null default now(),
  primary key (variant_id, location_id)
);

create table public.inventory_movements (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.variants(id),
  location_id uuid not null references public.stock_locations(id),
  kind text not null check (kind in ('entrada','venda','devolucao','ajuste','reserva','liberacao_reserva')),
  on_hand_delta int not null default 0,
  reserved_delta int not null default 0,
  channel_id text references public.channels(id),
  order_id uuid,
  reason text,
  user_id uuid,
  idempotency_key text unique,       -- o mesmo evento nunca baixa duas vezes
  created_at timestamptz not null default now(),
  check (on_hand_delta <> 0 or reserved_delta <> 0),
  check (kind <> 'ajuste' or (reason is not null and btrim(reason) <> ''))
);
create index inventory_movements_variant_idx on public.inventory_movements (variant_id, created_at desc);
create index inventory_movements_order_idx on public.inventory_movements (order_id);

-- O livro-razao nao se edita nem se apaga.
create function public.inventory_movements_imutavel() returns trigger language plpgsql as $$
begin raise exception 'O historico de estoque nao pode ser alterado nem apagado'; end $$;
create trigger inventory_movements_no_update before update or delete on public.inventory_movements
  for each row execute function public.inventory_movements_imutavel();

-- Aplica o movimento ao saldo em cache (dentro da mesma transacao do insert).
create function public.inventory_apply_to_cache() returns trigger language plpgsql as $$
begin
  insert into public.inventory_items (variant_id, location_id) values (new.variant_id, new.location_id)
    on conflict do nothing;
  update public.inventory_items
     set on_hand = on_hand + new.on_hand_delta,
         reserved = reserved + new.reserved_delta,
         updated_at = now()
   where variant_id = new.variant_id and location_id = new.location_id;
  return new;
end $$;
create trigger inventory_movements_apply after insert on public.inventory_movements
  for each row execute function public.inventory_apply_to_cache();

-- Unica porta de entrada para mexer no estoque. Atomica: trava a linha do saldo antes de decidir.
-- Retorna ok=false com codigo ('sem_estoque','duplicado','invalido') em vez de lancar erro,
-- para o pedido ir para "sem estoque, resolver manualmente" sem perder o evento.
create function public.apply_stock_movement(
  p_variant uuid,
  p_location uuid,
  p_kind text,
  p_qty int,                          -- sempre positivo, exceto 'ajuste' (pode ser negativo)
  p_channel text default null,
  p_order uuid default null,
  p_reason text default null,
  p_user uuid default null,
  p_key text default null,
  p_consume_reservation boolean default false,
  p_safety_stock int default 0,
  p_allow_negative boolean default false
) returns table (ok boolean, code text, on_hand int, reserved int)
language plpgsql security invoker set search_path = public
as $$
declare
  v_item public.inventory_items%rowtype;
  v_on int := 0; v_res int := 0;
begin
  if p_qty is null or (p_kind <> 'ajuste' and p_qty <= 0) or p_qty = 0 then
    return query select false, 'invalido', 0, 0; return;
  end if;

  if p_key is not null and exists (select 1 from public.inventory_movements m where m.idempotency_key = p_key) then
    select i.on_hand, i.reserved into v_on, v_res from public.inventory_items i
      where i.variant_id = p_variant and i.location_id = p_location;
    return query select true, 'duplicado', coalesce(v_on,0), coalesce(v_res,0); return;
  end if;

  -- garante a linha e trava (serializa vendas simultaneas da mesma peca)
  insert into public.inventory_items (variant_id, location_id) values (p_variant, p_location)
    on conflict do nothing;
  select * into v_item from public.inventory_items i
    where i.variant_id = p_variant and i.location_id = p_location for update;

  -- reavalia a chave depois do bloqueio (outra transacao pode ter inserido enquanto esperavamos)
  if p_key is not null and exists (select 1 from public.inventory_movements m where m.idempotency_key = p_key) then
    return query select true, 'duplicado', v_item.on_hand, v_item.reserved; return;
  end if;

  if p_kind in ('venda','reserva') and not p_allow_negative then
    if (v_item.on_hand - v_item.reserved - greatest(p_safety_stock,0)
        + case when p_kind = 'venda' and p_consume_reservation then p_qty else 0 end) < p_qty then
      return query select false, 'sem_estoque', v_item.on_hand, v_item.reserved; return;
    end if;
  end if;

  if p_kind = 'ajuste' and v_item.on_hand + p_qty < 0 and not p_allow_negative then
    return query select false, 'sem_estoque', v_item.on_hand, v_item.reserved; return;
  end if;

  case p_kind
    when 'entrada','devolucao' then v_on := p_qty;
    when 'ajuste' then v_on := p_qty;
    when 'venda' then v_on := -p_qty; if p_consume_reservation then v_res := -least(p_qty, v_item.reserved); end if;
    when 'reserva' then v_res := p_qty;
    when 'liberacao_reserva' then v_res := -least(p_qty, v_item.reserved);
    else return query select false, 'invalido', v_item.on_hand, v_item.reserved; return;
  end case;

  if v_on = 0 and v_res = 0 then
    return query select true, 'sem_mudanca', v_item.on_hand, v_item.reserved; return;
  end if;

  insert into public.inventory_movements
    (variant_id, location_id, kind, on_hand_delta, reserved_delta, channel_id, order_id, reason, user_id, idempotency_key)
  values (p_variant, p_location, p_kind, v_on, v_res, p_channel, p_order, p_reason, p_user, p_key);

  select i.on_hand, i.reserved into v_on, v_res from public.inventory_items i
    where i.variant_id = p_variant and i.location_id = p_location;
  return query select true, 'ok', v_on, v_res;
end $$;

-- Disponivel para venda em um canal: em maos - reservado - folga do canal.
create function public.available_stock(p_variant uuid, p_channel text default null)
returns int language sql stable security invoker set search_path = public
as $$
  select greatest(coalesce(sum(i.on_hand - i.reserved), 0)
         - coalesce((select l.safety_stock from public.channel_listings l
                     where l.variant_id = p_variant and l.channel_id = p_channel), 0), 0)::int
  from public.inventory_items i where i.variant_id = p_variant
$$;

-- Confere se o saldo em cache bate com a soma do livro-razao (conciliacao interna).
create view public.inventory_drift with (security_invoker = true) as
select i.variant_id, i.location_id, i.on_hand as cached_on_hand, i.reserved as cached_reserved,
       coalesce(m.on_hand, 0) as ledger_on_hand, coalesce(m.reserved, 0) as ledger_reserved
from public.inventory_items i
left join (select variant_id, location_id, sum(on_hand_delta) as on_hand, sum(reserved_delta) as reserved
           from public.inventory_movements group by 1, 2) m
  on m.variant_id = i.variant_id and m.location_id = i.location_id
where i.on_hand <> coalesce(m.on_hand, 0) or i.reserved <> coalesce(m.reserved, 0);

-- ============ clientes e pedidos ============
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text, phone text,
  document text,                       -- CPF ou CNPJ
  marketing_consent boolean not null default false,
  consent_at timestamptz,
  created_at timestamptz not null default now()
);
create index customers_email_idx on public.customers (lower(email));

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null references public.channels(id),
  channel_order_id text not null,
  customer_id uuid references public.customers(id),
  status text not null default 'a_separar' check (status in
    ('aguardando_pagamento','a_separar','embalado','enviado','entregue','cancelado','devolvido','sem_estoque')),
  payment_status text not null default 'pendente' check (payment_status in ('pendente','pago','recusado','estornado')),
  subtotal_cents int not null default 0,
  shipping_cents int not null default 0,
  discount_cents int not null default 0,
  fees_cents int not null default 0,      -- taxas reais do canal
  total_cents int not null default 0,
  shipping_address jsonb,
  tracking_code text,
  needs_manual_review boolean not null default false,
  notes text,
  placed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (channel_id, channel_order_id)  -- impede pedido duplicado vindo de webhook repetido
);
create index orders_status_idx on public.orders (status, placed_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid references public.variants(id),
  sku text not null,
  title text not null,
  quantity int not null check (quantity > 0),
  unit_price_cents int not null,
  cost_cents int not null default 0,
  -- dados fiscais, para ligar um emissor de nota depois
  ncm text, cfop text, origem text
);
create index order_items_order_idx on public.order_items (order_id);

-- ============ filas e eventos ============
create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null references public.channels(id),
  topic text not null,
  external_event_id text,
  payload jsonb not null,
  status text not null default 'novo' check (status in ('novo','processando','processado','falhou')),
  attempts int not null default 0,
  last_error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
create unique index webhook_events_dedupe on public.webhook_events (channel_id, external_event_id) where external_event_id is not null;
create index webhook_events_status_idx on public.webhook_events (status, received_at);

create table public.sync_jobs (
  id uuid primary key default gen_random_uuid(),
  channel_id text references public.channels(id),
  kind text not null,                    -- ex.: 'enviar_estoque', 'enviar_preco', 'publicar'
  payload jsonb not null default '{}'::jsonb,
  priority int not null default 5,       -- menor numero roda primeiro
  status text not null default 'pendente' check (status in ('pendente','rodando','feito','falhou')),
  attempts int not null default 0,
  max_attempts int not null default 6,
  run_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  dedupe_key text,
  created_at timestamptz not null default now()
);
create unique index sync_jobs_dedupe on public.sync_jobs (dedupe_key) where dedupe_key is not null and status in ('pendente','rodando');
create index sync_jobs_fila on public.sync_jobs (status, priority, run_at);

-- Pega o proximo job sem deixar dois trabalhadores pegarem o mesmo.
create function public.claim_sync_job() returns setof public.sync_jobs
language plpgsql security invoker set search_path = public as $$
declare v public.sync_jobs;
begin
  select * into v from public.sync_jobs
   where status = 'pendente' and run_at <= now()
   order by priority, run_at limit 1 for update skip locked;
  if not found then return; end if;
  update public.sync_jobs set status = 'rodando', locked_at = now(), attempts = attempts + 1
   where id = v.id returning * into v;
  return next v;
end $$;

-- Falha com recuo exponencial (30s, 1min, 2min...). Depois do limite, vai para "falhou" e aparece no painel.
create function public.fail_sync_job(p_id uuid, p_error text) returns void
language sql security invoker set search_path = public as $$
  update public.sync_jobs set
    last_error = p_error, locked_at = null,
    status = case when attempts >= max_attempts then 'falhou' else 'pendente' end,
    run_at = now() + (interval '30 seconds' * power(2, least(attempts, 10) - 1))
  where id = p_id
$$;

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb, after jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_entity_idx on public.audit_log (entity, entity_id, created_at desc);

-- ============ updated_at ============
create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- ============ RLS ============
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.variants enable row level security;
alter table public.product_images enable row level security;
alter table public.channels enable row level security;
alter table public.channel_listings enable row level security;
alter table public.price_rules enable row level security;
alter table public.channel_credentials enable row level security;
alter table public.stock_locations enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.webhook_events enable row level security;
alter table public.sync_jobs enable row level security;
alter table public.audit_log enable row level security;

-- Vitrine publica: so enxerga o que esta ativo.
create policy publico_le_categorias on public.categories for select to anon, authenticated using (active);
create policy publico_le_produtos on public.products for select to anon, authenticated using (status = 'ativo');
create policy publico_le_variantes on public.variants for select to anon, authenticated
  using (active and exists (select 1 from public.products p where p.id = product_id and p.status = 'ativo'));
create policy publico_le_imagens on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'ativo'));

-- Equipe: le e edita o catalogo e le o restante. Estoque, pedidos, filas e credenciais so escrevem pelo servidor.
create policy equipe_categorias on public.categories for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy equipe_produtos on public.products for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy equipe_variantes on public.variants for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy equipe_imagens on public.product_images for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy equipe_canais on public.channels for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy equipe_anuncios on public.channel_listings for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy dono_regras_preco on public.price_rules for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy equipe_locais on public.stock_locations for select to authenticated using (public.is_staff());
create policy equipe_le_saldo on public.inventory_items for select to authenticated using (public.is_staff());
create policy equipe_le_movimentos on public.inventory_movements for select to authenticated using (public.is_staff());
create policy equipe_le_clientes on public.customers for select to authenticated using (public.is_staff());
create policy equipe_le_pedidos on public.orders for select to authenticated using (public.is_staff());
create policy equipe_le_itens on public.order_items for select to authenticated using (public.is_staff());
create policy equipe_le_eventos on public.webhook_events for select to authenticated using (public.is_staff());
create policy equipe_le_fila on public.sync_jobs for select to authenticated using (public.is_staff());
create policy dono_le_auditoria on public.audit_log for select to authenticated using (public.is_owner());
-- channel_credentials: sem politica nenhuma. Nem a equipe le; so o servidor (service_role).

-- ============ permissoes ============
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select on public.categories, public.products, public.variants, public.product_images to anon;
grant select on public.categories, public.products, public.variants, public.product_images, public.stock_locations,
  public.inventory_items, public.inventory_movements, public.customers, public.orders, public.order_items,
  public.webhook_events, public.sync_jobs, public.audit_log, public.staff, public.channels, public.price_rules,
  public.channel_listings to authenticated;
grant insert, update, delete on public.categories, public.products, public.variants, public.product_images,
  public.channel_listings, public.channels, public.price_rules to authenticated;
grant select on public.inventory_drift to authenticated;
grant execute on function public.is_staff(), public.is_owner(), public.available_stock(uuid, text) to anon, authenticated;
-- apply_stock_movement, claim_sync_job e fail_sync_job: so service_role.

-- Canais iniciais, todos desligados e em modo simulacao.
insert into public.channels (id, name) values ('loja','Loja própria'),('mercadolivre','Mercado Livre'),('shopee','Shopee');
insert into public.price_rules (channel_id) values ('loja'),('mercadolivre'),('shopee');
insert into public.stock_locations (name, is_default) values ('Loja', true);

grant execute on function public.apply_stock_movement(uuid, uuid, text, int, text, uuid, text, uuid, text, boolean, int, boolean),
  public.claim_sync_job(), public.fail_sync_job(uuid, text) to service_role;
