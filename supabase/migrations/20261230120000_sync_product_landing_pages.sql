-- BEARDY: automatically publish a product landing page for every active product.
create or replace function public.sync_beardy_product_landing_page()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 insert into public.landing_pages(product_id,slug,status,headline,subheadline,body,hero_image_url)
 values(new.id,new.slug,case when new.is_active then 'published' else 'draft' end,new.name,coalesce(new.short_description,''),coalesce(new.description,''),new.images[1])
 on conflict(product_id) do update set
  slug=excluded.slug,
  status=case when new.is_active then 'published' else 'draft' end,
  headline=case when public.landing_pages.headline='' or public.landing_pages.headline=old.name then excluded.headline else public.landing_pages.headline end,
  subheadline=case when public.landing_pages.subheadline='' or public.landing_pages.subheadline=coalesce(old.short_description,'') then excluded.subheadline else public.landing_pages.subheadline end,
  body=case when public.landing_pages.body='' or public.landing_pages.body=coalesce(old.description,'') then excluded.body else public.landing_pages.body end,
  hero_image_url=case when public.landing_pages.hero_image_url is null or public.landing_pages.hero_image_url=old.images[1] then excluded.hero_image_url else public.landing_pages.hero_image_url end,
  updated_at=now();
 return new;
end;
$$;
revoke all on function public.sync_beardy_product_landing_page() from public;
drop trigger if exists products_sync_landing_page on public.products;
drop trigger if exists products_create_landing_page on public.products;
create trigger products_sync_landing_page after insert or update of name,slug,short_description,description,images,is_active on public.products
for each row execute function public.sync_beardy_product_landing_page();
insert into public.landing_pages(product_id,slug,status,headline,subheadline,body,hero_image_url)
select p.id,p.slug,case when p.is_active then 'published' else 'draft' end,p.name,coalesce(p.short_description,''),coalesce(p.description,''),p.images[1]
from public.products p
on conflict(product_id) do update set status=case when exists(select 1 from public.products p2 where p2.id=landing_pages.product_id and p2.is_active) then 'published' else 'draft' end,updated_at=now();
notify pgrst,'reload schema';