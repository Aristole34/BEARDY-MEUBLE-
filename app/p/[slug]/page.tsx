import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import OrderForm from './order-form';

type Props = { params: Promise<{ slug: string }> };

async function getProduct(slug: string) {
  const { data } = await supabase.from('products').select('id,name,slug,price_dzd,compare_at_price_dzd,images,description,short_description,specifications,stock_quantity,category_id').eq('slug', slug).eq('is_active', true).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: 'Produit introuvable | Beardy Wood' };
  return {
    title: product.name + ' | Beardy Wood',
    description: product.short_description || product.description?.slice(0, 155) || 'Découvrez ' + product.name + ' chez Beardy Wood.',
    openGraph: { title: product.name + ' | Beardy Wood', description: product.short_description || 'Découvrez notre collection.', images: product.images?.[0] ? [product.images[0]] : [] }
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const images = (product.images || []).filter((image: string) => typeof image === 'string' && image.trim());
  const specs = product.specifications && typeof product.specifications === 'object' ? Object.entries(product.specifications as Record<string, unknown>).filter(([, value]) => typeof value === 'string' || typeof value === 'number') : [];

  return <main className="shell">
    <div className="announcement">BEARDY WOOD · COMMANDE EN LIGNE · PAIEMENT À LA LIVRAISON</div>
    <header className="topbar"><Link className="brand" href="/">BEARDY WOOD</Link><nav className="nav"><Link href="/#collection">← Retour à la collection</Link></nav></header>
    <nav className="muted" aria-label="Fil d’Ariane" style={{paddingTop:20}}><Link href="/">Accueil</Link> / <span>{product.name}</span></nav>
    <section className="detail">
      <div className="detail-gallery">
        <div className="detail-img"><img src={images[0] || 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1400&q=88'} alt={product.name} /></div>
        {images.slice(1, 3).map((image: string, index: number) => <div className="gallery-thumb" key={image + index}><img src={image} alt={product.name + ' — vue ' + (index + 2)} loading="lazy" /></div>)}
      </div>
      <div className="detail-copy">
        <div className="eyebrow">BEARDY WOOD · PIÈCE DE COLLECTION</div>
        <h1>{product.name}</h1>
        <div className="detail-price">{Number(product.price_dzd || 0).toLocaleString('fr-FR')} DA</div>
        {product.short_description && <p>{product.short_description}</p>}
        <p>{product.description || 'Une pièce sélectionnée pour son design, son confort et sa fonctionnalité. Contactez notre équipe pour toute question sur les dimensions ou les finitions.'}</p>
        {specs.length > 0 && <div className="spec-list">{specs.map(([key, value]) => <span className="spec-pill" key={key}>{key}: {String(value)}</span>)}</div>}
        <div className="notice">La disponibilité et les frais de livraison sont confirmés selon votre wilaya avant validation finale.</div>
        <OrderForm productId={product.id} productName={product.name} price={Number(product.price_dzd || 0)} />
      </div>
    </section>
    <section className="story-band"><div><div className="eyebrow">Votre intérieur, votre style</div><h2>Une commande simple et accompagnée.</h2><p>Envoyez votre demande. Notre équipe vous contacte pour confirmer les détails et la livraison avant préparation.</p></div><Link className="btn light" href="/#collection">Voir d’autres pièces</Link></section>
    <footer className="footer"><span>© BEARDY WOOD</span><span>Commande avec paiement à la livraison</span></footer>
  </main>;
}
