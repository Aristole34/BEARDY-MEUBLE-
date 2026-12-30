"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUp, ArrowUpRight, Heart, Menu, ShoppingBag, X } from "lucide-react";

type Product = {
  slug: string;
  name: string;
  category: string;
  price: number;
  image: string;
  featured?: boolean;
  demo?: boolean;
};

type CartLine = { slug: string; quantity: number };

const money = (value: number) =>
  new Intl.NumberFormat("fr-DZ", { maximumFractionDigits: 0 }).format(value) + " DA";

function readCart(): CartLine[] {
  try {
    const value = JSON.parse(localStorage.getItem("beardy-cart") || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function ProductCard({ product }: { product: Product }) {
  const [favorite, setFavorite] = useState(false);
  const [added, setAdded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem("beardy-favorites") || "[]");
      setFavorite(Array.isArray(ids) && ids.includes(product.slug));
    } catch {}
  }, [product.slug]);

  function toggleFavorite() {
    let ids: string[] = [];
    try {
      const value = JSON.parse(localStorage.getItem("beardy-favorites") || "[]");
      if (Array.isArray(value)) ids = value;
    } catch {}
    const next = ids.includes(product.slug)
      ? ids.filter((id) => id !== product.slug)
      : [...ids, product.slug];
    localStorage.setItem("beardy-favorites", JSON.stringify(next));
    setFavorite(next.includes(product.slug));
    window.dispatchEvent(new Event("beardy-favorites-updated"));
  }

  function addToCart() {
    if (product.demo) return;
    const cart = readCart();
    const line = cart.find((item) => item.slug === product.slug);
    if (line) line.quantity = Math.min(20, line.quantity + 1);
    else cart.push({ slug: product.slug, quantity: 1 });
    localStorage.setItem("beardy-cart", JSON.stringify(cart));
    window.dispatchEvent(new Event("beardy-cart-updated"));
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  }

  return (
    <article className="mp-editorial-product mp-tilt-card" onPointerMove={(event) => { if (event.pointerType === "touch") return; const rect = event.currentTarget.getBoundingClientRect(); const x = (event.clientX - rect.left) / rect.width - .5; const y = (event.clientY - rect.top) / rect.height - .5; event.currentTarget.style.setProperty("--mp-tilt-x", `${(y * -4).toFixed(2)}deg`); event.currentTarget.style.setProperty("--mp-tilt-y", `${(x * 5).toFixed(2)}deg`); }} onPointerLeave={(event) => { event.currentTarget.style.setProperty("--mp-tilt-x", "0deg"); event.currentTarget.style.setProperty("--mp-tilt-y", "0deg"); }}>
      <div className="mp-editorial-product-media">
        <Link href={"/p/" + product.slug} aria-label={"Voir " + product.name}>
          {product.image && !imageFailed ? (
            <Image
              src={product.image}
              alt={product.name}
              fill
              sizes="(max-width: 680px) 76vw, (max-width: 1100px) 42vw, 22vw"
              unoptimized
              onError={() => setImageFailed(true)}
            />
          ) : (
            <span className="mp-editorial-image-fallback">MP</span>
          )}
        </Link>
        <button
          type="button"
          className={"mp-editorial-heart" + (favorite ? " is-active" : "")}
          onClick={toggleFavorite}
          aria-label={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
        >
          <Heart size={17} fill={favorite ? "currentColor" : "none"} />
        </button>
        {product.demo ? <span className="mp-demo-label">APERÇU</span> : null}
      </div>
      <div className="mp-editorial-product-meta">
        <div>
          <Link href={"/p/" + product.slug}><h3>{product.name}</h3></Link>
          <p>{product.category || "Mobilier contemporain"}</p>
        </div>
        <strong>{money(product.price)}</strong>
      </div>
      <div className="mp-editorial-product-actions">
        <Link href={"/p/" + product.slug}>Découvrir <ArrowUpRight size={14} /></Link>
        {!product.demo ? (
          <button type="button" className={"mp-add-button" + (added ? " is-added" : "")} onClick={addToCart}>{added ? "Ajouté ✓" : "Ajouter +"}</button>
        ) : (
          <span>Données de démonstration</span>
        )}
      </div>
    </article>
  );
}

function ImagePanel({ product, className = "" }: { product?: Product; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!product?.image || failed) {
    return <div className={"mp-editorial-image-fallback " + className}>MP</div>;
  }
  return (
    <div className={"mp-editorial-image-panel " + className}>
      <Image src={product.image} alt={product.name} fill sizes="(max-width: 680px) 90vw, 33vw" unoptimized onError={() => setFailed(true)} />
    </div>
  );
}

export default function EditorialHome({ products }: { products: Product[] }) {
  const [category, setCategory] = useState("Tout");
  const [cartCount, setCartCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrollDirection, setScrollDirection] = useState<"up" | "down">("down");
  const [showScrollCue, setShowScrollCue] = useState(false);
  const categories = useMemo(
    () => ["Tout", ...Array.from(new Set(products.map((item) => item.category).filter(Boolean)))],
    [products]
  );
  const filtered = useMemo(
    () => products.filter((item) => category === "Tout" || item.category === category),
    [products, category]
  );
  const featured = useMemo(() => {
    const preferred = products.filter((item) => item.featured && item.image);
    return (preferred.length ? preferred : products.filter((item) => item.image)).slice(0, 3);
  }, [products]);
  const collections = useMemo(() => {
    const result: Product[] = [];
    for (const product of products) {
      if (!result.some((item) => item.category === product.category)) result.push(product);
      if (result.length === 3) break;
    }
    return result.length ? result : products.slice(0, 3);
  }, [products]);
  const materials = [
    { name: "NOYER", note: "Veinage naturel profond", image: "https://images.rawpixel.com/image_800/cHJpdmF0ZS9sci9pbWFnZXMvd2Vic2l0ZS8yMDI1LTA5L3NyLWltYWdlLTEzMDgyMDI1LWV5NS1zLTg0NC5qcGc.jpg" },
    { name: "CHÊNE", note: "Grain naturel et chaleureux", image: "https://www.toupinconstruction.com/static/sitefiles/images/ash_1.png" },
    { name: "FRÊNE", note: "Veinage clair et linéaire", image: "https://img.leeknives.com/wp-content/uploads/2022/11/Ash-wood-cutting-board-appearance.jpg" },
    { name: "BOUCLÉ", note: "Tissage textile doux et texturé", image: "https://www.fabrichan.com/cdn/shop/files/beige-boucle-textured-alpaca-upholstery-fabric-farmhouse-boho-for-curtain-zoom-detail.webp?v=1757953105&width=1200" },
  ];
  const phone = (process.env.NEXT_PUBLIC_BEARDY_PHONE || "").replace(/[^0-9+]/g, "");

  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>(
      ".mp-editorial-hero-copy, .mp-editorial-hero-visual, .mp-scandi-banner-copy, .mp-scandi-banner-visual, .mp-editorial-about, .mp-section-heading, .mp-collection-card, .mp-material-card, .mp-editorial-product, .mp-interior-card, .mp-editorial-contact"
    );
    nodes.forEach((node, index) => {
      node.classList.add("mp-motion-reveal");
      node.style.setProperty("--mp-reveal-delay", `${Math.min(index % 4, 3) * 85}ms`);
    });
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("mp-motion-visible");
        } else {
          entry.target.classList.remove("mp-motion-visible");
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let previousY = window.scrollY;
    let lastProgress = -1;
    let ticking = false;
    const updateScroll = () => {
      const y = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(100, Math.max(0, (y / max) * 100));
      if (Math.abs(progress - lastProgress) >= 0.35 || progress === 0) {
        lastProgress = progress;
        setScrollProgress(progress);
      }
      if (Math.abs(y - previousY) > 5) setScrollDirection(y < previousY ? "up" : "down");
      setShowScrollCue(y > 520);
      previousY = y;
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(updateScroll);
        ticking = true;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    updateScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const refresh = () => setCartCount(readCart().reduce((sum, line) => sum + Number(line.quantity || 0), 0));
    refresh();
    window.addEventListener("beardy-cart-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("beardy-cart-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return (
    <div className="mp-editorial">
      <header className="mp-editorial-header">
        <Link href="/" className="mp-editorial-logo" aria-label="Meuble Professionnel, accueil">
          <span className="bw-wordmark">MP<small>PROFESSIONNEL MEUBLES</small></span>
        </Link>
        <nav className="mp-editorial-nav" aria-label="Navigation principale">
          <a href="#collections">Collections</a>
          <a href="#materials">Matériaux</a>
          <a href="#catalog">Catalogue</a>
          <a href="#interiors">Inspirations</a>
        </nav>
        <div className="mp-editorial-actions">
          <Link href="/favoris" aria-label="Favoris"><Heart size={19} /></Link>
          <Link href="/panier" className="mp-editorial-cart" aria-label="Panier">
            <ShoppingBag size={19} /><span>{cartCount}</span>
          </Link>
          <button type="button" className="mp-editorial-menu-button" onClick={() => setMenuOpen((value) => !value)} aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}>
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      {menuOpen ? (
        <nav className="mp-editorial-mobile-menu" aria-label="Menu mobile">
          <a href="#collections" onClick={() => setMenuOpen(false)}>Collections</a>
          <a href="#materials" onClick={() => setMenuOpen(false)}>Matériaux</a>
          <a href="#catalog" onClick={() => setMenuOpen(false)}>Catalogue</a>
          <a href="#interiors" onClick={() => setMenuOpen(false)}>Inspirations</a>
          <Link href="/boutique" onClick={() => setMenuOpen(false)}>Toute la boutique</Link>
        </nav>
      ) : null}

      <main>
        <section className="mp-editorial-hero">
          <div className="mp-editorial-hero-copy">
            <span className="mp-eyebrow">MEUBLE PROFESSIONNEL · ALGÉRIE</span>
            <h1>Le mobilier<br /><em>à vivre.</em></h1>
            <p>Des meubles aux lignes franches, des matières expressives et un savoir-faire pensé pour accompagner vos espaces au quotidien.</p>
            <Link className="mp-pill-button" href="/boutique">Explorer la collection <span><ArrowUpRight size={16} /></span></Link>
            <div className="mp-hero-index"><span>01 — 03</span><span>Mobilier contemporain</span></div>
          </div>
          <div className="mp-editorial-hero-visual">
            {featured[0] ? <ImagePanel product={featured[0]} className="mp-hero-product-image" /> : <div className="mp-editorial-image-fallback mp-hero-product-image">MP</div>}
            <div className="mp-hero-image-caption"><span>PIÈCE À DÉCOUVRIR</span><strong>{featured[0]?.name || "Collection MP"}</strong></div>
            <span className="mp-hero-stamp">MP<br />/ 2026</span>
          </div>
        </section>

        <section className="mp-scandi-banner" aria-label="Collection style scandinave">
          <div className="mp-scandi-banner-copy">
            <span className="mp-eyebrow">L’ART DE VIVRE · COLLECTION MP</span>
            <p className="mp-scandi-kicker">CALME. ÉQUILIBRE. CONFORT.</p>
            <h2>Le style<br /><em>scandinave.</em></h2>
            <p className="mp-scandi-description">Des lignes épurées, des tons naturels et des volumes généreux. Un mobilier moderne qui apporte élégance et sérénité à chaque espace.</p>
            <Link className="mp-pill-button mp-scandi-cta" href="/boutique">Découvrir les collections <span><ArrowUpRight size={16} /></span></Link>
          </div>
          <div className="mp-scandi-banner-visual">
            {featured[1] ? <ImagePanel product={featured[1]} className="mp-scandi-banner-image" /> : featured[0] ? <ImagePanel product={featured[0]} className="mp-scandi-banner-image" /> : <div className="mp-scandi-banner-placeholder">MP / LIVING</div>}
            <span className="mp-scandi-image-note">FORMES SIMPLES · MATIÈRES DOUCES</span>
          </div>
        </section>

        <section className="mp-editorial-about" id="about">
          <div className="mp-about-index">01 / QUI SOMMES-NOUS</div>
          <div className="mp-about-main">
            <h2>Le mobilier<br />prend <em>place.</em></h2>
            <div>
              <p>Des formes équilibrées, des matières choisies et une attention portée aux détails. Découvrez notre univers mobilier et nos pièces pensées pour durer.</p>
              <Link className="mp-outline-button" href="/boutique">Découvrir MP <ArrowUpRight size={15} /></Link>
            </div>
          </div>
          <span className="mp-about-watermark">MP</span>
        </section>

        <section className="mp-editorial-collections mp-editorial-wrap" id="collections">
          <div className="mp-section-heading">
            <div><span className="mp-eyebrow">02 / SÉLECTION FRAÎCHE</span><h2>Les nouveautés<span>.</span></h2></div>
            <p>Des pièces sélectionnées pour leur silhouette, leur matière et leur présence dans l’espace.</p>
          </div>
          <div className="mp-collection-grid">
            {collections.map((product, index) => (
              <Link href={"/p/" + product.slug} className={"mp-collection-card mp-collection-card-" + index} key={product.slug}>
                <div className="mp-collection-image"><ImagePanel product={product} /></div>
                <div className="mp-collection-caption"><div><span>0{index + 1} / COLLECTION</span><h3>{product.category || product.name}</h3><p>{product.name}</p></div><span className="mp-round-arrow"><ArrowUpRight size={18} /></span></div>
              </Link>
            ))}
          </div>
          <div className="mp-section-link"><Link className="mp-pill-button mp-pill-button-light" href="/boutique">Voir toute la sélection <span><ArrowUpRight size={16} /></span></Link></div>
        </section>

        <section className="mp-editorial-materials mp-editorial-wrap" id="materials">
          <div className="mp-section-heading">
            <div><span className="mp-eyebrow">03 / MATIÈRES & FINITIONS</span><h2>Le sens du<br />détail<span>.</span></h2></div>
            <p>Les matières, les finitions et les textures donnent à chaque pièce son caractère. Explorez les détails qui inspirent notre sélection de mobilier.</p>
          </div>
          <div className="mp-material-grid">
            {materials.map((material, index) => (
              <article className="mp-material-card" key={material.name}>
                <div className="mp-material-swatch">
                  <Image src={material.image} alt={"Échantillon photographique " + material.name} fill sizes="(max-width: 650px) 44vw, 22vw" unoptimized />
                  <span>0{index + 1}</span>
                </div>
                <div><h3>{material.name}</h3><p>{material.note}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section className="mp-editorial-catalog" id="catalog">
          <div className="mp-editorial-wrap">
            <div className="mp-section-heading mp-section-heading-dark">
              <div><span className="mp-eyebrow">04 / CATALOGUE</span><h2>Notre<br />catalogue<span>.</span></h2></div>
              <p>Découvrez les meubles et les pièces disponibles, puis trouvez celles qui correspondent à votre espace.</p>
            </div>
            <div className="mp-catalog-toolbar" aria-label="Filtrer par catégorie">
              <div className="mp-catalog-filters">
                {categories.map((name) => (
                  <button type="button" key={name} className={category === name ? "active" : ""} onClick={() => setCategory(name)}>{name}</button>
                ))}
              </div>
              <Link href="/boutique">Catalogue complet <ArrowUpRight size={15} /></Link>
            </div>
            {filtered.length ? (
              <div className="mp-editorial-product-grid">
                {filtered.slice(0, 8).map((product) => <ProductCard key={product.slug} product={product} />)}
              </div>
            ) : (
              <div className="mp-editorial-empty">Aucun produit dans cette catégorie pour le moment.</div>
            )}
            <div className="mp-catalog-bottom"><span>UNE SÉLECTION À EXPLORER · MP</span><Link className="mp-outline-button" href="/boutique">Voir le catalogue complet <ArrowUpRight size={15} /></Link></div>
          </div>
        </section>

        <section className="mp-editorial-interiors mp-editorial-wrap" id="interiors">
          <div className="mp-section-heading">
            <div><span className="mp-eyebrow">05 / INSPIRATION</span><h2>Les pièces<br />en situation<span>.</span></h2></div>
            <p>Des idées d’aménagement pour associer volumes, textures et mobilier dans des espaces cohérents.</p>
          </div>
          <div className="mp-interior-grid">
            {featured.slice(0, 3).map((product, index) => (
              <Link href={"/p/" + product.slug} key={product.slug} className={"mp-interior-card mp-interior-card-" + index}>
                <ImagePanel product={product} />
                <span className="mp-interior-tag">{product.name} <ArrowUpRight size={14} /></span>
              </Link>
            ))}
          </div>
          <p className="mp-interior-note">MEUBLE PROFESSIONNEL · Les visuels présentent les produits du catalogue.</p>
        </section>

        <section className="mp-editorial-contact">
          <div className="mp-editorial-wrap mp-contact-inner">
            <div><span className="mp-eyebrow">VOTRE ESPACE, VOTRE SIGNATURE</span><h2>On imagine<br />la suite ensemble.</h2><p>Parcourez le catalogue ou contactez notre équipe pour plus d'informations.</p></div>
            <div className="mp-contact-links">
              <Link className="mp-pill-button mp-pill-button-invert" href="/boutique">Explorer la boutique <span><ArrowUpRight size={16} /></span></Link>
              {phone ? <a className="mp-outline-button mp-outline-button-invert" href={"https://wa.me/" + phone.replace(/^\+/, "")}>Écrire sur WhatsApp <ArrowUpRight size={15} /></a> : null}
            </div>
          </div>
        </section>
      </main>

      <footer className="mp-editorial-footer mp-editorial-wrap">
        <div className="mp-footer-brand"><span className="bw-wordmark">MP<small>PROFESSIONNEL MEUBLES</small></span><p>Mobilier & aménagement professionnel<br />Algérie</p></div>
        <div><span>EXPLORER</span><Link href="/boutique">Boutique</Link><a href="#collections">Collections</a><a href="#materials">Matériaux</a></div>
        <div><span>VOTRE COMPTE</span><Link href="/favoris">Favoris</Link><Link href="/panier">Panier</Link></div>
        <div><span>CONTACT</span>{phone ? <a href={"tel:" + phone}>Nous appeler</a> : <p>Contactez-nous via la boutique</p>}<Link href="/boutique">Nous découvrir <ArrowUpRight size={13} /></Link></div>
        <div className="mp-footer-bottom"><span>© 2026 MEUBLE PROFESSIONNEL</span><span>MOBILIER · DESIGN · CONFORT</span></div>
      </footer>
    </div>
  );
}
