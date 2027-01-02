'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ClipboardList, Heart, Home, Menu, Search, ShoppingBag, Store, UserRound, X } from 'lucide-react';
import { usePathname } from 'next/navigation';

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
      <Link className="bw-brand" href="/" aria-label="Meuble Professionnel, accueil">
        <span className="bw-wordmark">MP<small>PROFESSIONNEL MEUBLES</small></span>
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


export function MobileBottomNav() {
  const pathname = usePathname();
  // The storefront navigation must never appear inside the admin workspace.
  if (pathname.startsWith('/admin')) return null;
  const items = [
    { href: '/', label: 'Accueil', icon: Home, active: pathname === '/' },
    { href: '/boutique', label: 'Boutique', icon: Store, active: pathname.startsWith('/boutique') || pathname.startsWith('/p/') },
    { href: '/favoris', label: 'Favoris', icon: Heart, active: pathname.startsWith('/favoris') },
    { href: '/orders', label: 'Commandes', icon: ClipboardList, active: pathname.startsWith('/orders') },
    { href: '/profile', label: 'Profil', icon: UserRound, active: pathname.startsWith('/profile') },
  ];
  return <nav className="mp-mobile-bottom-nav" aria-label="Navigation mobile principale">
    {items.map(({ href, label, icon: Icon, active }) => <Link key={href} href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
      <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
      <span>{label}</span>
    </Link>)}
  </nav>;
}
