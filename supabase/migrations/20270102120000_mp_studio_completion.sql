-- MP Studio completion (2027-01-02): coupons, store settings, order status
-- history, COD coupon support in order creation, least-privilege grants.
-- Rules respected: existing data preserved, RLS stays enabled everywhere,
-- NOVA schema kept, /admin/daris untouched.

-- 1) Landing pages: one page per product (already present live; reproducible).
create unique index if not exists landing_pages_product_id_unique
  on public.landing_pages (product_id);

-- 2) Orders: discount tracking for coupons.
alter table public.orders
  add column if not exists discount_dzd integer not null default 0,
  add column if not exists coupon_code text;
alter table public.orders
  drop constraint if exists orders_discount_dzd_check;
alter table public.orders
  add constraint orders_discount_dzd_check check (discount_dzd >= 0);

-- 3) Coupons (admin-managed; public can only validate a code via RPC).
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text,
  discount_type text not null default 'percent'
    check (discount_type in ('percent', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  min_subtotal_dzd integer not null default 0 check (min_subtotal_dzd >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100)
);
alter table public.coupons enable row level security;
drop policy if exists "Admins manage coupons" on public.coupons;
create policy "Admins manage coupons" on public.coupons
  for all to authenticated
  using (public.is_store_admin()) with check (public.is_store_admin());
revoke all on public.coupons from anon;
grant select, insert, update, delete on public.coupons to authenticated;

-- 4) Store settings (key/value; public read for storefront, admin write).
create table if not exists public.store_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.store_settings enable row level security;
drop policy if exists "Public read store settings" on public.store_settings;
create policy "Public read store settings" on public.store_settings
  for select to anon, authenticated using (true);
drop policy if exists "Admins write store settings" on public.store_settings;
create policy "Admins write store settings" on public.store_settings
  for insert to authenticated with check (public.is_store_admin());
drop policy if exists "Admins update store settings" on public.store_settings;
create policy "Admins update store settings" on public.store_settings
  for update to authenticated
  using (public.is_store_admin()) with check (public.is_store_admin());
drop policy if exists "Admins delete store settings" on public.store_settings;
create policy "Admins delete store settings" on public.store_settings
  for delete to authenticated using (public.is_store_admin());
grant select on public.store_settings to anon, authenticated;
grant insert, update, delete on public.store_settings to authenticated;

insert into public.store_settings (key, value) values
  ('store_name', 'Beardy Meuble'),
  ('phone', ''),
  ('whatsapp', ''),
  ('announcement', 'Paiement à la livraison — livraison disponible dans les wilayas confirmées'),
  ('cod_note', 'Vous payez en espèces à la réception de votre commande.'),
  ('made_to_order_note', 'Produit fabriqué sur commande : notre équipe vous confirme le délai avant préparation.')
on conflict (key) do nothing;

-- 5) Order status history (written by trigger for every UI, admin read).
create table if not exists public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists order_status_history_order_idx
  on public.order_status_history (order_id, created_at desc);
alter table public.order_status_history enable row level security;
drop policy if exists "Admins read order status history" on public.order_status_history;
create policy "Admins read order status history" on public.order_status_history
  for select to authenticated using (public.is_store_admin());
revoke all on public.order_status_history from anon;
grant select on public.order_status_history to authenticated;

create or replace function public.log_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, old_status, new_status, changed_by)
    values (new.id, null, new.status, (select auth.uid()));
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, old_status, new_status, changed_by)
    values (new.id, old.status, new.status, (select auth.uid()));
  end if;
  return new;
end;
$$;
drop trigger if exists orders_log_status_insert on public.orders;
create trigger orders_log_status_insert
  after insert on public.orders
  for each row execute function public.log_order_status_change();
drop trigger if exists orders_log_status_update on public.orders;
create trigger orders_log_status_update
  after update of status on public.orders
  for each row execute function public.log_order_status_change();

-- 6) Coupon validation preview (anon; returns only validity + discount).
create or replace function public.validate_coupon(p_code text, p_subtotal_dzd integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coupon public.coupons%rowtype;
  v_discount integer;
begin
  select * into v_coupon from public.coupons
  where upper(code) = upper(trim(coalesce(p_code, '')))
    and is_active = true
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now())
    and (max_uses is null or used_count < max_uses);
  if not found then
    return jsonb_build_object('valid', false, 'discount_dzd', 0);
  end if;
  if coalesce(p_subtotal_dzd, 0) < v_coupon.min_subtotal_dzd then
    return jsonb_build_object('valid', false, 'discount_dzd', 0,
      'min_subtotal_dzd', v_coupon.min_subtotal_dzd);
  end if;
  if v_coupon.discount_type = 'percent' then
    v_discount := floor(coalesce(p_subtotal_dzd, 0) * v_coupon.discount_value / 100.0)::integer;
  else
    v_discount := least(v_coupon.discount_value, coalesce(p_subtotal_dzd, 0));
  end if;
  return jsonb_build_object('valid', true, 'code', v_coupon.code,
    'discount_dzd', greatest(v_discount, 0));
end;
$$;
revoke all on function public.validate_coupon(text, integer) from public;
grant execute on function public.validate_coupon(text, integer) to anon, authenticated;

-- 7) Order creation v2: same COD flow as the 11-arg wrapper, plus coupon.
--    Discount is recomputed server-side from the real subtotal; the coupon
--    use is consumed atomically. Idempotency behaviour is preserved.
create or replace function public.create_store_order_v2(
  p_customer_name text,
  p_phone text,
  p_wilaya text,
  p_commune text,
  p_address text,
  p_notes text,
  p_items jsonb,
  p_delivery_method text,
  p_landing_page_id uuid,
  p_idempotency_key text,
  p_utm jsonb,
  p_coupon_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_existing public.orders%rowtype;
  v_key text;
  v_coupon public.coupons%rowtype;
  v_discount integer := 0;
  v_subtotal integer;
  v_order_id uuid;
begin
  v_key := trim(coalesce(p_idempotency_key, ''));
  if v_key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    raise exception 'معرّف الطلب غير صالح';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_key, 0));

  select * into v_existing from public.orders where idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'order_id', v_existing.id,
      'order_number', v_existing.order_number,
      'subtotal_dzd', v_existing.subtotal_dzd,
      'discount_dzd', v_existing.discount_dzd,
      'delivery_fee_dzd', v_existing.delivery_fee_dzd,
      'total_dzd', v_existing.total_dzd,
      'already_processed', true
    );
  end if;

  if nullif(trim(coalesce(p_coupon_code, '')), '') is not null then
    select * into v_coupon from public.coupons
    where upper(code) = upper(trim(p_coupon_code))
      and is_active = true
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now())
    for update;
    if not found then
      raise exception 'رمز الخصم غير صالح أو منتهي الصلاحية';
    end if;
    if v_coupon.max_uses is not null and v_coupon.used_count >= v_coupon.max_uses then
      raise exception 'رمز الخصم غير صالح أو منتهي الصلاحية';
    end if;
  end if;

  v_result := public.create_store_order(
    p_customer_name, p_phone, p_wilaya, p_commune, p_address, p_notes,
    p_items, p_delivery_method, p_landing_page_id, p_idempotency_key, p_utm
  );
  v_order_id := (v_result->>'order_id')::uuid;
  v_subtotal := (v_result->>'subtotal_dzd')::integer;

  if v_coupon.id is not null then
    if v_subtotal < v_coupon.min_subtotal_dzd then
      raise exception 'رمز الخصم يتطلب حداً أدنى لقيمة الطلب';
    end if;
    if v_coupon.discount_type = 'percent' then
      v_discount := floor(v_subtotal * v_coupon.discount_value / 100.0)::integer;
    else
      v_discount := least(v_coupon.discount_value, v_subtotal);
    end if;
    v_discount := greatest(v_discount, 0);
    update public.coupons set used_count = used_count + 1, updated_at = now()
    where id = v_coupon.id;
    update public.orders
    set discount_dzd = v_discount,
        coupon_code = v_coupon.code,
        total_dzd = greatest(subtotal_dzd - v_discount, 0) + delivery_fee_dzd
    where id = v_order_id;
  end if;

  select * into v_existing from public.orders where id = v_order_id;
  return jsonb_build_object(
    'order_id', v_existing.id,
    'order_number', v_existing.order_number,
    'subtotal_dzd', v_existing.subtotal_dzd,
    'discount_dzd', v_existing.discount_dzd,
    'delivery_fee_dzd', v_existing.delivery_fee_dzd,
    'total_dzd', v_existing.total_dzd,
    'already_processed', false
  );
end;
$$;
revoke all on function public.create_store_order_v2(text,text,text,text,text,text,jsonb,text,uuid,text,jsonb,text) from public;
grant execute on function public.create_store_order_v2(text,text,text,text,text,text,jsonb,text,uuid,text,jsonb,text) to anon, authenticated;

-- 8) Least-privilege grants: TRUNCATE/TRIGGER/REFERENCES are not RLS-gated.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

notify pgrst, 'reload schema';
