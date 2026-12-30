-- Keep the BEARDY product schema and database. A landing-page draft is created
-- for every new active product, and its slug/media stay in sync when edited.
create or replace function public.sync_beardy_product_landing_page()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.landing_pages(product_id,slug,headline,subheadline,body,hero_image_url)
    values(new.id,new.slug,new.name,coalesce(new.short_description,''),coalesce(new.description,''),new.images[1])
    on conflict(product_id) do update set
      slug=excluded.slug,
      headline=case when public.landing_pages.headline='' then excluded.headline else public.landing_pages.headline end,
      subheadline=case when public.landing_pages.subheadline='' then excluded.subheadline else public.landing_pages.subheadline end,
      body=case when public.landing_pages.body='' then excluded.body else public.landing_pages.body end,
      hero_image_url=coalesce(public.landing_pages.hero_image_url,excluded.hero_image_url),
      updated_at=now();
  else
    update public.landing_pages set
      slug=new.slug,
      headline=case when headline='' or headline=old.name then new.name else headline end,
      subheadline=case when subheadline='' or subheadline=coalesce(old.short_description,'') then coalesce(new.short_description,'') else subheadline end,
      body=case when body='' or body=coalesce(old.description,'') then coalesce(new.description,'') else body end,
      hero_image_url=case when hero_image_url is null or hero_image_url=old.images[1] then new.images[1] else hero_image_url end,
      updated_at=now()
    where product_id=new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_beardy_product_landing_page() from public;
drop trigger if exists products_sync_landing_page on public.products;
create trigger products_sync_landing_page
after insert or update of name,slug,short_description,description,images on public.products
for each row execute function public.sync_beardy_product_landing_page();
