import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export const revalidate = 60;

type HomeProps = { searchParams: Promise<{ category?: string; q?: string }> };

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const [{ data: categories }, { data: allProducts }] = await Promise.all([
    supabase.from('categories').select('id,name,slug').eq('is_active', true).order('sort_order'),
    supabase.from('products').select('id,name,slug,price_dzd,images,short_description,is_featured,category_id').eq('is_active', true).order('created_at', { ascending: false }).limit(60)
  ]);
  const activeCategory = categories?.find((category) => category.slug === params.category);
  const query = (params.q || '').trim().toLocaleLowerCase();
  const products = (allProducts || []).filter((product) => {
    const categoryMatch = !params.category || product.category_id === activeCategory?.id;
    const searchMatch = !query || [product.name, product.short_description].some((value) => (value || '').toLocaleLowerCase().includes(query));
    return categoryMatch && searchMatch;
  });
  const featured = products.filter((product) => product.is_featured);
  const collection = !params.category && !query ? [...featured, ...products.filter((product) => !product.is_featured)] : products;

  return <main className="shell">
    <div className="announcement">BEARDY WOOD · MOBILIER & OBJETS POUR VIVRE MIEUX</div>
    <header className="topbar">
      <Link className="brand" href="/">BEARDY WOOD</Link>
      <nav className="nav" aria-label="Navigation principale">
        <a href="#collection">La collection</a>
        <a href="#maison">Notre univers</a>
        <Link href="/admin">Administration</Link>
      </nav>
    </header>

    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow">L’art de vivre, simplement</div>
        <h1>Des pièces qui donnent une âme à votre espace.</h1>
        <p>Une sélection de mobilier et de décoration aux lignes intemporelles, pensée pour les intérieurs d’aujourd’hui. Des matières chaleureuses, des formes justes et des pièces faites pour durer.</p>
        <a className="btn" href="#collection">Découvrir la collection <span aria-hidden="true">↗</span></a>
      </div>
      <div className="hero-img">
        <img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=88" alt="Salon contemporain aux matières naturelles" />
        <div className="hero-caption">Matières naturelles · Lignes essentielles</div>
      </div>
    </section>

    <section id="collection" className="section">
      <div className="section-head">
        <div><div className="eyebrow">Sélection Beardy Wood</div><h2>{activeCategory?.name || (query ? 'Résultats de recherche' : 'La collection')}</h2></div>
        <p>{products.length} pièce{products.length === 1 ? '' : 's'} à découvrir</p>
      </div>
      <div className="category-strip">
        <Link className={!params.category ? 'chip active' : 'chip'} href="/#collection">Tout voir</Link>
        {(categories || []).map((category) => <Link key={category.id} className={params.category === category.slug ? 'chip active' : 'chip'} href={'/?category=' + encodeURIComponent(category.slug) + '#collection'}>{category.name}</Link>)}
      </div>
      <form className="search-form" action="/" method="get">
        {params.category && <input type="hidden" name="category" value={params.category} />}
        <input className="field" type="search" name="q" placeholder="Rechercher un meuble…" defaultValue={params.q || ''} aria-label="Rechercher un produit" />
        <button className="btn small" type="submit">Rechercher</button>
      </form>
      <div style={{height:22}} />
      {collection.length ? <div className="grid-products">
        {collection.map((product) => <Link className="product-card" key={product.id} href={'/p/' + product.slug}>
          <div className="product-img">
            <img src={product.images?.[0] || 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=85'} alt={product.name} loading="lazy" />
            {product.is_featured && <span className="product-tag">Sélection</span>}
          </div>
          <div className="product-info">
            <div className="product-meta"><h3>{product.name}</h3><span aria-hidden="true">↗</span></div>
            <div className="muted">{product.short_description || 'Design contemporain · Beardy Wood'}</div>
            <div className="price">{Number(product.price_dzd || 0).toLocaleString('fr-FR')} DA</div>
          </div>
        </Link>)}
      </div> : <div className="empty-state">Aucun produit ne correspond à cette sélection pour le moment. Découvrez toute la collection.</div>}
    </section>

    <section id="maison" className="story-band">
      <div><div className="eyebrow">L’univers Beardy Wood</div><h2>Le beau, dans les détails.</h2><p>Des meubles choisis pour leur équilibre entre esthétique et usage. Explorez les pièces, consultez leurs détails et envoyez votre demande en quelques instants.</p></div>
      <a className="btn light" href="#collection">Explorer les pièces</a>
    </section>

    <footer className="footer"><span>© {new Date().getFullYear()} BEARDY WOOD</span><span>Mobilier & décoration · Algérie</span><Link href="/admin">Espace administration</Link></footer>
  </main>;
}
