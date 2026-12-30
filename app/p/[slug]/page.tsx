import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import OrderForm from './order-form';
import AddToCartButton from '@/components/add-to-cart-button';

type Props = { params: Promise<{ slug: string }> };

async function getProduct(slug: string) {
  const { data } = await supabase.from('products')
    .select('id,name,slug,price_dzd,images,description,short_description,specifications,stock_quantity,category_id')
    .eq('slug', slug).eq('is_active', true).eq('storefront_visible', true).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: 'Produit introuvable | BEARDY MEUBLE' };
  return {
    title: product.name + ' | BEARDY MEUBLE',
    description: product.short_description || product.description?.slice(0, 155) || 'Découvrez ce produit chez BEARDY MEUBLE.',
    openGraph: { title: product.name + ' | BEARDY MEUBLE', images: product.images?.[0] ? [product.images[0]] : [] },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const images = (product.images || []).filter((image: string) => typeof image === 'string' && image.trim());
  const specs = product.specifications && typeof product.specifications === 'object'
    ? Object.entries(product.specifications as Record<string, unknown>).filter(([, value]) => typeof value === 'string' || typeof value === 'number')
    : [];

  return <main className="bw-product-page">
    <div className="announcement">BEARDY MEUBLE</div>
    <header className="bw-header shell">
      <Link className="bw-brand" href="/">BEARDY <span>MEUBLE</span></Link>
      <nav className="bw-nav"><Link href="/boutique">La boutique</Link><Link href="/favoris">Favoris</Link><Link href="/panier">Panier ↗</Link></nav>
    </header>
    <div className="bw-catalog shell">
      <div className="bw-breadcrumb"><Link href="/">Accueil</Link> / <Link href="/boutique">Boutique</Link> / {product.name}</div>
      <section className="bw-detail">
        <div className="bw-detail-gallery">
          {images.length
            ? <><div className="bw-detail-main"><img src={images[0]} alt={product.name} /></div>
              {images.slice(1, 5).map((image: string, index: number) => <div className="bw-detail-thumb" key={image + index}><img src={image} alt={product.name + ' — vue ' + (index + 2)} loading="lazy" /></div>)}</>
            : <div className="bw-detail-main bw-no-product-image" role="img" aria-label="Aucune photo fournie pour ce produit">Photo non disponible</div>}
        </div>
        <div className="bw-detail-copy">
          <p className="eyebrow">BEARDY MEUBLE</p>
          <h1>{product.name}</h1>
          {Number(product.price_dzd) > 0 ? <div className="bw-detail-price">{Number(product.price_dzd).toLocaleString('fr-DZ')} DA</div> : null}
          {product.short_description ? <p>{product.short_description}</p> : null}
          {product.description ? <p>{product.description}</p> : null}
          {specs.length ? <div className="spec-list">{specs.map(([key, value]) => <span className="spec-pill" key={key}>{key}: {String(value)}</span>)}</div> : null}
          <div className="bw-detail-actions"><AddToCartButton slug={product.slug} /><Link className="btn" href="/panier">Voir le panier ↗</Link></div>
          {Number(product.price_dzd) > 0 ? <OrderForm productId={product.id} productName={product.name} price={Number(product.price_dzd)} /> : <p className="notice">Contactez-nous pour connaître le prix de ce produit.</p>}
        </div>
      </section>
    </div>
    <footer className="bw-footer"><div className="shell bw-footer-inner"><Link className="bw-brand" href="/">BEARDY <span>MEUBLE</span></Link><span>BEARDY MEUBLE</span><Link href="/boutique">Retour à la boutique ↗</Link></div></footer>
  </main>;
}
