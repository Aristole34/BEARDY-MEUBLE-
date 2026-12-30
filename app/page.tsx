import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import ProductCard from '@/components/product-card';

export const revalidate = 60;

export default async function Home() {
  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase.from('categories').select('id,name,slug').eq('is_active', true).order('sort_order'),
    supabase.from('products').select('id,name,slug,price_dzd,images,short_description,is_featured,category_id,stock_quantity').eq('is_active', true).order('created_at', { ascending: false }).limit(60)
  ]);
  const all = products || [];
  const featured = all.filter((p) => p.is_featured);
  const picks = (featured.length ? featured : all).slice(0, 6);
  const money = (value: number) => Number(value || 0).toLocaleString('fr-DZ') + ' DA';

  return <main className="bw-home">
    <div className="announcement">BEARDY MEUBLE · MOBILIER CONTEMPORAIN · LIVRAISON EN ALGÉRIE</div>
    <header className="bw-header shell">
      <Link className="bw-brand" href="/" aria-label="Beardy Meuble, accueil">BEARDY <span>MEUBLE</span></Link>
      <nav className="bw-nav" aria-label="Navigation principale">
        <Link href="/boutique">La boutique</Link><a href="#collections">Collections</a><a href="#univers">Notre univers</a><Link href="/admin">Espace pro</Link>
      </nav>
      <div className="bw-header-actions"><Link href="/boutique" aria-label="Rechercher">⌕</Link><Link href="/favoris" aria-label="Favoris">♡</Link><Link className="bw-cart-link" href="/panier">Panier <span>↗</span></Link></div>
    </header>

    <section className="bw-hero shell">
      <div className="bw-hero-copy">
        <p className="eyebrow">BEARDY MEUBLE · ALGÉRIE</p>
        <h1>Le mobilier qui donne du caractère à votre intérieur.</h1>
        <p>Des lignes équilibrées, des matières chaleureuses et des pièces pensées pour accompagner votre quotidien.</p>
        <div className="bw-hero-actions"><Link className="btn" href="/boutique">Découvrir la collection <span>↗</span></Link><Link className="bw-text-link" href="#univers">Notre univers <span>↓</span></Link></div>
        <div className="bw-hero-note"><span>01</span> DESIGN · CONFORT · FONCTIONNALITÉ</div>
      </div>
      <div className="bw-hero-visual">
        <img src={all[0]?.images?.[0] || "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=90"} alt="Salon contemporain aux matières naturelles" />
        <div className="bw-hero-caption"><span>BEARDY COLLECTION</span><b>Des espaces à vivre.</b></div>
        <span className="bw-hero-index">ÉDITION 2026 / 01</span>
      </div>
    </section>

    <section className="bw-service-row shell" aria-label="Nos engagements">
      <div><span>01</span><b>Une sélection soignée</b><small>Des pièces choisies avec attention.</small></div>
      <div><span>02</span><b>Commande accompagnée</b><small>Notre équipe confirme chaque demande.</small></div>
      <div><span>03</span><b>Livraison en Algérie</b><small>Selon les tarifs et zones disponibles.</small></div>
    </section>

    <section className="bw-section shell" id="collections">
      <div className="bw-section-heading"><div><p className="eyebrow">EXPLORER NOS UNIVERS</p><h2>Choisir par collection.</h2></div><Link href="/boutique">Toute la boutique <span>↗</span></Link></div>
      <div className="bw-category-grid">
        {(categories || []).slice(0, 4).map((category, index) => {
          const product = all.find((p) => p.category_id === category.id);
          const image = product?.images?.[0] || 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=85';
          return <Link className="bw-category-card" href={'/boutique?category=' + encodeURIComponent(category.slug)} key={category.id}>
            <div className="bw-category-image"><img src={image} alt={category.name} loading="lazy"/><span>0{index + 1}</span></div>
            <div><h3>{category.name}</h3><span>Explorer ↗</span></div>
          </Link>;
        })}
        {(!categories || categories.length === 0) ? <div className="bw-category-empty">Les collections seront bientôt disponibles.</div> : null}
      </div>
    </section>

    <section className="bw-section bw-products-section">
      <div className="shell">
        <div className="bw-section-heading"><div><p className="eyebrow">SÉLECTION BEARDY</p><h2>Les pièces à découvrir.</h2></div><Link href="/boutique">Voir tout le catalogue <span>↗</span></Link></div>
        {picks.length ? <div className="bw-products-grid">{picks.map((product) => <ProductCard key={product.id} product={{id:product.id,name:product.name,slug:product.slug,price:Number(product.price_dzd||0),image:product.images?.[0]||'',description:product.short_description||'',stock:Number(product.stock_quantity||0)}}/>)}</div> : <div className="bw-empty"><p className="eyebrow">BIENTÔT</p><h3>Notre sélection prend forme.</h3><p>Les nouveautés seront affichées ici dès leur publication.</p><Link className="btn light" href="/admin">Gérer le catalogue</Link></div>}
      </div>
    </section>

    <section className="bw-story shell" id="univers">
      <div className="bw-story-image"><img src={all[1]?.images?.[0] || all[0]?.images?.[0] || "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=90"} alt="Intérieur contemporain aux matières naturelles" loading="lazy"/></div>
      <div className="bw-story-copy"><p className="eyebrow">L'UNIVERS BEARDY MEUBLE</p><h2>Le beau se ressent dans chaque détail.</h2><p>Nous croyons qu'un meuble doit trouver naturellement sa place : une silhouette juste, une finition soignée et une vraie attention portée à l'usage.</p><p>Découvrez les pièces disponibles, comparez les détails et envoyez votre demande. Notre équipe vous accompagne jusqu'à la confirmation de votre commande.</p><Link className="btn light" href="/boutique">Explorer les pièces <span>↗</span></Link></div>
    </section>

    <section className="bw-final-cta shell"><p className="eyebrow">VOTRE INTÉRIEUR, VOTRE SIGNATURE</p><h2>Prêt à trouver votre prochaine pièce ?</h2><p>Parcourez la collection et commandez simplement en ligne.</p><Link className="btn" href="/boutique">Voir la boutique <span>↗</span></Link></section>

    <footer className="bw-footer"><div className="shell bw-footer-inner"><div><Link className="bw-brand" href="/">BEARDY <span>MEUBLE</span></Link><p>Mobilier contemporain · Algérie</p></div><div className="bw-footer-links"><Link href="/boutique">Boutique</Link><Link href="/panier">Panier</Link><Link href="/admin">Administration</Link></div><small>© {new Date().getFullYear()} BEARDY MEUBLE · Tous droits réservés.</small></div></footer>
  </main>;
}
