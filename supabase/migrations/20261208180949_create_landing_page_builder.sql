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
  landing_page_id¶»§q«^