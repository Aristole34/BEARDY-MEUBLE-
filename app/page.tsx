import { supabase } from '@/lib/supabase';
import EditorialHome from '@/components/editorial-home';

export const revalidate = 60;

export default async function Home() {
  const { data: rows } = await supabase
    .from('products')
    .select('id,name,slug,price_dzd,images,short_description,is_featured,category_id,stock_quantity')
    .eq('is_active', true)
    .eq('storefront_visible', true)
    .not('price_dzd', 'is', null)
    .gt('price_dzd', 0)
    .order('created_at', { ascending: false })
    .limit(100);

  const categoryIds = [...new Set((rows || []).map((product) => product.category_id).filter((id): id is string => Boolean(id)))];
  const { data: categoryRows } = categoryIds.length
    ? await supabase.from('categories').select('id,name').in('id', categoryIds).eq('is_active', true)
    : { data: [] as { id: string; name: string }[] };
  const categoryById = new Map((categoryRows || []).map((category) => [category.id, category.name]));

  const products = (rows || []).map((product) => ({
    slug: product.slug,
    name: product.name,
    category: (product.category_id ? categoryById.get(product.category_id) : '') || '',
    price: Number(product.price_dzd),
    image: product.images?.[0] || '',
    featured: Boolean(product.is_featured),
    demo: false,
  }));

  return <main className="bm-site"><EditorialHome products={products} /></main>;
}
