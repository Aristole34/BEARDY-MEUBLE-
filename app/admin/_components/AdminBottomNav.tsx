'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
const items=[['/admin','⌂','الرئيسية'],['/admin/products','▦','المنتجات'],['/admin/products/new','＋','إضافة'],['/admin/analytics','◒','التحليلات'],['/admin/orders','▣','الطلبات'],['/admin/landing-pages','↗','الإعلانات']] as const;
export default function AdminBottomNav(){const path=usePathname();return <nav className="mp-admin-bottom-nav" aria-label="التنقل الرئيسي للإدارة">{items.map(([href,icon,label])=><Link key={href} href={href} className={(path===href?'active ':'')+(href==='/admin/products/new'?'add':'')}><span>{icon}</span><small>{label}</small></Link>)}</nav>}
