# BEARDY MEUBLE

Next.js 15 furniture storefront and administration for Algeria. The storefront follows the premium editorial structure of DARIS Mobilier while retaining BEARDY's original warm beige, sand, walnut and taupe palette.

## Storefront
- Editorial homepage with hero, service strip, collections, featured products, brand story and final CTA.
- Full catalogue at /boutique with category filters, search and price sorting.
- Product pages at /p/[slug] with product details, specifications, order form and cart action.
- Favorites at /favoris and cart / checkout at /panier.
- Guest checkout, cash on delivery and delivery fees only from confirmed active rates.
- Product-level landing pages and campaign attribution are retained.

## Administration
- Supabase Auth-protected dashboard and admin_users authorization.
- Product management: add, edit, publish/hide, stock, images, featured products and shareable product links.
- Categories, orders, delivery rates, customers inferred from orders, analytics and landing-page builder.
- Order totals are validated by the existing Supabase RPC; never rely on browser-calculated totals.

## Stack and configuration
- Next.js App Router, React 19, TypeScript.
- Supabase Auth + Postgres + Row Level Security.
- Vercel project: beardy-wood.
- Required environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
- Never expose a service-role key in client code or NEXT_PUBLIC variables.

## Local development
```bash
npm install
npm run dev
```

## Deployment
Preview deployments should be tested before merging to main. Production project currently uses the existing BEARDY Supabase configuration. Confirm real product data, delivery rates, contact details and order flow before promoting a release.
