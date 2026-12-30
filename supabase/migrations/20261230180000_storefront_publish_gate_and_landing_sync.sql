-- BEARDY MEUBLE: require an explicit admin approval before catalog items are public.
alter table public.products
  add column if not exists storefront_visible boolean not null default false;

drop policy if exists "Read active products or all as admin" on public.products;
create policy "Read approved active products or all as admin"
on public.products for select to anon, authenticated
using ((is_active = true and storefront_visible = true) or public.is_store_admin());

drop policy if exists "Published landing pages are public" on public.landing_pages;
create policy "Published landing pages are public"
on public.landing_pages for select to anon, authenticated
using (
  (status = 'published' and exists (
    select 1 from public.products p
    where p.id = landing_pages.product_id
      and p.is_active = true
      and p.storefront_visible = true
  ))
  or public.is_store_admin()
);

create or replace function public.sync_beardy_product_landing_page()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_name text;
  v_old_short_description text;
  v_old_description text;
  v_old_first_image text;
begin
  if tg_op = 'UPDATE' then
    v_old_name := old.name;
    v_old_short_description := old.short_description;
    v_old_description := old.description;
    v_old_first_image := old.images[1];
  end if;

  insert into public.landing_pages (
    product_id, slug, status, headline, subheadline, body, hero_image_url, published_at
  )
  values (
    new.id,
    new.slug,
    case when new.is_active and new.storefront_visible then 'published' else 'draft' end,
    new.name,
    coalesce(new.short_description, ''),
    coalesce(new.description, ''),
    new.images[1],
    case when new.is_active and new.storefront_visible then now() else null end
  )
  on conflict (product_id) do update set
    slug = excluded.slug,
    status = case when new.is_active and new.storefront_visible then 'published' else 'draft' end,
    headline = case
      when public.landing_pages.headline = '' or public.landing_pages.headline = v_old_name
      then excluded.headline else public.landing_pages.headline end,
    subheadline = case
      when public.landing_pages.subheadline = '' or public.landing_pages.subheadline = coalesce(v_old_short_description, '')
      then excluded.subheadline else public.landing_pages.subheadline end,
    body = case
      when public.landing_pages.body = '' or public.landing_pages.body = coalesce(v_old_description, '')
      then excluded.body else public.landing_pages.body end,
    hero_image_url = case
      when public.landing_pages.hero_image_url is null or public.landing_pages.hero_image_url = v_old_first_image
      then excluded.hero_image_url else public.landing_pages.hero_image_url end,
    published_at = case
      when new.is_active and new.storefront_visible
      then coalesce(public.landing_pages.published_at, now())
      else public.landing_pages.published_at end,
    updated_at = now();

  return new;
end;
$$;

revoke all on function public.sync_beardy_product_landing_page() from public;
drop trigger if exists products_create_landing_page on public.products;
drop trigger if exists products_sync_landing_page on public.products;
create trigger products_sync_landing_page
after insert or update of name, slug, short_description, description, images, is_active, storefront_visible
on public.products
for each row execute function public.sync_beardy_product_landing_page();

-- Existing records remain hidden until an administrator verifies and publishes them.
insert into public.landing_pages (
  product_id, slug, status, headline, subheadline, body, hero_image_url
)
select
  p.id, p.slug,
  case when p.is_active and p.storefront_visible then 'published' else 'draft' end,
  p.name, coalesce(p.short_description, ''), coalesce(p.description, ''), p.images[1]
from public.products p
where not exists (
  select 1 from public.landing_pages lp where lp.product_id = p.id
);

create or replace function public.prevent_unpublished_product_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.product_id is not null and not exists (
    select 1 from public.products p
    where p.id = new.product_id
      and p.is_active = true
      and p.storefront_visible = true
  ) then
    raise exception 'هذا المنتج غير منشور للطلب حالياً';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_unpublished_product_order() from public;
drop trigger if exists order_items_require_published_product on public.order_items;
create trigger order_items_require_published_product
before insert or update of product_id on public.order_items
for each row execute function public.prevent_unpublished_product_order();

notify pgrst, 'reload schema';
