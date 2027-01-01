'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
const items=[['/admin','⌂','Accueil'],['/admin/products','▦','Produits'],['/admin/products/new','＋','Ajouter'],['/admin/analytics','◒','Analytique'],['/admin/orders','▣','Commandes'],['/admin/landing-pages','↗','Publicités']] as const;
export default function AdminBottomNav(){const path=usePathname();return <nav className="mp-admin-bottom-nav" aria-label="Navigation principale de l’administration">{items.map(([href,icon,label])=><Link key={href} href={href} className={(path===href?'active ':'')+(href==='/admin/products/new'?'add':'')}><span>{icon}</span><small>{label}</small></Link>)}</nav>}
