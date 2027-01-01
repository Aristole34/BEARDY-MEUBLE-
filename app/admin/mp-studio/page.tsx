"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import "./studio.css";

type Product = { id:string; name:string; slug:string; price:number|null; stock_quantity:number|null; status:string; featured:boolean; created_at:string };
type Order = { id:string; order_number:string; customer_name:string|null; customer_phone:string|null; wilaya_code:string|null; total:number|null; status:string; created_at:string };
type Section = "overview"|"products"|"orders"|"customers"|"delivery"|"analytics"|"settings";
const nav:{id:Section;label:string;icon:string}[]=[
 {id:"overview",label:"Vue générale",icon:"⌂"},{id:"products",label:"Produits",icon:"▦"},{id:"orders",label:"Commandes",icon:"▤"},{id:"customers",label:"Clients",icon:"♙"},{id:"delivery",label:"Livraison",icon:"⌁"},{id:"analytics",label:"Analytique",icon:"◒"},{id:"settings",label:"Paramètres",icon:"⚙"}
];
const money=(n:number|null|undefined)=>Number(n||0).toLocaleString("fr-FR")+" DA";
const statusLabel:Record<string,string>={pending:"Nouvelle",confirmed:"Confirmée",processing:"En préparation",preparing:"En préparation",shipped:"Expédiée",delivered:"Livrée",returned:"Retournée",cancelled:"Annulée",needs_delivery_quote:"Livraison à confirmer"};
export default function MPStudio(){
 const router=useRouter();
 const [ready,setReady]=useState(false),[email,setEmail]=useState(""),[section,setSection]=useState<Section>("overview");
 const [products,setProducts]=useState<Product[]>([]),[orders,setOrders]=useState<Order[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(""),[query,setQuery]=useState("");
 const load=useCallback(async()=>{
  setLoading(true);setError("");
  const [p,o]=await Promise.all([
   supabase.from("products").select("id,name,slug,price,stock_quantity,status,featured,created_at").order("created_at",{ascending:false}).limit(300),
   supabase.from("orders").select("id,order_number,customer_name,customer_phone,wilaya_code,total,status,created_at").order("created_at",{ascending:false}).limit(300)
  ]);
  if(p.error||o.error)setError([p.error?.message,o.error?.message].filter(Boolean).join(" · "));
  setProducts((p.data||[]) as Product[]);setOrders((o.data||[]) as Order[]);setLoading(false);
 },[]);
 useEffect(()=>{let active=true;(async()=>{
  const {data}=await supabase.auth.getUser();if(!active)return;
  if(!data.user){router.replace("/admin");return;}
  const {data:member}=await supabase.from("admin_users").select("user_id").eq("user_id",data.user.id).maybeSingle();
  if(!active)return;if(!member){await supabase.auth.signOut();router.replace("/admin");return;}
  setEmail(data.user.email||"");setReady(true);await load();
 })();return()=>{active=false};},[load,router]);
 const delivered=orders.filter(o=>o.status==="delivered");
 const pending=orders.filter(o=>["pending","needs_delivery_quote"].includes(o.status));
 const revenue=delivered.reduce((s,o)=>s+Number(o.total||0),0);
 const low=products.filter(p=>Number(p.stock_quantity??0)<=5);
 const customers=useMemo(()=>new Set(orders.map(o=>(o.customer_phone||o.customer_name||o.id).replace(/\\s/g,""))).size,[orders]);
 const filteredProducts=products.filter(p=>(p.name+" "+p.slug).toLowerCase().includes(query.toLowerCase()));
 const filteredOrders=orders.filter(o=>(o.order_number+" "+(o.customer_name||"")+" "+(o.customer_phone||"")).toLowerCase().includes(query.toLowerCase()));
 if(!ready)return <main className="mp2-loading">Vérification de l’accès administrateur…</main>;
 return <main className="mp2-shell">
  <aside className="mp2-sidebar">
   <Link href="/admin/mp-studio" className="mp2-brand"><span className="mp2-mark">MP</span><span><b>MEUBLE</b><small>PROFESSIONNEL</small></span></Link>
   <div className="mp2-side-caption">WORKSPACE</div>
   <nav>{nav.map(item=><button key={item.id} className={section===item.id?"active":""} onClick={()=>{setSection(item.id);setQuery("");}}><i>{item.icon}</i>{item.label}{section===item.id&&<span className="mp2-active-dot"/>}</button>)}</nav>
   <div className="mp2-side-foot"><span/> Données sécurisées<br/><small>{email}</small></div>
  </aside>
  <section className="mp2-main">
   <header className="mp2-topbar"><div className="mp2-mobile-brand"><span className="mp2-mark">MP</span><b>MP Studio</b></div><div className="mp2-search"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher dans l’espace admin…"/></div><button className="mp2-icon-btn" aria-label="Actualiser" onClick={load}>↻</button><button className="mp2-avatar" title={email}>{(email[0]||"M").toUpperCase()}</button></header>
   <div className="mp2-content">
    <div className="mp2-heading"><div><div className="mp2-eyebrow">MP / ADMINISTRATION</div><h1>{nav.find(n=>n.id===section)?.label}</h1><p>Votre espace de gestion, clair et centralisé.</p></div><div className="mp2-heading-actions"><Link href="/" target="_blank">Voir la boutique ↗</Link><button onClick={async()=>{await supabase.auth.signOut();router.replace("/admin");}}>Déconnexion</button></div></div>
    {error&&<div className="mp2-alert">{error}</div>}
    {section==="overview"&&<><section className="mp2-hero"><div><div className="mp2-eyebrow">APERÇU COMMERCIAL</div><h2>La maîtrise de votre boutique,<br/>en toute simplicité.</h2><p>Les chiffres affichés proviennent directement de vos données réelles.</p><Link href="/admin/products/new" className="mp2-primary">＋ Ajouter un produit <span>↗</span></Link></div><div className="mp2-hero-orbit"><div className="mp2-orbit-core">MP</div><span className="orb-one">CATALOGUE</span><span className="orb-two">COMMANDES</span><span className="orb-three">GESTION</span></div></section>
    <section className="mp2-kpis"><article className="mp2-kpi mp2-kpi-dark"><span>Chiffre d’affaires livré</span><b>{money(revenue)}</b><small>Uniquement les commandes livrées</small><i>↗</i></article><article className="mp2-kpi"><span>Commandes</span><b>{orders.length}</b><small>{pending.length} en attente</small></article><article className="mp2-kpi"><span>Produits</span><b>{products.length}</b><small>{products.filter(p=>p.status==="published").length} publiés</small></article><article className="mp2-kpi"><span>Clients identifiés</span><b>{customers}</b><small>Dédupliqués par téléphone</small></article></section>
    <div className="mp2-section-title"><div><div className="mp2-eyebrow">ACTIVITÉ RÉCENTE</div><h2>Dernières commandes</h2></div><button onClick={()=>setSection("orders")}>Toutes les commandes ↗</button></div>
    <section className="mp2-panel">{loading?<p className="mp2-empty">Chargement des données…</p>:orders.length?orders.slice(0,6).map(o=><div className="mp2-order" key={o.id}><div className="mp2-order-icon">↗</div><div className="mp2-order-info"><b>Commande #{o.order_number}</b><small>{o.customer_name||"Client"} · Wilaya {o.wilaya_code||"—"}</small></div><b className="mp2-order-total">{money(o.total)}</b><span className="mp2-status">{statusLabel[o.status]||o.status}</span></div>):<div className="mp2-empty"><b>Aucune commande pour le moment</b><span>Les nouvelles commandes apparaîtront ici.</span></div>}</section>
    <div className="mp2-section-title"><div><div className="mp2-eyebrow">SURVEILLANCE</div><h2>Stock à surveiller</h2></div><button onClick={()=>setSection("products")}>Ouvrir le catalogue ↗</button></div>
    <section className="mp2-panel">{low.length?low.slice(0,5).map(p=><div className="mp2-stock-row" key={p.id}><div><b>{p.name}</b><small>/{p.slug}</small></div><span>{p.stock_quantity??0} en stock</span></div>):<div className="mp2-empty"><b>Aucune alerte de stock</b><span>Les produits avec un stock inférieur ou égal à 5 seront signalés.</span></div>}</section></>}
    {section==="products"&&<section className="mp2-panel"><div className="mp2-panel-head"><div><div className="mp2-eyebrow">INVENTAIRE</div><h2>Catalogue produits · {products.length}</h2></div><Link className="mp2-primary" href="/admin/products/new">＋ Nouveau produit <span>↗</span></Link></div>{loading?<p className="mp2-empty">Chargement…</p>:filteredProducts.length?filteredProducts.map(p=><div className="mp2-product-row" key={p.id}><div className="mp2-product-thumb">MP</div><div className="mp2-product-info"><b>{p.name}</b><small>/{p.slug}</small></div><b>{money(p.price)}</b><span className="mp2-status">{p.stock_quantity??0} unités</span><Link href={"/admin/products/"+p.id}>Modifier ↗</Link></div>):<div className="mp2-empty">Aucun produit ne correspond à la recherche.</div>}</section>}
    {section==="orders"&&<section className="mp2-panel"><div className="mp2-panel-head"><div><div className="mp2-eyebrow">VENTES</div><h2>Commandes · {orders.length}</h2></div><Link className="mp2-primary" href="/admin/orders">Gestion détaillée <span>↗</span></Link></div>{loading?<p className="mp2-empty">Chargement…</p>:filteredOrders.length?filteredOrders.map(o=><div className="mp2-order" key={o.id}><div className="mp2-order-icon">↗</div><div className="mp2-order-info"><b>#{o.order_number} · {o.customer_name||"Client"}</b><small>{o.customer_phone||"—"} · {new Date(o.created_at).toLocaleDateString("fr-FR")}</small></div><b className="mp2-order-total">{money(o.total)}</b><span className="mp2-status">{statusLabel[o.status]||o.status}</span></div>):<div className="mp2-empty">Aucune commande trouvée.</div>}</section>}
    {section==="customers"&&<section className="mp2-panel"><div className="mp2-eyebrow">RELATION CLIENT</div><h2>Base clients</h2><p className="mp2-muted">Les profils clients sont regroupés à partir des téléphones et noms présents dans les commandes.</p><div className="mp2-kpis"><article className="mp2-kpi"><span>Clients identifiés</span><b>{customers}</b></article><article className="mp2-kpi"><span>Commandes enregistrées</span><b>{orders.length}</b></article></div><Link href="/admin/customers">Ouvrir la gestion clients ↗</Link></section>}
    {section==="delivery"&&<section className="mp2-panel"><div className="mp2-eyebrow">LOGISTIQUE</div><h2>Livraison</h2><p className="mp2-muted">Gestion des tarifs par wilaya, des modes de livraison et des informations de suivi.</p><Link href="/admin/delivery" className="mp2-primary">Gérer les tarifs <span>↗</span></Link></section>}
    {section==="analytics"&&<section className="mp2-panel"><div className="mp2-eyebrow">PILOTAGE</div><h2>Indicateurs réels</h2><div className="mp2-kpis"><article className="mp2-kpi mp2-kpi-dark"><span>CA livré</span><b>{money(revenue)}</b></article><article className="mp2-kpi"><span>Taux de livraison</span><b>{orders.length?Math.round(delivered.length/orders.length*100):0}%</b></article><article className="mp2-kpi"><span>Retours</span><b>{orders.filter(o=>o.status==="returned").length}</b></article></div><Link href="/admin/analytics">Analytique détaillée ↗</Link></section>}
    {section==="settings"&&<section className="mp2-panel"><div className="mp2-eyebrow">CONFIGURATION</div><h2>Paramètres de la boutique</h2><p className="mp2-muted">Informations boutique, utilisateurs, pixels et préférences.</p><Link href="/admin/settings" className="mp2-primary">Ouvrir les paramètres <span>↗</span></Link></section>}
    <footer className="mp2-footer">MP · MEUBLE PROFESSIONNEL <span>Administration sécurisée · Supabase</span></footer>
   </div>
   <nav className="mp2-bottom">{nav.filter(n=>["overview","orders","products","analytics","settings"].includes(n.id)).map(n=><button key={n.id} className={section===n.id?"active":""} onClick={()=>setSection(n.id)}><i>{n.icon}</i><small>{n.id==="overview"?"Accueil":n.label}</small></button>)}</nav>
  </section>
 </main>;
}
