-- Fase 2: catalogo (slugs, salvar produto com variacoes, duplicar), auditoria, alerta de estoque baixo, fotos.

-- ============ slug ============
create function public.slugify(t text) returns text language sql immutable set search_path = public as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(
    translate(lower(coalesce(t, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
    '[^a-z0-9]+', '-', 'g')), ''), 'item')
$$;

-- Preenche (e deixa unico) o slug de categorias e produtos. Argumento: coluna do titulo.
create function public.set_slug() returns trigger language plpgsql set search_path = public as $$
declare base text; cand text; n int := 1; achou int;
begin
  base := public.slugify(case when new.slug is not null and btrim(new.slug) <> '' then new.slug
                              else to_jsonb(new)->>tg_argv[0] end);
  cand := base;
  loop
    execute format('select 1 from %s where slug = $1 and id <> $2', tg_relid::regclass) into achou using cand, new.id;
    exit when achou is null;
    n := n + 1; cand := base || '-' || n;
  end loop;
  new.slug := cand;
  return new;
end $$;
create trigger categories_slug before insert on public.categories for each row execute function public.set_slug('name');
create trigger products_slug before insert on public.products for each row execute function public.set_slug('title');

-- ============ auditoria automatica ============
-- Quem mudou o que e quando. SECURITY DEFINER so para gravar no log; ninguem chama direto.
create function public.audit_row() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_log (actor, action, entity, entity_id, before, after)
  values (auth.uid(), lower(tg_op), tg_table_name, r ->> coalesce(tg_argv[0], 'id'),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return null;
end $$;
revoke execute on function public.audit_row() from public, anon, authenticated;

create trigger categories_audit after insert or update or delete on public.categories for each row execute function public.audit_row();
create trigger products_audit after insert or update or delete on public.products for each row execute function public.audit_row();
create trigger variants_audit after insert or update or delete on public.variants for each row execute function public.audit_row();
create trigger listings_audit after insert or update or delete on public.channel_listings for each row execute function public.audit_row();
create trigger price_rules_audit after insert or update or delete on public.price_rules for each row execute function public.audit_row('channel_id');
create trigger channels_audit after insert or update or delete on public.channels for each row execute function public.audit_row();

-- ============ fotos: caminhos seguros ============
alter table public.product_images
  add constraint product_images_path_clean_ok check (path_clean ~ '^[a-z0-9][a-z0-9/_.-]{0,250}$' and path_clean !~ '\.\.'),
  add constraint product_images_path_ambient_ok check (path_ambient is null or (path_ambient ~ '^[a-z0-9][a-z0-9/_.-]{0,250}$' and path_ambient !~ '\.\.'));

-- ============ salvar produto com variacoes numa transacao ============
create function public.save_product(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v jsonb; v_vid uuid; v_ids uuid[] := '{}';
begin
  if not public.is_staff() then raise exception 'Sem permissão para salvar produtos' using errcode = '42501'; end if;
  if jsonb_typeof(p -> 'variants') is distinct from 'array' or jsonb_array_length(p -> 'variants') = 0 then
    raise exception 'Cadastre pelo menos uma variação com SKU' using errcode = '22023';
  end if;
  if jsonb_array_length(p -> 'variants') > 200 then
    raise exception 'Um produto aceita no máximo 200 variações' using errcode = '22023';
  end if;

  if v_id is null then
    insert into public.products (slug, title, description_html, category_id, brand, material, weight_g, length_mm, width_mm, height_mm,
      status, fulfillment, lead_time_days, low_stock_threshold, seo_title, seo_description, care_notes)
    values (nullif(p ->> 'slug', ''), p ->> 'title', coalesce(p ->> 'description_html', ''), nullif(p ->> 'category_id', '')::uuid,
      nullif(p ->> 'brand', ''), nullif(p ->> 'material', ''), nullif(p ->> 'weight_g', '')::int, nullif(p ->> 'length_mm', '')::int,
      nullif(p ->> 'width_mm', '')::int, nullif(p ->> 'height_mm', '')::int, coalesce(p ->> 'status', 'rascunho'),
      coalesce(p ->> 'fulfillment', 'estoque'), nullif(p ->> 'lead_time_days', '')::int, coalesce(nullif(p ->> 'low_stock_threshold', '')::int, 2),
      nullif(p ->> 'seo_title', ''), nullif(p ->> 'seo_description', ''), nullif(p ->> 'care_notes', ''))
    returning id into v_id;
  else
    update public.products set
      title = p ->> 'title', description_html = coalesce(p ->> 'description_html', ''), category_id = nullif(p ->> 'category_id', '')::uuid,
      brand = nullif(p ->> 'brand', ''), material = nullif(p ->> 'material', ''), weight_g = nullif(p ->> 'weight_g', '')::int,
      length_mm = nullif(p ->> 'length_mm', '')::int, width_mm = nullif(p ->> 'width_mm', '')::int, height_mm = nullif(p ->> 'height_mm', '')::int,
      status = coalesce(p ->> 'status', status), fulfillment = coalesce(p ->> 'fulfillment', fulfillment),
      lead_time_days = nullif(p ->> 'lead_time_days', '')::int, low_stock_threshold = coalesce(nullif(p ->> 'low_stock_threshold', '')::int, low_stock_threshold),
      seo_title = nullif(p ->> 'seo_title', ''), seo_description = nullif(p ->> 'seo_description', ''), care_notes = nullif(p ->> 'care_notes', '')
    where id = v_id;
    if not found then raise exception 'Produto não encontrado' using errcode = 'P0002'; end if;
  end if;

  for v in select * from jsonb_array_elements(p -> 'variants') loop
    v_vid := nullif(v ->> 'id', '')::uuid;
    if v_vid is null then
      insert into public.variants (product_id, sku, attributes, gtin, cost_cents, weight_g, length_mm, width_mm, height_mm, active, position)
      values (v_id, upper(btrim(v ->> 'sku')), coalesce(v -> 'attributes', '{}'::jsonb), nullif(v ->> 'gtin', ''),
        coalesce(nullif(v ->> 'cost_cents', '')::int, 0), nullif(v ->> 'weight_g', '')::int, nullif(v ->> 'length_mm', '')::int,
        nullif(v ->> 'width_mm', '')::int, nullif(v ->> 'height_mm', '')::int, coalesce((v ->> 'active')::boolean, true),
        coalesce(nullif(v ->> 'position', '')::int, 0))
      returning id into v_vid;
    else
      update public.variants set sku = upper(btrim(v ->> 'sku')), attributes = coalesce(v -> 'attributes', '{}'::jsonb), gtin = nullif(v ->> 'gtin', ''),
        cost_cents = coalesce(nullif(v ->> 'cost_cents', '')::int, 0), weight_g = nullif(v ->> 'weight_g', '')::int,
        length_mm = nullif(v ->> 'length_mm', '')::int, width_mm = nullif(v ->> 'width_mm', '')::int, height_mm = nullif(v ->> 'height_mm', '')::int,
        active = coalesce((v ->> 'active')::boolean, true), position = coalesce(nullif(v ->> 'position', '')::int, 0)
      where id = v_vid and product_id = v_id;
      if not found then raise exception 'Variação não pertence a este produto' using errcode = 'P0002'; end if;
    end if;
    v_ids := v_ids || v_vid;
  end loop;

  -- Variacao removida da tela: apaga so se nunca teve estoque, pedido nem anuncio. Senao, apenas desativa.
  delete from public.variants x
   where x.product_id = v_id and x.id <> all (v_ids)
     and not exists (select 1 from public.inventory_movements m where m.variant_id = x.id)
     and not exists (select 1 from public.order_items oi where oi.variant_id = x.id)
     and not exists (select 1 from public.channel_listings l where l.variant_id = x.id and l.external_id is not null);
  update public.variants set active = false where product_id = v_id and id <> all (v_ids);
  return v_id;
end $$;

-- Duplica como rascunho: sem estoque, sem anuncios, SKUs novos.
create function public.duplicate_product(p_id uuid) returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_new uuid;
begin
  if not public.is_staff() then raise exception 'Sem permissão' using errcode = '42501'; end if;
  insert into public.products (title, description_html, category_id, brand, material, weight_g, length_mm, width_mm, height_mm,
    status, fulfillment, lead_time_days, low_stock_threshold, seo_title, seo_description, care_notes)
  select 'Cópia de ' || title, description_html, category_id, brand, material, weight_g, length_mm, width_mm, height_mm,
    'rascunho', fulfillment, lead_time_days, low_stock_threshold, seo_title, seo_description, care_notes
  from public.products where id = p_id returning id into v_new;
  if v_new is null then raise exception 'Produto não encontrado' using errcode = 'P0002'; end if;
  insert into public.variants (product_id, sku, attributes, cost_cents, weight_g, length_mm, width_mm, height_mm, position)
  select v_new, left(sku, 52) || '-' || upper(substr(md5(random()::text || id::text), 1, 5)), attributes, cost_cents, weight_g, length_mm, width_mm, height_mm, position
  from public.variants where product_id = p_id;
  return v_new;
end $$;

-- ============ estoque baixo ============
create view public.low_stock with (security_invoker = true) as
select v.id as variant_id, v.sku, p.id as product_id, p.title, p.low_stock_threshold,
       coalesce(sum(i.on_hand), 0)::int as on_hand,
       coalesce(sum(i.reserved), 0)::int as reserved,
       coalesce(sum(i.on_hand - i.reserved), 0)::int as available
from public.variants v
join public.products p on p.id = v.product_id
left join public.inventory_items i on i.variant_id = v.id
where v.active and p.status = 'ativo' and p.fulfillment <> 'sob_encomenda'
group by v.id, p.id
having coalesce(sum(i.on_hand - i.reserved), 0) <= p.low_stock_threshold;

-- ============ permissoes ============
revoke all on public.low_stock from public, anon, authenticated;
grant select on public.low_stock to authenticated;
revoke execute on function public.save_product(jsonb), public.duplicate_product(uuid), public.slugify(text), public.set_slug() from public, anon, authenticated;
grant execute on function public.save_product(jsonb), public.duplicate_product(uuid) to authenticated;
grant execute on function public.slugify(text) to authenticated, service_role;

-- ============ fotos: bucket publico (so leitura por link), escrita so equipe ============
do $$
begin
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('produtos', 'produtos', true, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
    on conflict (id) do nothing;
    -- Bucket publico serve cada arquivo pelo link sem politica de leitura. Sem politica anon, ninguem lista a pasta.
    create policy produtos_equipe_le on storage.objects for select to authenticated using (bucket_id = 'produtos' and public.is_staff());
    create policy produtos_equipe_envia on storage.objects for insert to authenticated with check (bucket_id = 'produtos' and public.is_staff());
    create policy produtos_equipe_troca on storage.objects for update to authenticated using (bucket_id = 'produtos' and public.is_staff()) with check (bucket_id = 'produtos' and public.is_staff());
    create policy produtos_equipe_apaga on storage.objects for delete to authenticated using (bucket_id = 'produtos' and public.is_staff());
  end if;
end $$;
