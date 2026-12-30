'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, X } from 'lucide-react';

export default function StoreHeader() {
  const [cartCount, setCartCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const refresh = () => {
      try {
        const cart = JSON.parse(localStorage.getItem('beardy-cart') || '[]');
        setCartCount(Array.isArray(cart) ? cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0) : 0);
      } catch { setCartCount(0); }
    };
    refresh();
    window.addEventListener('beardy-cart-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('beardy-cart-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return <>
    <header className="bw-header shell">
      <Link className="bw-brand" href="/" aria-label="MP Professionnel Meubles, accueil">
        <Image src="/mp-professionnel-meubles.svg" alt="MP Professionnel Meubles" width={164} height={54} className="mp-brand-logo" priority />
      </Link>
      <nav className="bw-nav" aria-label="Navigation principale">
        <Link href="/boutique">La boutique</Link>
        <Link href="/favoris">Favoris</Link>
        <Link href="/profile">Mon espace</Link>
      </nav>
      <div className="bw-header-actions">
        <Link href="/boutique" aria-label="Rechercher"><Search size={17}/></Link>
        <Link href="/favoris" aria-label="Favoris"><Heart size={17}/></Link>
        <Link className="bw-cart-link" href="/panier" aria-label={`Panier, ${cartCount} article(s)`}>
          <ShoppingBag size={16}/> <span>{cartCount}</span>
        </Link>
        <button type="button" className="bw-mobile-menu-toggle" onClick={() => setMenuOpen((v) => !v)} aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}>
          {menuOpen ? <X size={19}/> : <Menu size={19}/>}
        </button>
      </div>
    </header>
    {menuOpen ? <nav className="bw-mobile-menu" aria-label="Menu mobile">
      <Link href="/boutique" onClick={() => setMenuOpen(false)}>La boutique</Link>
      <Link href="/favoris" onClick={() => setMenuOpen(false)}>Mes favoris</Link>
      <Link href="/panier" onClick={() => setMenuOpen(false)}>Mon panier ({cartCount})</Link>
      <Link href="/profile" onClick={() => setMenuOpen(false)}>Mon espace</Link>
      <Link href="/admin" onClick={() => setMenuOpen(false)}>Espace professionnel</Link>
    </nav> : null}
  </>;
}
