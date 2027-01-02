import type { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabase';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://beardy-wood.vercel.app';
  const [{ data: products }, { data: landingPages }] = await Promise.all([
    supabase.from('products').select('slug,updated_at').eq('is_active', true).eq('storefront_visible', true).gt('price_dzd', 0),
    supabase.from('landing_pages').select('slug,updated_at').eq('status', 'published')
  ]);
  return [
    { url: base, changeFrequency: 'daily', priority: 1 },
    { url: base + '/boutique', changeFrequency: 'daily', priority: 0.9 },
    ...(products || []).map((product) => ({
      url: base + '/p/' + product.slug,
      lastModified: product.updated_at ? new Date(product.updated_at) : new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.8
    })),
    ...(landingPages || []).map((page) => ({
      url: base + '/l/' + page.slug,
      lastModified: page.updated_at ? new Date(page.updated_at) : new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.9
    }))
  ];
}
