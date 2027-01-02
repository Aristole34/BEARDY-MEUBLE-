'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import StoreHeader from '@/components/store-header';

type Line = { slug: string; quantity: number };
type Product = { id: string; slug: string; name: string; price_dzd: number; images: string[]; stock_quantity: number };
type Rate = { wilaya: string; home_fee_dzd: number | null; stopdesk_fee_dzd: number | null; fee_dzd: number | null };
const money = (v: number) => Number(v || 0).toLocaleString('fr-DZ') + ' DA';

function readCart(): Line[] {
  try {
    const v = JSON.parse(localStorage.getItem('beardy-cart') || '[]');
    if (!Array.isArray(v)) return [];
    const merged = new Map<string, number>();
    for (const x of v) {
      if (!x || typeof x.slug !== 'string') continue;
      const qty = Math.max(1, Math.min(20, Math.trunc(Number(x.quantity) || 1)));
      merged.set(x.slug, Math.min(20, (merged.get(x.slug) || 0) + qty));
    }
    return [...merged].map(([slug, quantity]) => ({ slug, quantity }));
  } catch { return []; }
}

export default function CartPage() {
  const [lines, setLines] = useState<Line[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [rates, setRates] = useState<Rate[]>([]);
  const [wilaya, setWilaya] = useState('');
  const [method, setMethod] = useState<'home' | 'stopdesk'>('home');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState<{ orderNumber: number; totalDzd: number } | null>(null);
  const [coupon, setCoupon] = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState('');
  const requestId = useRef<string | null>(null);

  useEffect(() => {
    setLines(readCart());
    const refresh = () => setLines(readCart());
    window.addEventListener('beardy-cart-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('beardy-cart-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const slugs = lines.map((x) => x.slug);
      const [p, r] = await Promise.all([
        slugs.length
          ? supabase.from('products').select('id,slug,name,price_dzd,images,stock_quantity')
            .in('slug', slugs).eq('is_active', true).eq('storefront_visible', true).gt('price_dzd', 0)
          : Promise.resolve({ data: [] as Product[] }),
        supabase.from('delivery_rates').select('wilaya,home_fee_dzd,stopdesk_fee_dzd,fee_dzd')
          .eq('is_active', true).eq('rate_status', 'confirmed').order('wilaya'),
      ]);
      if (live) { setProducts((p.data || []) as Product[]); setRates((r.data || []) as Rate[]); }
    })();
    return () => { live = false; };
  }, [lines]);

  const selected = rates.find((r) => r.wilaya === wilaya);
  const fee = selected
    ? (method === 'home' ? selected.home_fee_dzd : selected.stopdesk_fee_dzd) ?? selected.fee_dzd
    : null;
  const subtotal = useMemo(
    () => lines.reduce((s, l) => s + (products.find((p) => p.slug === l.slug)?.price_dzd || 0) * l.quantity, 0),
    [lines, products]);
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const unresolved = lines.some((l) => !products.find((p) => p.slug === l.slug));

  function save(next: Line[]) {
    setLines(next);
    localStorage.setItem('beardy-cart', JSON.stringify(next));
    window.dispatchEvent(new Event('beardy-cart-updated'));
  }
  const change = (slug: string, delta: number) =>
    save(lines.map((l) => l.slug === slug
      ? { ...l, quantity: Math.max(1, Math.min(20, l.quantity + delta)) } : l));
  const remove = (slug: string) => save(lines.filter((l) => l.slug !== slug));

  async function applyCoupon() {
    setCouponMsg(''); setDiscount(0);
    if (!coupon.trim()) return;
    const { data, error } = await supabase.rpc('validate_coupon', {
      p_code: coupon.trim(), p_subtotal_dzd: subtotal,
    });
    const result = data as { valid?: boolean; discount_dzd?: number; min_subtotal_dzd?: number } | null;
    if (error || !result?.valid) {
      setCouponMsg(result?.min_subtotal_dzd
        ? `Ce code demande un minimum de ${money(result.min_subtotal_dzd)}.`
        : 'Code invalide ou expiré.');
      return;
    }
    setDiscount(result.discount_dzd || 0);
    setCouponMsg(`Remise appliquée : −${money(result.discount_dzd || 0)}`);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!lines.length || unresolved || !wilaya || fee === null) {
      setMessage('Vérifiez le panier et choisissez une wilaya livrable.');
      return;
    }
    setBusy(true); setMessage('');
    const fd = new FormData(form);
    if (!requestId.current) requestId.current = crypto.randomUUID();
    const query = new URLSearchParams(window.location.search);
    const utm = Object.fromEntries(
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
        .map((key) => [key, query.get(key) || ''])
        .filter(([, value]) => Boolean(value)));
    const payload = {
      items: lines.map((l) => ({
        productId: products.find((p) => p.slug === l.slug)?.id, quantity: l.quantity,
      })),
      fullName: fd.get('fullName'), phone: fd.get('phone'), wilaya,
      commune: fd.get('commune'), address: fd.get('address'), notes: fd.get('notes'),
      deliveryMethod: method, website: fd.get('website'),
      couponCode: coupon.trim() || null, requestId: requestId.current, utm,
    };
    try {
      const response = await fetch('/api/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Commande impossible.');
      requestId.current = null;
      setSuccess({ orderNumber: result.orderNumber, totalDzd: result.totalDzd });
      save([]); form.reset(); setWilaya(''); setCoupon(''); setDiscount(0);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally { setBusy(false); }
  }

  if (success) return (
    <main className="bw-catalog shell"><StoreHeader />
      <div className="bw-empty">
        <p className="eyebrow">COMMANDE REÇUE · PAIEMENT À LA LIVRAISON</p>
        <h1>Merci ! Commande N° {success.orderNumber}</h1>
        <p>Préparez <b>{money(success.totalDzd)}</b> en espèces à la réception.
          Notre équipe vous contactera par téléphone pour confirmer avant préparation.</p>
        <Link className="btn" href="/boutique">Continuer mes achats ↗</Link>
      </div>
    </main>);

  if (!lines.length) return (
    <main className="bw-catalog shell"><StoreHeader />
      <div className="bw-breadcrumb"><Link href="/">Accueil</Link> / Panier</div>
      <div className="bw-empty"><p className="eyebrow">VOTRE SÉLECTION</p>
        <h1>Votre panier est vide.</h1>
        <p>Ajoutez les pièces qui vous plaisent pour préparer votre commande.</p>
        <Link className="btn" href="/boutique">Découvrir la boutique ↗</Link></div>
    </main>);

  return (
    <main className="bw-catalog shell">
      <div className="bw-breadcrumb"><Link href="/">Accueil</Link> / Panier</div>
      <div className="bw-catalog-head"><div>
        <p className="eyebrow">MP PROFESSIONNEL MEUBLES · COMMANDE</p>
        <h1>Votre panier.</h1><p>{count} article(s) sélectionné(s)</p>
      </div></div>
      <div className="bw-cart-layout">
        <section className="bw-cart-lines">
          {lines.map((line) => {
            const p = products.find((x) => x.slug === line.slug);
            if (!p) return (
              <div className="bw-cart-line" key={line.slug}>
                Produit indisponible ou retiré. <button onClick={() => remove(line.slug)}>Retirer</button>
              </div>);
            return (
              <article className="bw-cart-line" key={line.slug}>
                <div className="bw-cart-image">
                  {p.images?.[0] ? <img src={p.images[0]} alt={p.name} /> : null}
                </div>
                <div className="bw-cart-info">
                  <Link href={'/p/' + p.slug}><h2>{p.name}</h2></Link>
                  <span>{money(p.price_dzd)}</span>
                  {p.stock_quantity === 0 && <small>Fabriqué sur commande</small>}
                  <button onClick={() => remove(line.slug)}>Retirer</button>
                </div>
                <div className="bw-quantity">
                  <button onClick={() => change(line.slug, -1)} aria-label="Diminuer">−</button>
                  <b>{line.quantity}</b>
                  <button onClick={() => change(line.slug, 1)} aria-label="Augmenter">+</button>
                </div>
                <strong>{money(p.price_dzd * line.quantity)}</strong>
              </article>);
          })}
          <div className="bw-cart-subtotal"><span>Sous-total</span><b>{money(subtotal)}</b></div>
        </section>

        <section className="bw-checkout">
          <p className="eyebrow">FINALISER LA DEMANDE</p>
          <h2>Informations de livraison.</h2>
          <form className="form" onSubmit={submit}>
            <div aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
              <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <label className="field-label">Nom et prénom
              <input className="field" name="fullName" required minLength={2} maxLength={100} autoComplete="name" /></label>
            <label className="field-label">Téléphone
              <input className="field" name="phone" required inputMode="tel"
                placeholder="05XXXXXXXX ou +2135XXXXXXXX" autoComplete="tel" /></label>
            <div className="form-grid">
              <label className="field-label">Wilaya
                <select className="field" value={wilaya} onChange={(e) => setWilaya(e.target.value)} required>
                  <option value="">Choisir</option>
                  {rates.map((r) => <option key={r.wilaya}>{r.wilaya}</option>)}
                </select></label>
              <label className="field-label">Commune
                <input className="field" name="commune" required minLength={2} maxLength={100} /></label>
            </div>
            {rates.length > 0 && rates.length < 58 && (
              <p className="muted">Livraison confirmée pour {rates.length} wilayas pour le moment.
                Si votre wilaya n’apparaît pas, contactez-nous.</p>)}
            <label className="field-label">Livraison
              <select className="field" value={method}
                onChange={(e) => setMethod(e.target.value as 'home' | 'stopdesk')}>
                <option value="home">À domicile</option>
                <option value="stopdesk">Stop Desk</option>
              </select></label>
            {method === 'home'
              ? <label className="field-label">Adresse complète
                  <input className="field" name="address" required minLength={5} maxLength={300} /></label>
              : <input type="hidden" name="address" value="" />}
            <label className="field-label">Code promo (facultatif)
              <span style={{ display: 'flex', gap: 8 }}>
                <input className="field" value={coupon} onChange={(e) => setCoupon(e.target.value)}
                  placeholder="BIENVENUE10" />
                <button type="button" className="btn" onClick={applyCoupon}>Appliquer</button>
              </span></label>
            {couponMsg && <p className="muted" role="status">{couponMsg}</p>}
            <label className="field-label">Note (facultatif)
              <textarea className="field" name="notes" rows={3} maxLength={500} /></label>
            <div className="bw-checkout-total"><span>Articles</span><b>{money(subtotal)}</b></div>
            {discount > 0 && <div className="bw-checkout-total">
              <span>Remise</span><b>−{money(discount)}</b></div>}
            <div className="bw-checkout-total"><span>Livraison</span>
              <b>{fee === null ? 'À confirmer' : money(fee)}</b></div>
            <div className="bw-checkout-total total"><span>Total à payer à la livraison</span>
              <b>{fee === null ? 'À confirmer' : money(Math.max(subtotal - discount, 0) + fee)}</b></div>
            <p className="muted">Paiement en espèces à la livraison. Le montant et le délai
              sont confirmés par notre équipe avant préparation.</p>
            <button className="btn" disabled={busy || unresolved || fee === null || !wilaya}>
              {busy ? 'Envoi…' : 'Envoyer ma commande'}</button>
            {unresolved && <p className="form-error" role="status">
              Retirez les produits indisponibles pour commander.</p>}
            {message && <p className="form-error" role="status">{message}</p>}
          </form>
        </section>
      </div>
    </main>);
}
