create table if not exists public.landing_pages (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  slug text not null unique,
  status text not null default 'draft' check (status in ('draft','published')),
  headline text not null default '',
  subheadline text not null default '',
  body text not null default '',
  cta_text text not null default 'Commander maintenant',
  hero_image_url text,
  accent_color text not null default '#9a7658',
  background_color text not null default '#f4efe7',
  layout_style text not null default 'editorial' check (layout_style in ('editorial','minimal','bold')),
  show_price boolean not null default true,
  show_delivery_note boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists landing_pages_product_id_unique on public.landing_pages(product_id);
create index if not exists landing_pages_status_idx on public.landing_pages(status);
alter table public.orders add column if not exists landing_page_id uuid references public.landing_pages(id) on delete set null;
create index if not exists orders_landing_page_id_idx on public.orders(landing_page_id);
create table if not exists public.landing_page_events (
  id bigint generated always as identity primary key,
  landing_page_id uuid not null references public.landing_pages(id) on delete cascade,
  event_type text not null check (event_type in ('view','cta_click','order_start')),
  created_at timestamptz not null default now()
);
create index if not exists landing_page_events_page_type_created_idx on public.landing_page_events(landing_page_id,event_type,created_at desc);
alter table public.landing_pages enable row level security;
alter table public.landing_page_events enable row level security;
drop policy if exists "Published landing pages are public" on public.landing_pages;
create policy "Published landing pages are public" on public.landing_pages for select to anon,authenticated
using ((status='published' and exists(select 1 from public.products p where p.id=landing_pages.product_id and p.is_active=true)) or public.is_store_admin());
drop policy if exists "Admins manage landing pages" on public.landing_pages;
create policy "Admins manage landing pages" on public.landing_pages for all to authenticated using(public.is_store_admin()) with check(public.is_store_admin());
drop policy if exists "Visitors record landing page events" on public.landing_page_events;
create policy "Visitors record landing page events" on public.landing_page_events for insert to anon,authenticated
with check(exists(select 1 from public.landing_pages lp join public.products p on p.id=lp.product_id where lp.id=landing_page_events.landing_page_id and lp.status='published' and p.is_active=true));
drop policy if exists "Admins read landing page events" on public.landing_page_events;
create policy "Admins read landing page events" on public.landing_page_events for select to authenticated using(public.is_store_admin());
grant select on public.landing_pages to anon,authenticated;
grant insert,update,delete on public.landing_pages to authenticated;
grant insert on public.landing_page_events to anon,authenticated;
grant select on public.landing_page_events to authenticated;
grant usage,select on sequence public.landing_page_events_id_seq to anon,authenticated;
create or replace function public.create_default_landing_page()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 insert into public.landing_pages(product_id,slug,headline,subheadline,body,hero_image_url)
 values(new.id,new.slug,new.name,coalesce(new.short_description,''),coalesce(new.description,''),new.images[1])
 on conflict(product_id) do nothing;
 return new;
end;
$$;
revoke all on function public.create_default_landing_page() from public;
drop trigger if exists products_create_landing_page on public.products;
create trigger products_create_landing_page after insert on public.products for each row execute function public.create_default_landing_page();
insert into public.landing_pages(product_id,slug,headline,subheadline,body,hero_image_url)
select p.id,p.slug,p.name,coalesce(p.short_description,''),coalesce(p.description,''),p.images[1]
from public.products p where not exists(select 1 from public.landing_pages lp where lp.product_id=p.id)
on conflict(slug) do nothing;
create or replace function public.create_store_order(
 p_customer_name text,p_phone text,p_wilaya text,p_commune text,p_address text,
 p_notes text,p_items jsonb,p_delivery_method text,p_landing_page_id uuid
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_result jsonb;
begin
 if p_landing_page_id is not null then
  if not exists(
   select 1 from public.landing_pages lp join public.products p on p.id=lp.product_id
   cross join lateral jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) item(value)
   where lp.id=p_landing_page_id and lp.status='published' and p.is_active=true
   and lower(coalesce(item.value->>'id',item.value->>'product_id',''))=lower(p.id::text)
  ) then raise exception 'صفحة الهبوط غير متاحة لهذا المنتج'; end if;
 end if;
 v_result:=public.create_store_order(p_customer_name,p_phone,p_wilaya,p_commune,p_address,p_notes,p_items,p_delivery_method);
 if p_landing_page_id is not null then
  update public.orders set landing_page_id=p_landing_page_id where id=(v_result->>'order_id')::uuid;
 end if;
 return v_result;
end;
$$;
revoke all on function public.create_store_order(text,text,text,text,text,text,jsonb,text,uuid) from public;
grant execute on function public.create_store_order(text,text,text,text,text,text,jsonb,text,uuid) to anon,authenticated;
notify pgrst,'reload schema';
