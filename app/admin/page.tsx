'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import AdminBottomNav from './_components/AdminBottomNav';

type AdminTab = 'overview' | 'products' | 'orders' | 'delivery' | 'categories' | 'customers' | 'analytics' | 'landings';
const ADMIN_TABS: AdminTab[] = ['overview', 'products', 'orders', 'delivery', 'categories', 'customers', 'analytics', 'landings'];
const readAdminTab = (): AdminTab => { const value = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : ''; return ADMIN_TABS.includes(value as AdminTab) ? value as AdminTab : 'overview'; };

type Product = {
  id: string; name: string; slug: string; price_dzd: number; is_active: boolean; storefront_visible: boolean;
  short_description: string | null; description: string | null; images: string[]; stock_quantity: number;
  category_id: string | null; is_featured: boolean; sku: string | null;
};
type Category = { id: string; name: string; slug: string; is_active: boolean };
type Order = {
  id: string; order_number: number; customer_name: string; phone: string; wilaya: string;
  commune: string; delivery_address: string; total_dzd: number; status: string; created_at: string;
  order_items: { product_name: string; quantity: number }[];
};
type Rate = {
  id: string; wilaya: string; fee_dzd: number; home_fee_dzd: number | null;
  stopdesk_fee_dzd: number | null; rate_status: string; is_active: boolean; source_note: string | null;
};

const money = (value: number) => Number(value || 0).toLocaleString('fr-FR') + ' DA';
const emptyForm = {
  name: '', slug: '', price: '', sku: '', category_id: '', stock_quantity: '0',
  short_description: '', description: '', images: '', is_featured: false, is_active: true, storefront_visible: false
};
const statusLabels: Record<string, string> = {
  pending: 'En attente', confirmed: 'Confirmée', preparing: 'En préparation',
  shipped: 'Expédiée', delivered: 'Livrée', cancelled: 'Annulée'
};

export default function Admin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [tab, setTabState] = useState<AdminTab>('overview');
  const [authReady, setAuthReady] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [rates, setRates] = useState<Rate[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState({ name: '', slug: '' });
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'error' | 'success'>('success');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');

  const setTab = useCallback((next: AdminTab, replace = false) => {
    if (next === 'products' && window.location.pathname !== '/admin/products') { window.location.assign('/admin/products'); return; }
    if (next === 'analytics' && window.location.pathname !== '/admin/analytics') { window.location.assign('/admin/analytics'); return; }
    if (next === 'landings' && window.location.pathname !== '/admin/landing-pages') { window.location.assign('/admin/landing-pages'); return; }
    setTabState(next);
    if (typeof window !== 'undefined') {
      const target = '/admin#' + next;
      if (window.location.pathname + window.location.hash !== target) {
        if (replace) window.history.replaceState({ adminTab: next }, '', target);
        else window.history.pushState({ adminTab: next }, '', target);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    setTab(readAdminTab(), true);
    const syncTab = () => setTab(readAdminTab(), true);
    window.addEventListener('popstate', syncTab);
    window.addEventListener('hashchange', syncTab);
    return () => { window.removeEventListener('popstate', syncTab); window.removeEventListener('hashchange', syncTab); };
  }, [setTab]);

  const notify = (text: string, type: 'error' | 'success' = 'success') => {
    setMessage(text);
    setMessageType(type);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: p, error: pe }, { data: c, error: ce }, { data: o, error: oe }, { data: r, error: re }] = await Promise.all([
        supabase.from('products').select('id,name,slug,price_dzd,is_active,storefront_visible,short_description,description,images,stock_quantity,category_id,is_featured,sku').order('created_at', { ascending: false }),
        supabase.from('categories').select('id,name,slug,is_active').order('sort_order'),
        supabase.from('orders').select('id,order_number,customer_name,phone,wilaya,commune,delivery_address,total_dzd,status,created_at,order_items(product_name,quantity)').order('created_at', { ascending: false }).limit(100),
        supabase.from('delivery_rates').select('id,wilaya,fee_dzd,home_fee_dzd,stopdesk_fee_dzd,rate_status,is_active,source_note').order('wilaya')
      ]);
      if (pe || ce || oe || re) notify('Certaines données n’ont pas pu être chargées. Vérifiez les autorisations Supabase.', 'error');
      setProducts((p || []) as Product[]);
      setCategories((c || []) as Category[]);
      setOrders((o || []) as Order[]);
      setRates((r || []) as Rate[]);
    } catch {
      notify('Erreur réseau : impossible de charger les données. Réessayez.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  const checkSession = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user: current }, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (!current) {
        setUser(null);
        setProducts([]); setCategories([]); setOrders([]); setRates([]);
        return;
      }
      const { data: membership, error: membershipError } = await supabase.from('admin_users').select('user_id').eq('user_id', current.id).maybeSingle();
      if (membershipError) throw membershipError;
      if (!membership) {
        await supabase.auth.signOut();
        setUser(null);
        notify('Ce compte ne possède pas les droits administrateur.', 'error');
        return;
      }
      setUser({ id: current.id, email: current.email || '' });
      await loadData();
    } catch {
      setUser(null);
      notify('Impossible de vérifier la session. Vérifiez votre connexion puis réessayez.', 'error');
    } finally {
      setAuthReady(true);
      setLoading(false);
    }
  }, [loadData]);

  useEffect(() => {
    void checkSession();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setProducts([]); setCategories([]); setOrders([]); setRates([]);
        setAuthReady(true);
      }
    });
    return () => subscription.unsubscribe();
  }, [checkSession]);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) notify('Connexion refusée. Vérifiez votre email et votre mot de passe.', 'error');
      else await checkSession();
    } catch {
      notify('Connexion impossible pour le moment. Vérifiez votre réseau.', 'error');
    } finally {
      setBusy(false);
    }
  }

  function slugify(value: string) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function editProduct(product: Product) {
    setEditingId(product.id);
    setForm({
      name: product.name, slug: product.slug, price: String(product.price_dzd), sku: product.sku || '',
      category_id: product.category_id || '', stock_quantity: String(product.stock_quantity ?? 0),
      short_description: product.short_description || '', description: product.description || '',
      images: (product.images || []).join('\n'), is_featured: product.is_featured, is_active: product.is_active, storefront_visible: product.storefront_visible
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const slug = slugify(form.slug || form.name);
    const price = Number(form.price);
    const stock = Number(form.stock_quantity);
    if (!slug || !Number.isInteger(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      notify('Vérifiez le slug, le prix et le stock.', 'error');
      return;
    }
    const values = {
      name: form.name.trim(), slug, price_dzd: price, sku: form.sku.trim() || null,
      category_id: form.category_id || null, stock_quantity: stock,
      short_description: form.short_description.trim() || null, description: form.description.trim() || null,
      images: form.images.split('\n').map((item) => item.trim()).filter(Boolean),
      is_featured: form.is_featured, is_active: form.is_active, storefront_visible: form.storefront_visible, updated_at: new Date().toISOString()
    };
    setBusy(true);
    const result = editingId
      ? await supabase.from('products').update(values).eq('id', editingId)
      : await supabase.from('products').insert(values).select('id').single();
    if (result.error) notify('Enregistrement impossible : ' + result.error.message, 'error');
    else {
      const savedProductId = editingId || (result.data as { id?: string } | null)?.id;
      if (!editingId && savedProductId) {
        const { data: existingLanding } = await supabase.from('landing_pages').select('id').eq('product_id', savedProductId).maybeSingle();
        if (!existingLanding) {
          const landingSlug = slugify(form.name) || slug;
          const { error: landingError } = await supabase.from('landing_pages').insert({
            product_id: savedProductId,
            slug: landingSlug,
            status: 'draft',
            headline: form.name.trim(),
            subheadline: form.short_description.trim() || '',
            body: form.description.trim() || '',
            cta_text: 'Commander maintenant',
            hero_image_url: values.images[0] || null,
            accent_color: '#65783b',
            background_color: '#e7e8e6',
            layout_style: 'editorial',
            show_price: true,
            show_delivery_note: true
          });
          if (landingError) notify('Produit ajouté, mais la page de campagne n’a pas pu être créée : ' + landingError.message, 'error');
          else notify('Produit ajouté et page de campagne créée automatiquement en brouillon.');
        } else notify('Produit ajouté. Une page de campagne existe déjà.');
      } else notify(editingId ? 'Produit modifié.' : 'Produit ajouté.');
      setForm(emptyForm);
      setEditingId(null);
      await loadData();
    }
    setBusy(false);
  }

  async function toggleProduct(product: Product) {
    const { error } = await supabase.from('products').update({ is_active: !product.is_active }).eq('id', product.id);
    if (error) notify('Modification refusée : ' + error.message, 'error');
    else { notify(product.is_active ? 'Produit masqué.' : 'Produit publié.'); await loadData(); }
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm('Supprimer définitivement « ' + product.name + ' » ?')) return;
    const { error } = await supabase.from('products').delete().eq('id', product.id);
    if (error) notify('Suppression impossible. Ce produit peut être lié à une commande. ' + error.message, 'error');
    else { notify('Produit supprimé.'); await loadData(); }
  }

  async function copyLink(slug: string) {
    const url = window.location.origin + '/l/' + slug;
    try { await navigator.clipboard.writeText(url); notify('Lien copié : ' + url); }
    catch { notify(url, 'success'); }
  }

  async function toggleCategory(category: Category) {
    const { error } = await supabase.from('categories').update({ is_active: !category.is_active }).eq('id', category.id);
    if (error) notify('État de la catégorie non modifié : ' + error.message, 'error');
    else { notify(category.is_active ? 'Catégorie masquée.' : 'Catégorie activée.'); await loadData(); }
  }

  async function addCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const slug = slugify(categoryForm.slug || categoryForm.name);
    setBusy(true);
    const { error } = await supabase.from('categories').insert({ name: categoryForm.name.trim(), slug, is_active: true });
    if (error) notify('Catégorie non ajoutée : ' + error.message, 'error');
    else { setCategoryForm({ name: '', slug: '' }); notify('Catégorie ajoutée.'); await loadData(); }
    setBusy(false);
  }

  async function updateOrder(order: Order, status: string) {
    const { error } = await supabase.from('orders').update({ status, updated_at: new Date().toISOString() }).eq('id', order.id);
    if (error) notify('Statut non modifié : ' + error.message, 'error');
    else { notify('Commande N° ' + order.order_number + ' mise à jour.'); await loadData(); }
  }

  async function updateRate(rate: Rate, patch: Partial<Rate>) {
    const { error } = await supabase.from('delivery_rates').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', rate.id);
    if (error) notify('Tarif non modifié : ' + error.message, 'error');
    else { notify('Tarif de ' + rate.wilaya + ' mis à jour.'); await loadData(); }
  }

  async function logout() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setUser(null);
      setProducts([]); setCategories([]); setOrders([]); setRates([]);
      setTab('overview', true);
      notify('تم تسجيل الخروج بأمان.');
    } catch {
      notify('تعذر تسجيل الخروج. أعد المحاولة.', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!authReady) return <main className="shell mp-admin-shell"><section className="admin"><div className="panel" role="status">جارٍ التحقق من جلسة الإدارة…</div></section></main>;

  if (!user) return <main className="shell">
    <header className="topbar"><a className="brand" href="/admin#overview">MP PROFESSIONNEL MEUBLES</a><a className="nav" href="/">Retour boutique ↗</a></header>
    <section className="admin">
      <div className="admin-login">
        <div className="eyebrow">Espace privé · Accès autorisé uniquement</div>
        <h1 style={{ fontFamily: 'Playfair Display', fontWeight: 500 }}>Administration</h1>
        <div className="panel">
          <p className="muted">Connectez-vous avec le compte administrateur déjà autorisé dans Supabase.</p>
          <form className="form" onSubmit={login}>
            <label className="field-label">Email<input className="field" type="email" placeholder="Email administrateur" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="username" /></label>
            <label className="field-label">Mot de passe<input className="field" type="password" placeholder="Mot de passe" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" /></label>
            <button className="btn" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
          </form>
          {message && <p className={messageType === 'error' ? 'form-error' : 'notice'} role="status">{message}</p>}
        </div>
      </div>
    </section>
  </main>;

  const pendingOrders = orders.filter((order) => order.status === 'pending').length;
  const activeProducts = products.filter((product) => product.is_active && product.storefront_visible).length;
  const confirmedRates = rates.filter((rate) => rate.is_active && rate.rate_status === 'confirmed').length;
  const customerRows = orders.filter((order, index) => orders.findIndex((item) => item.phone === order.phone) === index);
  const deliveredRevenue = orders.filter((order) => order.status === 'delivered').reduce((sum, order) => sum + Number(order.total_dzd || 0), 0);
  const pendingValue = orders.filter((order) => order.status === 'pending' || order.status === 'confirmed').reduce((sum, order) => sum + Number(order.total_dzd || 0), 0);

  return <main className="shell mp-admin-shell">
    <aside className="mp-admin-sidebar">
      <a className="mp-admin-logo" href="/admin#overview" aria-label="Retour au tableau de bord"><span className="mp-logo-mark">MP</span><span>PROFESSIONNEL<small>MEUBLES</small></span></a>
      <div className="mp-side-label">VUE D’ENSEMBLE</div>
      {([['overview','◈','Dashboard'],['analytics','⌁','Analytique']] as const).map(([key,ico,label])=><button type="button" key={key} className={tab===key?'mp-side-link active':'mp-side-link'} onClick={()=>setTab(key)}><span>{ico}</span><em>{label}</em>{tab===key?<i className="mp-side-active-dot"/>:null}</button>)}
      <div className="mp-side-label mp-side-label-spaced">GESTION DU CATALOGUE</div>
      {([['products','▧','Produits'],['categories','◫','Catégories']] as const).map(([key,ico,label])=><button key={key} className={tab===key?'mp-side-link active':'mp-side-link'} onClick={()=>setTab(key)}><span>{ico}</span><em>{label}</em>{tab===key?<i className="mp-side-active-dot"/>:null}</button>)}
      <div className="mp-side-label mp-side-label-spaced">VENTES & LOGISTIQUE</div>
      {([['orders','▣','Commandes'],['customers','♙','Clients'],['delivery','⌁','Livraison DHD']] as const).map(([key,ico,label])=><button key={key} className={tab===key?'mp-side-link active':'mp-side-link'} onClick={()=>setTab(key)}><span>{ico}</span><em>{label}</em>{key==='orders'&&pendingOrders>0?<b>{pendingOrders}</b>:null}{tab===key?<i className="mp-side-active-dot"/>:null}</button>)}
      <div className="mp-side-label mp-side-label-spaced">MARKETING</div>
      <button type="button" className={tab==='landings'?'mp-side-link active':'mp-side-link'} onClick={()=>setTab('landings')}><span>↗</span><em>Landing pages</em>{tab==='landings'?<i className="mp-side-active-dot"/>:null}</button>
      <div className="mp-sidebar-bottom"><span className="mp-side-label">BOUTIQUE</span><a className="mp-side-link" href="/" target="_blank" rel="noreferrer">↗ <span>Voir le site</span></a><button type="button" className="mp-side-link" onClick={logout}>⇥ <span>Déconnexion</span></button><div className="mp-admin-side-note"><b>MP Professionnel</b><small>Administration sécurisée</small></div></div>
    </aside>
    <div className="mp-admin-main">
      <header className="mp-admin-topbar"><a className="mp-admin-crumb" href="/admin#overview" aria-label="Retour au tableau de bord">MP <span>/</span> Administration <span>/</span> Dashboard</a><div className="mp-admin-user"><span className="mp-admin-avatar">{(user.email||'A').slice(0,1).toUpperCase()}</span><span><b>Administrateur</b><small>{user.email}</small></span><button type="button" className="mp-icon-btn" onClick={() => void loadData()} aria-label="Actualiser les données" title="Actualiser les données">↻</button></div></header>
      <section className="admin">
      <div className="admin-head"><div><div className="eyebrow">ESPACE DE GESTION · MP</div><h1>{tab==='overview'?'Dashboard':({products:'Produits',orders:'Commandes',delivery:'Livraison DHD',categories:'Catégories',customers:'Clients',analytics:'Analytique',landings:'Landing pages'} as Record<string,string>)[tab]}</h1><p className="muted">{tab==='overview'?'Pilotez votre boutique, vos ventes et vos opérations en un seul endroit.':'Gérez votre activité MP Professionnel Meubles.'}</p></div><div className="admin-actions"><a className="btn small" href="/" target="_blank" rel="noreferrer">Voir la boutique ↗</a></div></div>
      <div className="stat-grid">
        <div className="stat"><span className="muted">Produits actifs</span><strong>{activeProducts}</strong></div>
        <div className="stat"><span className="muted">Commandes</span><strong>{orders.length}</strong></div>
        <div className="stat"><span className="muted">À confirmer</span><strong>{pendingOrders}</strong></div>
        <div className="stat"><span className="muted">Tarifs confirmés</span><strong>{confirmedRates}/ {rates.length}</strong></div>
      </div>
      {message && <div className={messageType === 'error' ? 'notice form-error' : 'notice form-success'} role="status">{message}</div>}
      {loading ? <div className="panel">Chargement des données…</div> : null}

      {tab === 'overview' && <><div className="panel mp-quick-actions"><div className="mp-panel-head"><div><span className="eyebrow">ACCÈS RAPIDE</span><h2>Actions de gestion</h2></div></div><div className="admin-actions"><a className="btn" href="/admin/products/new">＋ Ajouter un produit</a><button className="btn light" onClick={() => setTab('orders')}>▣ Traiter les commandes ({pendingOrders})</button><button className="btn light" onClick={() => setTab('categories')}>◫ Gérer les catégories</button><button className="btn light" onClick={() => setTab('delivery')}>⌖ Tarifs DHD</button></div></div><div className="mp-overview-grid">
        <div className="panel mp-sales-panel"><div className="mp-panel-head"><div><span className="eyebrow">PERFORMANCE</span><h2>Activité des commandes</h2></div><span className="mp-panel-chip">Données réelles</span></div><div className="mp-chart-legend"><span><i/>Commandes reçues</span><b>{orders.length} au total</b></div><div className="mp-bars">{(['pending','confirmed','preparing','shipped','delivered','cancelled'] as const).map((status)=>{const count=orders.filter(o=>o.status===status).length;const pct=orders.length?Math.max(7,count/orders.length*100):7;return <div className="mp-bar-col" key={status}><b>{count}</b><div className="mp-bar-track"><i style={{height:pct+'%'}}/></div><small>{({pending:'Attente',confirmed:'Confirmée',preparing:'Prépa.',shipped:'Expédiée',delivered:'Livrée',cancelled:'Annulée'} as Record<string,string>)[status]}</small></div>})}</div><div className="mp-chart-foot"><span>Revenu livré</span><b>{money(deliveredRevenue)}</b></div></div>
        <div className="panel mp-reminder-panel"><div className="mp-panel-head"><h2>À traiter</h2><span className="mp-reminder-dot"/></div><div className="mp-reminder"><span>⌁</span><div><b>{pendingOrders} commande(s) en attente</b><small>À confirmer avec les clients</small></div><button type="button" onClick={()=>setTab('orders')}>Voir →</button></div><div className="mp-reminder"><span>▤</span><div><b>{products.filter(p=>p.stock_quantity>0&&p.stock_quantity<=5).length} produits en stock faible</b><small>Vérifiez les quantités disponibles</small></div><button type="button" onClick={()=>setTab('products')}>Voir →</button></div><div className="mp-reminder"><span>⌖</span><div><b>{rates.length-confirmedRates} tarifs à vérifier</b><small>Livraison DHD · wilayas</small></div><button type="button" onClick={()=>setTab('delivery')}>Voir →</button></div></div>
        <div className="panel mp-recent-panel"><div className="mp-panel-head"><h2>Commandes récentes</h2><button className="mp-text-action" onClick={()=>setTab('orders')}>Toutes les commandes ↗</button></div>{orders.slice(0,5).map(order=><div className="mp-order-row" key={order.id}><span className="mp-order-icon">▣</span><div><b>Commande #{order.order_number}</b><small>{order.customer_name} · {order.wilaya}</small></div><strong>{money(order.total_dzd)}</strong><span className={'status '+(order.status==='delivered'?'success':order.status==='pending'?'warn':'')}>{statusLabels[order.status]||order.status}</span></div>)}{!orders.length&&<p className="muted">لا توجد طلبات بعد.</p>}</div>
        <div className="panel mp-top-products"><div className="mp-panel-head"><h2>منتجات المتجر</h2><button className="mp-text-action" onClick={()=>setTab('products')}>إدارة المنتجات ↗</button></div>{products.slice(0,5).map(product=><div className="mp-product-row" key={product.id}>{product.images?.[0]?<img src={product.images[0]} alt="" />:<span className="mp-product-placeholder">MP</span>}<div><b>{product.name}</b><small>{product.is_active&&product.storefront_visible?'منشور في المتجر':'غير منشور'}</small></div><strong>{money(product.price_dzd)}</strong></div>)}{!products.length&&<p className="muted">أضف أول منتج للكتالوج.</p>}</div>
      </div></>}

      {tab === 'products' && <>
        <div className="panel">
          <h2>{editingId ? 'Modifier le produit' : 'Ajouter un produit'}</h2>
          <form className="form" onSubmit={saveProduct}>
            <div className="admin-grid">
              <label className="field-label">Nom du produit<input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={140} /></label>
              <label className="field-label">Slug / URL<input className="field" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} placeholder="Généré depuis le nom" /></label>
              <label className="field-label">Prix (DA)<input className="field" type="number" min="0" step="1" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required /></label>
              <label className="field-label">Référence SKU<input className="field" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></label>
              <label className="field-label">Catégorie<select className="field" value={form.category_id} onChange={(event) => setForm({ ...form, category_id: event.target.value })}><option value="">Sans catégorie</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
              <label className="field-label">Stock (0 = non suivi)<input className="field" type="number" min="0" value={form.stock_quantity} onChange={(event) => setForm({ ...form, stock_quantity: event.target.value })} /></label>
            </div>
            <label className="field-label">Description courte<input className="field" value={form.short_description} onChange={(event) => setForm({ ...form, short_description: event.target.value })} maxLength={220} /></label>
            <label className="field-label">Description complète<textarea className="field" rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
            <label className="field-label">URLs des images (une URL par ligne)<textarea className="field" rows={3} value={form.images} onChange={(event) => setForm({ ...form, images: event.target.value })} placeholder="https://…" /></label>
            <div className="admin-actions">
              <label className="muted"><input type="checkbox" checked={form.is_featured} onChange={(event) => setForm({ ...form, is_featured: event.target.checked })} /> Mettre en avant</label>
              <label className="muted"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} /> Produit publié</label>
              <label className="muted"><input type="checkbox" checked={form.storefront_visible} onChange={(event) => setForm({ ...form, storefront_visible: event.target.checked })} /> Données vérifiées · afficher dans la boutique</label>
            </div>
            <div className="admin-actions"><button className="btn" disabled={busy}>{busy ? 'Enregistrement…' : editingId ? 'Enregistrer les modifications' : 'Ajouter le produit'}</button>{editingId && <button type="button" className="btn light" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Annuler</button>}</div>
          </form>
        </div>
        <div className="panel"><h2>Catalogue · {products.length} produits</h2>
          <label className="field-label">Rechercher un produit<input className="field" type="search" value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Nom, référence ou slug…" /></label>
          <div className="table-wrap"><table className="table"><thead><tr><th>Produit</th><th>Prix</th><th>Stock</th><th>Statut</th><th>Actions</th></tr></thead><tbody>
            {products.filter((product) => `${product.name} ${product.slug} ${product.sku || ''}`.toLowerCase().includes(productSearch.toLowerCase())).map((product) => <tr key={product.id}><td><strong>{product.name}</strong><br/><span className="muted">/{product.slug}</span></td><td>{money(product.price_dzd)}</td><td>{product.stock_quantity === 0 ? 'Non suivi' : product.stock_quantity}</td><td><span className={product.is_active && product.storefront_visible ? 'status success' : 'status warn'}>{!product.is_active ? 'Désactivé' : product.storefront_visible ? 'Visible en boutique' : 'À vérifier'}</span></td><td><div className="admin-actions"><button className="btn light small" onClick={() => editProduct(product)}>Modifier</button><button className="btn light small" onClick={() => copyLink(product.slug)}>Lien produit</button><button className="btn light small" onClick={() => toggleProduct(product)}>{product.is_active ? 'Masquer' : 'Publier'}</button><button className="btn light small" onClick={() => deleteProduct(product)}>Supprimer</button></div></td></tr>)}
          </tbody></table></div>
        </div>
      </>}

      {tab === 'orders' && <div className="panel"><h2>Commandes · {orders.length}</h2>
        <label className="field-label">Rechercher une commande<input className="field" type="search" value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Numéro, client, téléphone ou wilaya…" /></label>
        <div className="table-wrap"><table className="table"><thead><tr><th>N°</th><th>Client</th><th>Livraison</th><th>Articles</th><th>Total</th><th>Statut</th></tr></thead><tbody>
          {orders.filter((order) => `${order.order_number} ${order.customer_name} ${order.phone} ${order.wilaya} ${order.commune}`.toLowerCase().includes(orderSearch.toLowerCase())).map((order) => <tr key={order.id}><td>#{order.order_number}<br/><span className="muted">{new Date(order.created_at).toLocaleDateString('fr-FR')}</span></td><td>{order.customer_name}<br/><a className="text-link" href={'tel:' + order.phone}>{order.phone}</a></td><td>{order.wilaya} · {order.commune}<br/><span className="muted">{order.delivery_address}</span></td><td>{(order.order_items || []).map((item, index) => <div key={index}>{item.product_name} × {item.quantity}</div>)}</td><td>{money(order.total_dzd)}</td><td><select className="field" value={order.status} onChange={(event) => updateOrder(order, event.target.value)}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></td></tr>)}
        </tbody></table></div>
      </div>}

      {tab === 'delivery' && <div className="panel"><h2>Tarifs de livraison DHD · {rates.length} wilayas</h2><p className="muted">Les tarifs non confirmés restent indisponibles au checkout. Vérifiez les montants dans votre contrat DHD avant de les publier.</p>
        <div className="table-wrap"><table className="table"><thead><tr><th>Wilaya</th><th>Domicile (DA)</th><th>Stop Desk (DA)</th><th>État</th><th>Publication</th></tr></thead><tbody>
          {rates.map((rate) => <tr key={rate.id}><td><strong>{rate.wilaya}</strong></td><td><input className="field" type="number" min="0" defaultValue={rate.home_fee_dzd ?? ''} onBlur={(event) => { const value = event.target.value === '' ? null : Number(event.target.value); if (value !== rate.home_fee_dzd) void updateRate(rate, { home_fee_dzd: value }); }} /></td><td><input className="field" type="number" min="0" defaultValue={rate.stopdesk_fee_dzd ?? ''} onBlur={(event) => { const value = event.target.value === '' ? null : Number(event.target.value); if (value !== rate.stopdesk_fee_dzd) void updateRate(rate, { stopdesk_fee_dzd: value }); }} /></td><td><select className="field" value={rate.rate_status} onChange={(event) => updateRate(rate, { rate_status: event.target.value })}><option value="pending_confirmation">À confirmer</option><option value="confirmed">Confirmé</option><option value="unavailable">Indisponible</option></select></td><td><button className="btn light small" onClick={() => updateRate(rate, { is_active: !rate.is_active })}>{rate.is_active ? 'Désactiver' : 'Activer'}</button></td></tr>)}
        </tbody></table></div>
      </div>}

      {tab === 'categories' && <div className="panel"><h2>Catégories</h2>
        <form className="form" onSubmit={addCategory}><div className="admin-grid"><input className="field" placeholder="Nom de la catégorie" value={categoryForm.name} onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })} required /><input className="field" placeholder="Slug (facultatif)" value={categoryForm.slug} onChange={(event) => setCategoryForm({ ...categoryForm, slug: event.target.value })} /></div><button className="btn" disabled={busy}>Ajouter la catégorie</button></form>
        <div className="table-wrap"><table className="table"><thead><tr><th>Nom</th><th>Slug</th><th>État</th><th>Action</th></tr></thead><tbody>{categories.map((category) => <tr key={category.id}><td>{category.name}</td><td>{category.slug}</td><td>{category.is_active ? 'Active' : 'Masquée'}</td><td><button className="btn light small" onClick={() => toggleCategory(category)}>{category.is_active ? 'Masquer' : 'Activer'}</button></td></tr>)}</tbody></table></div>
      </div>}

      {tab === 'customers' && <div className="panel"><h2>Clients · {customerRows.length}</h2><p className="muted">Clients identifiés à partir des commandes reçues.</p><div className="table-wrap"><table className="table"><thead><tr><th>Client</th><th>Téléphone</th><th>Wilaya / Commune</th><th>Dernière commande</th><th>Commandes</th></tr></thead><tbody>{customerRows.map((customer) => { const count = orders.filter((order) => order.phone === customer.phone).length; return <tr key={customer.phone}><td><strong>{customer.customer_name}</strong></td><td><a className="text-link" href={'tel:' + customer.phone}>{customer.phone}</a></td><td>{customer.wilaya} · {customer.commune}</td><td>{new Date(customer.created_at).toLocaleDateString('fr-FR')}</td><td>{count}</td></tr>; })}</tbody></table></div></div>}
      {tab === 'analytics' && <><div className="stat-grid"><div className="stat"><span className="muted">Chiffre livré</span><strong>{money(deliveredRevenue)}</strong></div><div className="stat"><span className="muted">Valeur à traiter</span><strong>{money(pendingValue)}</strong></div><div className="stat"><span className="muted">Clients identifiés</span><strong>{customerRows.length}</strong></div><div className="stat"><span className="muted">Taux de confirmation livraison</span><strong>{orders.length ? Math.round(orders.filter((order) => order.status === 'delivered').length / orders.length * 100) + '%' : '—'}</strong></div></div><div className="panel"><h2>Répartition des commandes</h2><div className="table-wrap"><table className="table"><thead><tr><th>Statut</th><th>Nombre</th><th>Valeur totale</th></tr></thead><tbody>{Object.entries(statusLabels).map(([status, label]) => { const rows = orders.filter((order) => order.status === status); return <tr key={status}><td>{label}</td><td>{rows.length}</td><td>{money(rows.reduce((sum, order) => sum + Number(order.total_dzd || 0), 0))}</td></tr>; })}</tbody></table></div></div></>}
      {tab === 'landings' && <div className="panel"><p className="eyebrow">ACQUISITION & CAMPAGNES</p><h2>Landing Page Builder</h2><p className="muted">Créez des pages publicitaires dédiées à chaque produit, personnalisez le message et suivez les demandes entrantes.</p><div className="admin-actions"><a className="btn" href="/admin/landing-pages">Ouvrir le Landing Page Builder ↗</a><a className="btn light" href="/boutique">Voir la boutique ↗</a></div></div>}
      </section>
      <footer className="mp-admin-footer">MP PROFESSIONNEL MEUBLES <span>· Administration sécurisée par Supabase Auth & RLS</span></footer>
    </div>
    <AdminBottomNav />
  </main>;
}
