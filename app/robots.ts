import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/panier', '/checkout', '/favoris', '/profile', '/orders', '/api/'] },
    sitemap: (process.env.NEXT_PUBLIC_SITE_URL || 'https://beardy-wood.vercel.app') + '/sitemap.xml'
  };
}
