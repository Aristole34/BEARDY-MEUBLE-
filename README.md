# Beardy Wood

Next.js 15 furniture storefront for Algeria, connected to the existing Supabase project.

## Stack

- Next.js App Router
- React 19 / TypeScript
- Supabase Auth + Postgres + Row Level Security
- Vercel deployment

## Environment variables

Set these in Vercel for Production, Preview and Development:

- \`NEXT_PUBLIC_SUPABASE_URL\`
- \`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY\`

The public storefront uses the publishable key with RLS. Order submission calls the validated \`create_store_order\` Postgres RPC, which calculates prices and confirmed delivery tariffs on the database side. The application does **not** require a Supabase service-role key in Vercel for this flow. Never expose a service-role key in browser code or a \`NEXT_PUBLIC_\` variable.

## Local development

\`\`\`bash
npm install
npm run dev
\`\`\`

## Main routes

- \`/\` — storefront, categories and search
- \`/p/[slug]\` — individual product landing page and order form
- \`/admin\` — protected administration dashboard

## Admin access

Sign in through Supabase Auth. Access is granted only to accounts present in \`public.admin_users\`; database policies enforce admin permissions. Do not add default passwords or hard-code credentials.

## Orders

The order API calls the existing \`public.create_store_order\` RPC with the product ID and quantity. The database re-reads the active product price and confirmed DHD rate, calculates totals, and creates the order and order items. Delivery rates that are not confirmed remain unavailable at checkout.

## Deployment

Vercel project: \`beardy-wood\`. Deploy the \`main\` branch to Preview/Staging first, verify the build and checkout, then promote a verified build to Production.
