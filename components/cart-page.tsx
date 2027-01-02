'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import StoreHeader from '@/components/store-header';
import GeolocationButton from '@/components/geolocation-button';
import { isValidAlgerianPhone, PHONE_ERROR, STORE_PHONE, type GeoLocation } from '@/lib/order-client';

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
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [commune, setCommune] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [location, setLocation] = useState<GeoLocation | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showDetail, setShowDetail] = useState(false);
  const [showPromo, setShowPromo] = useState(false);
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
  useEffect(() => { setDiscount(0); setCouponMsg(''); }, [subtotal]);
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
    if (busy) return;
    const e: Record<string, string> = {};
    if (fullName.trim().length < 2) e.fullName = 'Écrivez votre nom et prénom.';
    if (!isValidAlgerianPhone(phone)) e.phone = PHONE_ERROR;
    if (!wilaya) e.wilaya = 'Choisissez votre wilaya pour voir les frais de livraison.';
    else if (fee === null) e.wilaya = 'Livraison non disponible pour cette wilaya avec ce mode. Essayez l’autre mode ou appelez-nous au ' + STORE_PHONE + '.';
    setErrors(e);
    if (!lines.length || unresolved || Object.keys(e).length) {
      setMessage(unresolved ? 'Retirez les produits indisponibles pour commander.' : 'Il manque des informations : corrigez les champs indiqués en rouge.');
      document.querySelector('.field-invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
      fullName: fullName.trim(), phone: phone.trim(), wilaya,
      commune: commune.trim(), address: method === 'home' ? address.trim() : '', notes: notes.trim(), location,
      deliveryMethod: method, website: fd.get('website'),
      couponCode: coupon.trim() || null, requestId: requestId.current, utm,
    };
    try {
      const response = await fetch('/api/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Commande impossible. Réessayez ou appelez-nous au ' + STORE_PHONE + '.');
      requestId.current = null;
      setSuccess({ orderNumber: result.orderNumber, totalDzd: result.totalDzd });
      save([]); form.reset(); setWilaya(''); setCoupon(''); setDiscount(0);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Erreur réseau. Vérifiez votre connexion et réessayez.');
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
          <form className="form" onSubmit={submit} noValidate>
            <div aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
              <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <p className="muted">Simple : votre nom, votre téléphone, votre wilaya — et c’est tout.</p>
            <label className="field-label">Nom et prénom *
              <input className={'field' + (errors.fullName ? ' field-invalid' : '')} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ex. Mohamed Benali" maxLength={100} autoComplete="name" />
              {errors.fullName && <span className="form-error" role="alert">{errors.fullName}</span>}</label>
            <label className="field-label">Téléphone *
              <input className={'field' + (errors.phone ? ' field-invalid' : '')} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Ex. 0553 18 66 50" inputMode="tel" maxLength={20} autoComplete="tel" />
              <span className="muted">10 chiffres : 05, 06 ou 07… (ou +213…)</span>
              {errors.phone && <span className="form-error" role="alert">{errors.phone}</span>}</label>
            <label className="field-label">Wilaya *
              <select className={'field field-big' + (errors.wilaya ? ' field-invalid' : '')} value={wilaya} onChange={(e) => setWilaya(e.target.value)}>
                <option value="">👆 Choisir votre wilaya</option>
                {rates.map((r) => <option key={r.wilaya} value={r.wilaya}>{r.wilaya}</option>)}
              </select>
              {rates.length > 0 && rates.length < 58 && <span className="muted">Livraison disponible pour {rates.length} wilayas pour le moment. Si la vôtre n’apparaît pas, appelez-nous au {STORE_PHONE}.</span>}
              {errors.wilaya && <span className="form-error" role="alert">{errors.wilaya}</span>}</label>
            <div className="field-label">Mode de livraison *
              <div className="choice-row" role="radiogroup" aria-label="Mode de livraison">
                <button type="button" role="radio" aria-checked={method === 'home'} className={'choice-btn' + (method === 'home' ? ' active' : '')} onClick={() => setMethod('home')}>🏠 À domicile<small>Le livreur vient chez vous</small></button>
                <button type="button" role="radio" aria-checked={method === 'stopdesk'} className={'choice-btn' + (method === 'stopdesk' ? ' active' : '')} onClick={() => setMethod('stopdesk')}>🏢 Bureau / Stop Desk<small>Vous récupérez au bureau</small></button>
              </div>
            </div>
            <GeolocationButton onLocation={setLocation} />
            {!showDetail
              ? <button type="button" className="optional-toggle" onClick={() => setShowDetail(true)}>+ Ajouter un détail (commune, adresse, note — facultatif)</button>
              : <>
                  <label className="field-label">Commune (facultatif)
                    <input className="field" value={commune} onChange={(e) => setCommune(e.target.value)} placeholder="Ex. Bab Ezzouar" maxLength={100} /></label>
                  {method === 'home' && <label className="field-label">Adresse (facultatif)
                    <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rue, bâtiment, repère…" maxLength={300} /></label>}
                  <label className="field-label">Note (facultatif)
                    <textarea className="field" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={500} /></label>
                </>}
            {!showPromo
              ? <button type="button" className="optional-toggle" onClick={() => setShowPromo(true)}>+ J’ai un code promo (facultatif)</button>
              : <>
                  <label className="field-label">Code promo
                    <span style={{ display: 'flex', gap: 8 }}>
                      <input className="field" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Votre code" />
                      <button type="button" className="btn" onClick={applyCoupon}>Appliquer</button>
                    </span></label>
                  {couponMsg && <p className="muted" role="status">{couponMsg}</p>}
                </>}
            <div className="bw-checkout-total"><span>Articles</span><b>{money(subtotal)}</b></div>
            {discount > 0 && <div className="bw-checkout-total"><span>Remise</span><b>−{money(discount)}</b></div>}
            <div className="bw-checkout-total"><span>Livraison{wilaya ? ' · ' + wilaya : ''}</span>
              <b>{fee === null ? (wilaya ? 'Non disponible' : 'Choisissez la wilaya') : money(fee)}</b></div>
            <div className="bw-checkout-total total"><span>Total à payer à la livraison</span>
              <b>{fee === null ? '—' : money(Math.max(subtotal - discount, 0) + fee)}</b></div>
            <p className="muted">Paiement en espèces à la livraison.{fee === null ? ' Le total s’affichera dès que vous choisirez votre wilaya.' : ''} Notre équipe vous appellera pour confirmer.</p>
            <button className="btn order-submit" disabled={busy}>
              {busy ? 'Envoi en cours…' : '✅ Envoyer ma commande'}</button>
            {(!fullName.trim() || !phone.trim() || !wilaya) && !busy && <p className="muted" role="status">Pour envoyer : nom, téléphone et wilaya suffisent.</p>}
            {unresolved && <p className="form-error" role="status">Retirez les produits indisponibles pour commander.</p>}
            {message && <p className="form-error" role="status">{message}</p>}
          </form>
        </section>
      </div>
    </main>);
}
