'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import AdminBottomNav from '../../_components/AdminBottomNav';

type Category = { id: string; name: string };
type Product = {
  id: string; name: string; slug: string; price_dzd: number; sku: string | null;
  category_id: string | null; stock_quantity: number | null; short_description: string | null;
  description: string | null; images: string[] | null; is_featured: boolean;
  is_active: boolean; storefront_visible: boolean;
};
const slugify = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState({ name: '', slug: '', price: '', sku: '', category_id: '', stock: '0', short: '', description: '', images: '', featured: false, active: false, visible: false });

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!alive) return;
      if (!data.user) { router.replace('/admin'); return; }
      const { data: member } = await supabase.from('admin_users').select('user_id').eq('user_id', data.user.id).maybeSingle();
      if (!member) { await supabase.auth.signOut(); router.replace('/admin'); return; }
      const [{ data: product, error }, { data: cats }] = await Promise.all([
        supabase.from('products').select('id,name,slug,price_dzd,sku,category_id,stock_quantity,short_description,description,images,is_featured,is_active,storefront_visible').eq('id', params.id).single(),
        supabase.from('categories').select('id,name').order('sort_order')
      ]);
      if (!alive) return;
      if (error || !product) setNotice('Produit introuvable ou accès refusé.');
      else {
        const p = product as Product;
        setForm({ name: p.name || '', slug: p.slug || '', price: String(p.price_dzd ?? 0), sku: p.sku || '', category_id: p.category_id || '', stock: String(p.stock_quantity ?? 0), short: p.short_description || '', description: p.description || '', images: (p.images || []).join('\n'), featured: !!p.is_featured, active: !!p.is_active, visible: !!p.storefront_visible });
      }
      setCategories(cats || []);
      setReady(true);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [params.id, router]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const slug = slugify(form.slug || form.name);
    const price = Number(form.price);
    const stock = Number(form.stock);
    if (!form.name.trim() || !slug || !Number.isInteger(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      setNotice('Vérifiez le nom, l’URL, le prix et le stock.');
      return;
    }
    setBusy(true); setNotice('');
    const images = form.images.split('\n').map((item) => item.trim()).filter(Boolean);
    const { error } = await supabase.from('products').update({
      name: form.name.trim(), slug, price_dzd: price, sku: form.sku.trim() || null,
      category_id: form.category_id || null, stock_quantity: stock,
      short_description: form.short.trim() || null, description: form.description.trim() || null,
      images, is_featured: form.featured, is_active: form.active,
      storefront_visible: form.visible, updated_at: new Date().toISOString()
    }).eq('id', params.id);
    if (error) setNotice('Enregistrement impossible : ' + error.message);
    else { setNotice('Produit mis à jour. La synchronisation de sa page de vente est assurée par la base de données.'); router.refresh(); }
    setBusy(false);
  };

  if (!ready) return <main className="shell"><section className="admin"><div className="panel">Vérification des autorisations…</div></section></main>;
  return <main className="shell mp-admin-shell"><div className="mp-admin-main">
    <header className="mp-admin-topbar"><Link className="mp-admin-crumb" href="/admin/products">MP / Administration / Produits / Modifier</Link><Link className="btn light small" href="/admin/products">Retour au catalogue</Link></header>
    <section className="admin"><div className="admin-head"><div><div className="eyebrow">CATALOGUE · ÉDITION</div><h1>Modifier le produit</h1><p className="muted">Mettez à jour les informations, les images, le stock et la visibilité.</p></div></div>
      {notice && <div className="notice" role="status">{notice}</div>}
      {loading ? <div className="panel">Chargement du produit…</div> : <form className="panel form" onSubmit={save}>
        <div className="admin-grid">
          <label className="field-label">Nom du produit<input className="field" required maxLength={140} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label>
          <label className="field-label">URL du produit<input className="field" required value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })}/></label>
          <label className="field-label">Prix (DA)<input className="field" type="number" min="0" step="1" required value={form.price} onChange={e => setForm({ ...form, price: e.target.value })}/></label>
          <label className="field-label">Référence SKU<input className="field" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })}/></label>
          <label className="field-label">Catégorie<select className="field" value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}><option value="">Sans catégorie</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="field-label">Stock disponible<input className="field" type="number" min="0" step="1" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })}/></label>
        </div>
        <label className="field-label">Description courte<input className="field" maxLength={240} value={form.short} onChange={e => setForm({ ...form, short: e.target.value })}/></label>
        <label className="field-label">Description complète<textarea className="field" rows={5} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></label>
        <label className="field-label">Images du produit — une URL par ligne<textarea className="field" rows={5} value={form.images} onChange={e => setForm({ ...form, images: e.target.value })} placeholder="https://…"/></label>
        <div className="admin-actions"><label><input type="checkbox" checked={form.featured} onChange={e => setForm({ ...form, featured: e.target.checked })}/> Produit mis en avant</label><label><input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })}/> Produit actif</label><label><input type="checkbox" checked={form.visible} onChange={e => setForm({ ...form, visible: e.target.checked })}/> Visible dans la boutique</label></div>
        <div className="admin-actions"><button className="btn" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer les modifications'}</button><Link className="btn light" href="/admin/products">Annuler</Link></div>
      </form>}
    </section>
  </div><AdminBottomNav/></main>;
}
