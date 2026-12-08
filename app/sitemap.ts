import type { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabase';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = 'https://beardy-wood.vercel.app';
  const { data } = await supabase.from('products').select('slug,updated_at').eq('is_active', true);
  return [
    { url: base, changeFrequency: 'daily', priority: 1 },
    ...(data || []).map((product) => ({
      url: base + '/p/' + product.slug,
      lastModified: product.updated_at ? new Date(product.updated_at) : new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.8
    }))
  ];
}
