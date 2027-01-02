import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import OrderForm from '@/app/p/[slug]/order-form';
import LandingTracker from './tracker';
import LandingCTA from './cta';
import LandingGallery from './gallery';

type Props = { params: Promise<{ slug: string }> };
type Product = {
  id: string; name: string; slug: string; price_dzd: number | null;
  images: string[] | null; is_active: boolean; storefront_visible: boolean; short_description: string | null;
  description: string | null; specifications: Record<string, unknown> | null;
};
async function getPage(slug: string) {
  const { data } = await supabase.from('landing_pages')
    .select('id,slug,status,headline,subheadline,body,cta_text,hero_image_url,accent_color,background_color,layout_style,show_price,show_delivery_note,products!inner(id,name,slug,price_dzd,images,is_active,storefront_visible,short_description,description,specifications)')
    .eq('slug', slug).eq('status', 'published').maybeSingle();
  return data;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; const page = await getPage(slug);
  if (!page) return { title: 'Page introuvable | MP PROFESSIONNEL MEUBLES' };
  const product = page.products as unknown as Product;
  const title = page.headline || product.name;
  const description = page.subheadline || product.short_description || 'Découvrez ce meuble chez MP PROFESSIONNEL MEUBLES.';
  const image = page.hero_image_url || product.images?.[0];
  return { title: title + ' | MP PROFESSIONNEL MEUBLES', description, openGraph: { title, description, images: image ? [image] : [] } };
}
const money = (value: number) => new Intl.NumberFormat('fr-DZ', { maximumFractionDigits: 0 }).format(value) + ' DA';
export default async function LandingPage({ params }: Props) {
  const { slug } = await params; const page = await getPage(slug); if (!page) notFound();
  const product = page.products as unknown as Product;
  if (!product?.is_active || !product?.storefront_visible) notFound();
  const images = [...new Set([page.hero_image_url, ...(product.images || [])].filter((x): x is string => Boolean(x && x.trim())))];
  const specs = product.specifications && typeof product.specifications === 'object'
    ? Object.entries(product.specifications).filter(([, value]) => (typeof value === 'string' || typeof value === 'number') && String(value).trim())
    : [];
  const accent = page.accent_color || '#50634e';
  const background = page.background_color || '#f5f2eb';
  const headline = page.headline || product.name;
  const subheadline = page.subheadline || product.short_description || 'Découvrez les détails de ce modèle et demandez votre commande en quelques instants.';
  const body = page.body || product.description || '';
  return <main className="dz-landing" style={{ '--dz-accent': accent, '--dz-paper': background } as CSSProperties}>
    <LandingTracker pageId={page.id} />
    <header className="dz-lp-header"><Link href="/" className="dz-lp-brand">MP <span>PROFESSIONNEL MEUBLES</span></Link><span>Mobilier · Algérie</span><Link className="dz-lp-header-link" href="/boutique">Toute la boutique ↗</Link></header>
    <section className="dz-lp-hero">
      <div className="dz-lp-copy">
        <span className="dz-lp-kicker">SÉLECTION MP PROFESSIONNEL MEUBLES</span>
        <h1>{headline}</h1>
        <p className="dz-lp-subtitle">{subheadline}</p>
        {page.show_price && Number(product.price_dzd) > 0 ? <div className="dz-lp-price">{money(Number(product.price_dzd))}<small>Prix affiché</small></div> : null}
        <div className="dz-lp-actions"><LandingCTA pageId={page.id} label={page.cta_text || 'Commander maintenant'} accent={accent}/><a className="dz-lp-secondary" href="#details">Voir les détails <span>↓</span></a></div>
        <div className="dz-lp-local"><span>🇩🇿</span><span>Commande en Algérie</span><i/> <span>Formulaire rapide</span></div>
      </div>
      <LandingGallery images={images} productName={product.name}/>
    </section>
    <section className="dz-lp-details" id="details">
      <div className="dz-lp-section-intro"><span className="dz-lp-kicker">LE PRODUIT</span><h2>Les détails qui comptent.</h2>{body ? <p>{body}</p> : <p>Retrouvez les informations disponibles sur ce modèle avant de passer votre commande.</p>}</div>
      {specs.length ? <div className="dz-lp-specs">{specs.map(([key, value]) => <div className="dz-lp-spec" key={key}><span>{key.replace(/[_-]/g, ' ')}</span><strong>{String(value)}</strong></div>)}</div> : null}
      <div className="dz-lp-info-cards"><article><span>01</span><h3>Choisissez votre modèle</h3><p>Consultez les photos et les informations affichées sur cette page.</p></article><article><span>02</span><h3>Envoyez votre demande</h3><p>Indiquez votre téléphone et votre adresse de livraison en Algérie.</p></article><article><span>03</span><h3>Confirmez les détails</h3><p>Notre équipe vous contacte pour confirmer la commande et les frais applicables.</p></article></div>
    </section>
    <section className="dz-lp-order" id="order"><div className="dz-lp-order-inner"><div className="dz-lp-order-heading"><span className="dz-lp-kicker">MP PROFESSIONNEL MEUBLES · ALGÉRIE</span><h2>اطلب منتجك الآن</h2><p>أدخل معلوماتك، وسنتواصل معك لتأكيد الطلب وتفاصيل التوصيل.</p><div className="dz-lp-order-product">{images[0] ? <img src={images[0]} alt={product.name}/> : null}<div><strong>{product.name}</strong>{page.show_price && Number(product.price_dzd) > 0 ? <span>{money(Number(product.price_dzd))}</span> : null}</div></div></div>{Number(product.price_dzd) > 0 ? <OrderForm productId={product.id} productName={product.name} price={Number(product.price_dzd)} landingPageId={page.id} hidePrice={!page.show_price}/> : <p className="notice">Contactez-nous pour connaître le prix de ce produit.</p>}</div></section>
    <footer className="dz-lp-footer"><Link href="/" className="dz-lp-brand">MP <span>PROFESSIONNEL MEUBLES</span></Link><span>Mobilier contemporain · Algérie</span><Link href="/boutique">Découvrir la boutique ↗</Link></footer>
    <a className="dz-lp-sticky" href="#order"><span>اطلب الآن</span><strong>{page.show_price && Number(product.price_dzd) > 0 ? money(Number(product.price_dzd)) : 'Commander'}</strong><b>↗</b></a>
  </main>;
}
