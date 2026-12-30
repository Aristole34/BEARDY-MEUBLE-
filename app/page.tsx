import { supabase } from '@/lib/supabase';
import EditorialHome from '@/components/editorial-home';
import { demoProducts } from '@/lib/demo-products';

export const revalidate = 60;

export default async function Home() {
  const [{ data: categoryRows }, { data: rows }] = await Promise.all([
    supabase.from('categories').select('id,name,slug').eq('is_active', true).order('sort_order'),
    supabase.from('products').select('id,name,slug,price_dzd,images,short_description,is_featured,category_id,stock_quantity').eq('is_active', true).order('created_at', { ascending: false }).limit(100),
  ]);
  const categories = categoryRows?.length ? categoryRows : demoProducts.map((p) => ({ id: p.id, name: p.category, slug: p.slug.replace(/^demo-/, '') }));
  const categoryById = new Map(categories.map((category) => [category.id, category.name]));
  const liveProducts = (rows || []).map((product) => ({
    slug: product.slug, name: product.name, category: categoryById.get(product.category_id) || 'Mobilier',
    price: Number(product.price_dzd || 0), image: product.images?.[0] || '', featured: Boolean(product.is_featured), demo: false,
  }));
  // Visual preview only; demo entries are never sent to the order API or stored in Supabase.
  return <main className="bm-site"><EditorialHome products={[...liveProducts, ...demoProducts]} /></main>;
}
