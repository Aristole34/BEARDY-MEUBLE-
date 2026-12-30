import { supabase } from '@/lib/supabase';
import EditorialHome from '@/components/editorial-home';

export const revalidate = 60;

const demoPhotos = [
  'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1598300056393-4aac492f4344?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=85',
];

const fallbackCategories = [
  { id: 'demo-salons', name: 'Salons', slug: 'salons' },
  { id: 'demo-chambres', name: 'Chambres', slug: 'chambres' },
  { id: 'demo-bureaux', name: 'Bureaux', slug: 'bureaux' },
  { id: 'demo-rangements', name: 'Rangements', slug: 'rangements' },
  { id: 'demo-tables', name: 'Tables', slug: 'tables' },
];

export default async function Home() {
  const [{ data: categoryRows }, { data: rows }] = await Promise.all([
    supabase.from('categories').select('id,name,slug').eq('is_active', true).order('sort_order'),
    supabase.from('products').select('id,name,slug,price_dzd,images,short_description,is_featured,category_id,stock_quantity').eq('is_active', true).order('created_at', { ascending: false }).limit(100),
  ]);

  const categories = categoryRows?.length ? categoryRows : fallbackCategories;
  const categoryById = new Map(categories.map((category) => [category.id, category.name]));
  const liveProducts = (rows || []).map((product) => ({
    slug: product.slug,
    name: product.name,
    category: categoryById.get(product.category_id) || 'Mobilier',
    price: Number(product.price_dzd || 0),
    image: product.images?.[0] || '',
    featured: Boolean(product.is_featured),
  }));

  // Visual-only demo entries: one sample product per active category.
  // They are not written to Supabase and are clearly labelled as demos.
  const demoProducts = categories.map((category, index) => ({
    slug: 'demo-' + category.slug,
    name: 'Démo · ' + category.name,
    category: category.name,
    price: 45000 + index * 7500,
    image: demoPhotos[index % demoPhotos.length],
    featured: index === 0,
  }));

  const products = [...liveProducts, ...demoProducts];
  return <main className="bm-site"><EditorialHome products={products} /></main>;
}
