-- BEARDY: strict Algerian phone validation, idempotent order submission and UTM attribution.
alter table public.orders
  add column if not exists idempotency_key text,
  add column if not exists utm jsonb not null default '{}'::jsonb;

create unique index if not exists orders_idempotency_key_unique
  on public.orders(idempotency_key)
  where idempotency_key is not null;

create or replace function public.validate_beardy_customer_phone()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_digits text;
begin
  v_digits := regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g');
  if v_digits !~ '^0[567][0-9]{8}$' then
    raise exception 'رقم الهاتف يجب أن يكون رقماً جزائرياً يبدأ بـ 05 أو 06 أو 07 ويتكون من 10 أرقام';
  end if;
  return new;
end;
$$;

drop trigger if exists customers_validate_beardy_phone on public.customers;
create trigger customers_validate_beardy_phone
before insert or update of phone on public.customers
for each row execute function public.validate_beardy_customer_phone();

create or replace function public.create_store_order(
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
  p_utm jsonb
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
begin
  v_key := trim(coalesce(p_idempotency_key, ''));
  if v_key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    raise exception 'معرّف الطلب غير صالح';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_key, 0));

  select * into v_existing
  from public.orders
  where idempotency_key = v_key;

  if found then
    return jsonb_build_object(
      'order_id', v_existing.id,
      'order_number', v_existing.order_number,
      'total_dzd', v_existing.total_dzd,
      'already_processed', true
    );
  end if;

  if p_landing_page_id is not null then
    if not exists (
      select 1
      from public.landing_pages lp
      join public.products p on p.id = lp.product_id
      cross join lateral jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) item(value)
      where lp.id = p_landing_page_id
        and lp.status = 'published'
        and p.is_active = true
        and p.storefront_visible = true
        and lower(coalesce(item.value->>'id', item.value->>'product_id', '')) = lower(p.id::text)
    ) then
      raise exception 'صفحة الهبوط غير متاحة لهذا المنتج';
    end if;
  end if;

  v_result := public.create_store_order(
    p_customer_name,
    p_phone,
    p_wilaya,
    p_commune,
    p_address,
    p_notes,
    p_items,
    p_delivery_method
  );

  update public.orders
  set landing_page_id = p_landing_page_id,
      idempotency_key = v_key,
      utm = coalesce(p_utm, '{}'::jsonb)
  where id = (v_result->>'order_id')::uuid;

  return v_result || jsonb_build_object('already_processed', false);
end;
$$;

revoke all on function public.create_store_order(text,text,text,text,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.create_store_order(text,text,text,text,text,text,jsonb,text) from public, anon, authenticated;
revoke all on function public.create_store_order(text,text,text,text,text,text,jsonb,text,uuid) from public, anon, authenticated;
revoke all on function public.create_store_order(text,text,text,text,text,text,jsonb,text,uuid,text,jsonb) from public;
grant execute on function public.create_store_order(text,text,text,text,text,text,jsonb,text,uuid,text,jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
