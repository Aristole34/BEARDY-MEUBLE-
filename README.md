# BEARDY MEUBLE

Mobile-first furniture commerce application for Algeria. The storefront keeps BEARDY's warm beige, sand, walnut and taupe identity; the DARIS reference is used for interaction structure only, not its brand assets or colors.

## Current implementation

- Next.js App Router, React 19 and TypeScript.
- Supabase Auth, Postgres and Row Level Security.
- Storefront homepage, catalogue, product details, cart, favorites and guest cash-on-delivery order flow.
- Product landing pages at `/l/[slug]`, with automatic creation and synchronization from product records.
- Admin dashboard for products, categories, orders, delivery rates and landing pages.
- Products are hidden from the public storefront until an administrator confirms their data using **“Données vérifiées · afficher dans la boutique”**.
- Order API validates Algerian mobile numbers (05/06/07 + 8 digits), uses a honeypot field, stores UTM parameters and accepts an idempotency key to prevent duplicate submissions.
- Server-side order totals and delivery fees are calculated in Supabase; client totals are only previews.

## Required environment variables

Copy `.env.example` to `.env.local` and set your own Supabase project URL and publishable key.

Never expose a Supabase service-role key in client code or any `NEXT_PUBLIC_*` variable.

## Local development

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
```

## Supabase

The BEARDY environment uses the isolated `nova-furniture` Supabase project. Do not apply BEARDY migrations to DARIS.

Migrations are in `supabase/migrations/`. The database currently contains seeded catalogue/reference records; they remain unpublished until verified. Confirm real product names, prices, images, inventory, and delivery tariffs in the admin panel before making them visible.

## Vercel deployment

- Vercel project: `beardy-wood`.
- Working branch: `feature/daris-storefront-parity`.
- Test the preview deployment and complete the order-flow acceptance checks before promoting any commit to production.
- The current preview is not a production release. Do not promote it until business data, admin access, delivery tariffs, contact details, and end-to-end order tests are confirmed.

## Remaining production checks

- Confirm the real product catalogue and publish only verified products.
- Verify the current wilaya/commune source and all home/stop-desk delivery tariffs.
- Complete the full Arabic/French RTL experience, advanced landing-page section editor, banner management, image uploads, pixel integrations, and rate limiting.
- Run real end-to-end order tests and mobile accessibility/performance checks.
