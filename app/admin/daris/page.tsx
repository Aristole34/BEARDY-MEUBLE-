"use client";

import "./daris.css";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Section = "overview" | "catalogue" | "new-product" | "landings" | "orders" | "delivery" | "customers" | "analytics";
type Product = { id: string; name: string; slug: string; price_dzd: number; stock_quantity: number | null; is_active: boolean; storefront_visible: boolean; images: string[] | null; created_at: string; category_id: string | null };
type Order = { id: string; order_number: number; customer_name: string; phone: string; wilaya: string; commune: string | null; delivery_address: string | null; total_dzd: number | null; status: string; created_at: string; order_items?: { product_name: string; quantity: number }[] };
type Landing = { id: string; product_id: string; slug: string; status: "draft" | "published"; headline: string; subheadline: string; cta_text: string };
type Rate = { id: string; wilaya: string; home_fee_dzd: number | null; stopdesk_fee_dzd: number | null; rate_status: string; is_active: boolean };
const sections: { id: Section; icon: string; label: string }[] = [
  { id: "overview", icon: "⌂", label: "Vue générale" },
  { id: "catalogue", icon: "▦", label: "Catalogue produits" },
  { id: "new-product", icon: "＋", label: "Ajouter un produit" },
  { id: "landings", icon: "↗", label: "Pages de vente" },
  { id: "orders", icon: "▤", label: "Commandes" },
  { id: "delivery", icon: "⌁", label: "Livraison" },
  { id: "customers", icon: "♙", label: "Clients" },
  { id: "analytics", icon: "▥", label: "Analytique" },
];
const money = (value: number | null | undefined) => Number(value || 0).toLocaleString("fr-FR") + " DA";
const statusLabel: Record<string, string> = { pending: "En attente", confirmed: "Confirmée", preparing: "En préparation", shipped: "Expédiée", delivered: "Livrée", cancelled: "Annulée", returned: "Retournée", needs_delivery_quote: "Livraison à confirmer" };

export default function DarisAdminClonePage() {
  const router = useRouter();
  const [section, setSection] = useState<Section>("overview");
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [landings, setLandings] = useState<Landing[]>([]);
  const [rates, setRates] = useState<Rate[]>([]);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [p, o, l, d] = await Promise.all([
      supabase.from("products").select("id,name,slug,price_dzd,stock_quantity,is_active,storefront_visible,images,created_at,category_id").order("created_at", { ascending: false }).limit(500),
      supabase.from("orders").select("id,order_number,customer_name,phone,wilaya,commune,delivery_address,total_dzd,status,created_at,order_items(product_name,quantity)").order("created_at", { ascending: false }).limit(500),
      supabase.from("landing_pages").select("id,product_id,slug,status,headline,subheadline,cta_text").order("created_at", { ascending: false }).limit(500),
      supabase.from("delivery_rates").select("id,wilaya,home_fee_dzd,stopdesk_fee_dzd,rate_status,is_active").order("wilaya").limit(100),
    ]);
    const errors = [p.error, o.error, l.error, d.error].filter(Boolean);
    if (errors.length) setNotice("Impossible de charger certaines données d’administration : " + errors.map((e) => e?.message).join(" · "));
    setProducts((p.data || []) as Product[]);
    setOrders((o.data || []) as Order[]);
    setLandings((l.data || []) as Landing[]);
    setRates((d.data || []) as Rate[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("section") as Section | null;
    if (requested && sections.some((item) => item.id === requested)) setSection(requested);
    (async () => {
      const { data, error } = await supabase.auth.getUser();
      if (!alive) return;
      if (error || !data.user) { router.replace("/admin"); return; }
      const { data: member, error: memberError } = await supabase.from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (!alive) return;
      if (memberError || !member) { await supabase.auth.signOut(); router.replace("/admin"); return; }
      setEmail(data.user.email || "");
      setReady(true);
      await load();
    })();
    return () => { alive = false; };
  }, [load, router]);

  const go = (next: Section) => {
    setSection(next);
    router.replace("/admin/daris?section=" + next, { scroll: false });
  };
  const customers = useMemo(() => {
    const seen = new Set<string>();
    return orders.filter((order) => {
      const key = (order.phone || order.customer_name || order.id).replace(/\s/g, "");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [orders]);
  const pending = orders.filter((o) => ["pending", "needs_delivery_quote"].includes(o.status));
  const delivered = orders.filter((o) => o.status === "delivered");
  const revenue = orders.filter((o) => ["confirmed", "preparing", "shipped", "delivered"].includes(o.status)).reduce((sum, o) => sum + Number(o.total_dzd || 0), 0);
  const published = products.filter((p) => p.is_active && p.storefront_visible).length;
  const filteredProducts = products.filter((p) => (p.name + " " + p.slug).toLowerCase().includes(query.toLowerCase()));
  const filteredOrders = orders.filter((o) => (String(o.order_number) + " " + o.customer_name + " " + o.phone + " " + o.wilaya).toLowerCase().includes(query.toLowerCase()));

  if (!ready) return <main className="daris-admin-page"><div className="daris-admin-loading">Vérification de l’accès administrateur…</div></main>;

  return (
    <main className="daris-admin-page">
      <aside className="daris-admin-sidebar">
        <Link href="/admin/daris" className="daris-admin-brand"><span className="daris-admin-mark">d.</span><span><b>DARIS</b><small>CENTRE DE CONTRÔLE</small></span></Link>
        <p className="daris-admin-nav-label">ESPACE DE TRAVAIL</p>
        <nav className="daris-admin-nav">
          {sections.map((item) => <button type="button" key={item.id} className={section === item.id ? "active" : ""} onClick={() => go(item.id)}><span>{item.icon}</span>{item.label}</button>)}
        </nav>
        <div className="daris-admin-sidebar-bottom"><span className="daris-admin-online-dot"/> Système connecté</div>
      </aside>
      <div className="daris-admin-main">
        <header className="daris-admin-top">
          <div><p className="daris-admin-eyebrow">ADMINISTRATION / MP PROFESSIONNEL</p><h1>{sections.find((item) => item.id === section)?.label}.</h1><p>{email} · Accès administrateur</p></div>
          <div className="daris-admin-top-actions"><Link href="/" target="_blank">Voir la boutique ↗</Link><button type="button" onClick={async () => { await supabase.auth.signOut(); router.replace("/admin"); }}>Déconnexion</button></div>
        </header>
        {notice && <p className="daris-admin-notice" role="status">{notice}</p>}
        {section === "overview" && <>
          <section className="daris-admin-welcome"><div><p className="daris-admin-eyebrow">ESPACE DE PILOTAGE</p><h2>Vue d’ensemble</h2><p>Suivez vos ventes, commandes et catalogue depuis un seul espace.</p></div><div className="daris-admin-quick"><button onClick={() => go("new-product")}>＋ Nouveau produit</button><button onClick={() => go("orders")}>▤ Voir les commandes</button><button onClick={() => go("catalogue")}>▦ Gérer le catalogue</button></div></section>
          <section className="daris-admin-stats">
            <article><span>Chiffre d’affaires suivi</span><b>{money(revenue)}</b><small>Commandes confirmées et en cours</small></article>
            <article><span>Commandes totales</span><b>{orders.length}</b><small>{pending.length} à traiter maintenant</small></article>
            <article><span>Produits publiés</span><b>{published} <small>/ {products.length}</small></b><small>Visibles dans la boutique</small></article>
            <article><span>Commandes livrées</span><b>{delivered.length}</b><small>Statut livré</small></article>
          </section>
          <section className="daris-admin-shortcuts">
            <button onClick={() => go("orders")}><span>01</span><b>Commandes</b><small>Consulter les clients et modifier les statuts</small><strong>Ouvrir →</strong></button>
            <button onClick={() => go("catalogue")}><span>02</span><b>Produits</b><small>Prix, stock, visibilité et catalogue</small><strong>Ouvrir →</strong></button>
            <button onClick={() => go("landings")}><span>03</span><b>Pages de vente</b><small>Modifier les pages produit automatiquement créées</small><strong>Ouvrir →</strong></button>
          </section>
          <section className="daris-admin-panel"><div className="daris-admin-section-head"><h2>Dernières commandes</h2><button onClick={() => go("orders")}>Voir toutes ↗</button></div>{loading ? <p>Chargement…</p> : orders.slice(0, 8).map((o) => <div className="daris-admin-order-row" key={o.id}><div><b>Commande #{o.order_number}</b><small>{o.customer_name} · {o.wilaya} · {new Date(o.created_at).toLocaleDateString("fr-FR")}</small></div><strong>{money(o.total_dzd)}</strong><span className="daris-admin-pill">{statusLabel[o.status] || o.status}</span></div>)}</section>
        </>}
        {section === "catalogue" && <section className="daris-admin-panel"><div className="daris-admin-section-head"><div><p className="daris-admin-eyebrow">INVENTAIRE</p><h2>Catalogue produits ({products.length})</h2></div><Link href="/admin/products/new">＋ Ajouter un produit</Link></div><input className="daris-admin-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un produit…"/>{loading ? <p>Chargement…</p> : <div className="daris-admin-table-wrap"><table><thead><tr><th>Produit</th><th>Prix</th><th>Stock</th><th>Visibilité</th><th>Actions</th></tr></thead><tbody>{filteredProducts.map((p) => <tr key={p.id}><td><b>{p.name}</b><small>/{p.slug}</small></td><td>{money(p.price_dzd)}</td><td>{p.stock_quantity ?? "—"}</td><td><span className="daris-admin-pill">{p.is_active && p.storefront_visible ? "En ligne" : "Brouillon"}</span></td><td><Link href={"/admin/products"}>Gérer ↗</Link></td></tr>)}</tbody></table></div>}</section>}
        {section === "new-product" && <section className="daris-admin-panel"><p className="daris-admin-eyebrow">CATALOGUE / NOUVEL ARTICLE</p><h2>Ajouter un produit</h2><p>Une page de vente est créée automatiquement lors de l’ajout de chaque produit.</p><Link className="daris-admin-primary" href="/admin/products/new">Ouvrir le formulaire de création ↗</Link></section>}
        {section === "landings" && <section className="daris-admin-panel"><div className="daris-admin-section-head"><div><p className="daris-admin-eyebrow">PAGES PUBLICITAIRES</p><h2>Pages de vente ({landings.length})</h2></div><Link href="/admin/landing-pages">Ouvrir l’éditeur des pages ↗</Link></div>{loading ? <p>Chargement…</p> : landings.length ? landings.map((l) => <article className="daris-admin-landing-row" key={l.id}><div><b>{l.headline || l.slug}</b><small>/{l.slug} · {l.status === "published" ? "Publiée" : "Brouillon"}</small></div><Link href={"/admin/landing-pages?product=" + l.product_id}>Modifier ↗</Link><Link href={"/l/" + l.slug} target="_blank">Aperçu ↗</Link></article>) : <p>Les pages de vente sont créées automatiquement avec chaque produit.</p>}</section>}
        {section === "orders" && <section className="daris-admin-panel"><div className="daris-admin-section-head"><div><p className="daris-admin-eyebrow">VENTES / SUIVI CLIENT</p><h2>Gestion des commandes ({orders.length})</h2></div><Link href="/admin/orders">Ouvrir la gestion ↗</Link></div><input className="daris-admin-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher une commande, un client ou un téléphone…"/>{loading ? <p>Chargement…</p> : <div className="daris-admin-table-wrap"><table><thead><tr><th>Commande</th><th>Client</th><th>Wilaya</th><th>Articles</th><th>Total</th><th>Statut</th></tr></thead><tbody>{filteredOrders.map((o) => <tr key={o.id}><td>#{o.order_number}<small>{new Date(o.created_at).toLocaleDateString("fr-FR")}</small></td><td><b>{o.customer_name}</b><small>{o.phone}</small></td><td>{o.wilaya}</td><td>{o.order_items?.map((i, index) => <div key={index}>{i.product_name} × {i.quantity}</div>)}</td><td>{money(o.total_dzd)}</td><td><span className="daris-admin-pill">{statusLabel[o.status] || o.status}</span></td></tr>)}</tbody></table></div>}</section>}
        {section === "delivery" && <section className="daris-admin-panel"><div className="daris-admin-section-head"><div><p className="daris-admin-eyebrow">LOGISTIQUE</p><h2>Tarifs de livraison</h2></div><Link href="/admin/delivery">Gérer les tarifs ↗</Link></div><div className="daris-admin-table-wrap"><table><thead><tr><th>Wilaya</th><th>Domicile</th><th>Stopdesk</th><th>État</th></tr></thead><tbody>{rates.map((r) => <tr key={r.id}><td>{r.wilaya}</td><td>{r.home_fee_dzd == null ? "À confirmer" : money(r.home_fee_dzd)}</td><td>{r.stopdesk_fee_dzd == null ? "À confirmer" : money(r.stopdesk_fee_dzd)}</td><td>{r.is_active ? "Actif" : r.rate_status || "À vérifier"}</td></tr>)}</tbody></table></div></section>}
        {section === "customers" && <section className="daris-admin-panel"><div className="daris-admin-section-head"><div><p className="daris-admin-eyebrow">RELATION CLIENT</p><h2>Base clients ({customers.length})</h2></div><Link href="/admin/customers">Ouvrir la base clients ↗</Link></div><div className="daris-admin-table-wrap"><table><thead><tr><th>Client</th><th>Téléphone</th><th>Wilaya</th><th>Dernière commande</th><th>Contact</th></tr></thead><tbody>{customers.map((o) => <tr key={o.id}><td>{o.customer_name}</td><td>{o.phone}</td><td>{o.wilaya}</td><td>{new Date(o.created_at).toLocaleDateString("fr-FR")}</td><td><a href={"https://wa.me/213" + String(o.phone || "").replace(/^0/, "").replace(/\D/g, "")} target="_blank" rel="noreferrer">WhatsApp ↗</a></td></tr>)}</tbody></table></div></section>}
        {section === "analytics" && <section className="daris-admin-panel"><p className="daris-admin-eyebrow">PILOTAGE COMMERCIAL</p><h2>Analytique du magasin</h2><div className="daris-admin-stats"><article><span>Commandes suivies</span><b>{orders.length}</b></article><article><span>Valeur confirmée / en cours</span><b>{money(revenue)}</b></article><article><span>Taux de livraison</span><b>{orders.length ? Math.round(delivered.length / orders.length * 100) : 0}%</b></article><article><span>Produits en rupture</span><b>{products.filter((p) => Number(p.stock_quantity || 0) <= 0).length}</b></article></div><div className="daris-admin-panel-inner"><h3>Répartition des commandes</h3>{Object.entries(statusLabel).map(([key, label]) => { const count = orders.filter((o) => o.status === key).length; const percent = orders.length ? Math.round(count / orders.length * 100) : 0; return <div className="daris-admin-progress" key={key}><div><b>{label}</b><span>{count} · {percent}%</span></div><div><i style={{ width: percent + "%" }}/></div></div>; })}</div></section>}
        <footer className="daris-admin-footer">MP PROFESSIONNEL MEUBLES <span>· Administration sécurisée par Supabase Auth & RLS</span></footer>
      </div>
    </main>
  );
}
