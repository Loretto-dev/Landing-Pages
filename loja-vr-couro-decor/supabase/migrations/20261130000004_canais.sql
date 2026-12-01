-- Fase 5: pedidos que chegam de marketplaces (Mercado Livre agora, Shopee depois).
-- O pedido do marketplace ja foi pago la; aqui so registramos e baixamos o estoque, uma unica vez.

-- p_data: {"status":"a_separar|cancelado|...", "paid":true, "total_cents":N, "shipping_cents":N, "fees_cents":N,
--          "buyer":{"name","email","phone"}, "address":{...},
--          "items":[{"sku","qty","unit_price_cents","title"}]}
create function public.import_channel_order(p_channel text, p_external_id text, p_data jsonb)
returns text language plpgsql security invoker set search_path = public as $$
declare
  v_order uuid; v_loc uuid; v_cust uuid; it jsonb; v_var uuid; r record; v_rev boolean := false; v_note text := '';
  v_sub int := 0; v_buyer jsonb := coalesce(p_data->'buyer', '{}'::jsonb);
begin
  if p_channel not in ('mercadolivre','shopee') then raise exception 'canal invalido'; end if;
  if p_external_id is null or btrim(p_external_id) = '' then raise exception 'pedido sem id'; end if;
  if jsonb_typeof(p_data->'items') <> 'array' or jsonb_array_length(p_data->'items') = 0 then raise exception 'pedido sem itens'; end if;

  -- trava por pedido: duas entregas simultaneas do mesmo webhook nao duplicam nada
  perform pg_advisory_xact_lock(hashtextextended(p_channel || ':' || p_external_id, 0));
  if exists (select 1 from public.orders where channel_id = p_channel and channel_order_id = p_external_id) then
    return 'ja_importado';
  end if;

  select id into v_loc from public.stock_locations where is_default;
  if coalesce(v_buyer->>'name','') <> '' then
    insert into public.customers (name, email, phone) values (left(v_buyer->>'name', 120), nullif(left(v_buyer->>'email', 160), ''), nullif(left(v_buyer->>'phone', 40), ''))
      returning id into v_cust;
  end if;

  insert into public.orders (channel_id, channel_order_id, customer_id, status, payment_status, shipping_cents, fees_cents, shipping_address, placed_at)
  values (p_channel, p_external_id, v_cust,
          case when p_data->>'status' = 'cancelado' then 'cancelado' else 'a_separar' end,
          case when coalesce((p_data->>'paid')::boolean, false) then 'pago' else 'pendente' end,
          coalesce((p_data->>'shipping_cents')::int, 0), coalesce((p_data->>'fees_cents')::int, 0), p_data->'address', now())
  returning id into v_order;

  for it in select * from jsonb_array_elements(p_data->'items') loop
    select id into v_var from public.variants where sku = upper(btrim(it->>'sku'));
    insert into public.order_items (order_id, variant_id, sku, title, quantity, unit_price_cents, cost_cents)
      values (v_order, v_var, upper(btrim(coalesce(it->>'sku','?'))), left(coalesce(it->>'title','Item'), 200), (it->>'qty')::int,
              (it->>'unit_price_cents')::int, coalesce((select cost_cents from public.variants where id = v_var), 0));
    v_sub := v_sub + (it->>'qty')::int * (it->>'unit_price_cents')::int;
    if v_var is null then
      v_rev := true; v_note := v_note || 'SKU ' || coalesce(it->>'sku','?') || ' nao existe no cadastro. ';
    elsif coalesce(p_data->>'status','') <> 'cancelado' then
      -- a venda ja aconteceu la: baixa sempre e, se faltar peca, o saldo fica negativo e o pedido vai para revisao
      select * into r from public.apply_stock_movement(v_var, v_loc, 'venda', (it->>'qty')::int, p_channel, v_order,
        'Venda ' || p_channel || ' ' || p_external_id, null, 'venda:' || p_channel || ':' || p_external_id || ':' || v_var, false, 0, true);
      if r.ok and r.on_hand < 0 then v_rev := true; v_note := v_note || 'Estoque negativo em ' || (it->>'sku') || '. '; end if;
    end if;
  end loop;

  update public.orders set subtotal_cents = v_sub, total_cents = coalesce((p_data->>'total_cents')::int, v_sub + shipping_cents),
         needs_manual_review = v_rev, notes = nullif(btrim(v_note), '')
   where id = v_order;
  return case when v_rev then 'importado_com_revisao' else 'importado' end;
end $$;

-- Cancelamento no marketplace: devolve as pecas ao estoque (uma unica vez).
create function public.cancel_channel_order(p_channel text, p_external_id text)
returns text language plpgsql security invoker set search_path = public as $$
declare o public.orders%rowtype; it record; v_loc uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_channel || ':' || p_external_id, 0));
  select * into o from public.orders where channel_id = p_channel and channel_order_id = p_external_id for update;
  if not found then return 'nao_existe'; end if;
  if o.status = 'cancelado' then return 'ja_cancelado'; end if;
  select id into v_loc from public.stock_locations where is_default;
  for it in select * from public.order_items where order_id = o.id and variant_id is not null loop
    perform public.apply_stock_movement(it.variant_id, v_loc, 'devolucao', it.quantity, p_channel, o.id,
      'Cancelamento ' || p_channel || ' ' || p_external_id, null, 'cancela:' || p_channel || ':' || p_external_id || ':' || it.variant_id);
  end loop;
  update public.orders set status = 'cancelado' where id = o.id;
  return 'cancelado';
end $$;

-- Enfileira um job sem duplicar enquanto houver um igual pendente (dedupe_key).
create function public.enqueue_sync_job(p_channel text, p_kind text, p_payload jsonb, p_key text, p_priority int default 5)
returns uuid language plpgsql security invoker set search_path = public as $$
declare v uuid;
begin
  insert into public.sync_jobs (channel_id, kind, payload, dedupe_key, priority) values (p_channel, p_kind, p_payload, p_key, p_priority)
    on conflict (dedupe_key) where dedupe_key is not null and status in ('pendente','rodando') do nothing
    returning id into v;
  return v;
end $$;

revoke all on function public.import_channel_order(text, text, jsonb), public.cancel_channel_order(text, text), public.enqueue_sync_job(text, text, jsonb, text, int) from public, anon, authenticated;
grant execute on function public.import_channel_order(text, text, jsonb), public.cancel_channel_order(text, text), public.enqueue_sync_job(text, text, jsonb, text, int) to service_role;

-- Estoque ou preco mudou -> avisa os canais onde o item esta publicado (fila, sem duplicar).
create function public.enqueue_stock_sync() returns trigger language plpgsql security definer set search_path = public as $$
declare l record;
begin
  if new.on_hand is not distinct from old.on_hand and new.reserved is not distinct from old.reserved then return new; end if;
  for l in select channel_id from public.channel_listings where variant_id = new.variant_id and status = 'publicado' and channel_id <> 'loja' loop
    perform public.enqueue_sync_job(l.channel_id, 'enviar_estoque', jsonb_build_object('variant_id', new.variant_id), 'estoque:' || l.channel_id || ':' || new.variant_id, 3);
  end loop;
  return new;
end $$;
create trigger inventory_items_sync after update on public.inventory_items for each row execute function public.enqueue_stock_sync();

create function public.enqueue_price_sync() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.channel_id <> 'loja' and new.status = 'publicado'
     and (new.price_cents is distinct from old.price_cents or new.promo_price_cents is distinct from old.promo_price_cents) then
    perform public.enqueue_sync_job(new.channel_id, 'enviar_preco', jsonb_build_object('variant_id', new.variant_id), 'preco:' || new.channel_id || ':' || new.variant_id, 4);
  end if;
  return new;
end $$;
create trigger channel_listings_sync after update on public.channel_listings for each row execute function public.enqueue_price_sync();
revoke all on function public.enqueue_stock_sync(), public.enqueue_price_sync() from public, anon, authenticated;
