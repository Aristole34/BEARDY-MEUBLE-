import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import ProductCard from '@/components/product-card';
import StoreHeader from '@/components/store-header';

export const revalidate = 60;
type Props = { searchParams: Promise<{ category?: string; q?: string; sort?: string }> };

export default async function Boutique({ searchParams }: Props) {
  const params = await searchParams;
  const [{ data: categoryRows }, { data: rows }] = await Promise.all([
    supabase.from('categories').select('id,name,slug').eq('is_active', true).order('sort_order'),
    supabase.from('products').select('id,name,slug,price_dzd,images,short_description,is_featured,category_id,stock_quantity')
      .eq('is_active', true).eq('storefront_visible', true).not('price_dzd', 'is', null).gt('price_dzd', 0)
      .order('is_featured', { ascending: false }).order('created_at', { ascending: false }).limit(100),
  ]);

  const categories = categoryRows || [];
  const active = categories.find((category) => category.slug === params.category);
  const q = (params.q || '').trim().toLocaleLowerCase();
  const products = (rows || [])
    .filter((product) => (!params.category || product.category_id === active?.id)
      && (!q || [product.name, product.short_description].some((value) => (value || '').toLocaleLowerCase().includes(q))))
    .map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      price: Number(product.price_dzd),
      image: product.images?.[0] || '',
      description: product.short_description || '',
      stock: Number(product.stock_quantity || 0),
      featured: Boolean(product.is_featured),
      demo: false,
    }));

  if (params.sort === 'price-asc') products.sort((a, b) => a.price - b.price);
  if (params.sort === 'price-desc') products.sort((a, b) => b.price - a.price);

  return <main className="bw-catalog shell">
    <StoreHeader />
    <div className="bw-breadcrumb"><Link href="/">Accueil</Link> / Boutique</div>
    <div className="bw-catalog-head">
      <div><p className="eyebrow">MP PROFESSIONNEL MEUBLES · COLLECTIONS</p><h1>{active?.name || 'La boutique'}</h1><p>Découvrez les pièces disponibles et trouvez le meuble qui correspond à votre espace.</p></div>
      <span>{products.length} produit(s)</span>
    </div>
    <form className="bw-catalog-tools" action="/boutique">
      <input className="field" type="search" name="q" placeholder="Rechercher un meuble…" defaultValue={params.q || ''} />
      <select className="field" name="sort" defaultValue={params.sort || 'recent'}>
        <option value="recent">Plus récents</option><option value="price-asc">Prix croissant</option><option value="price-desc">Prix décroissant</option>
      </select>
      <button className="btn small">Rechercher</button>
    </form>
    <div className="bw-catalog-chips">
      <Link className={!params.category ? 'active' : ''} href="/boutique">Tout voir</Link>
      {categories.map((category) => <Link className={params.category === category.slug ? 'active' : ''} key={category.id} href={'/boutique?category=' + encodeURIComponent(category.slug)}>{category.name}</Link>)}
    </div>
    {products.length
      ? <div className="bw-products-grid">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
      : <div className="bw-empty"><h2>Aucun produit trouvé.</h2><p>Les produits publiés avec un prix défini apparaîtront ici.</p><Link className="btn light" href="/boutique">Réinitialiser les filtres</Link></div>}
  </main>;
}
