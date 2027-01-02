'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import GeolocationButton from '@/components/geolocation-button';
import { isValidAlgerianPhone, PHONE_ERROR, STORE_PHONE, type GeoLocation } from '@/lib/order-client';

type Rate = { wilaya: string; home_fee_dzd: number | null; stopdesk_fee_dzd: number | null; fee_dzd: number | null };
type Props = { productId: string; productName: string; price: number; landingPageId?: string; hidePrice?: boolean };
type Errors = Partial<Record<'fullName' | 'phone' | 'wilaya', string>>;

const money = (value: number) => Number(value || 0).toLocaleString('fr-FR') + ' DA';

export default function OrderForm({ productId, productName, price, landingPageId, hidePrice }: Props) {
  const [rates, setRates] = useState<Rate[]>([]);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [wilaya, setWilaya] = useState('');
  const [commune, setCommune] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [location, setLocation] = useState<GeoLocation | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<'home' | 'stopdesk'>('home');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [coupon, setCoupon] = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState('');
  const [showDetail, setShowDetail] = useState(false);
  const [showPromo, setShowPromo] = useState(false);
  const requestId = useRef<string | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    supabase.from('delivery_rates')
      .select('wilaya,home_fee_dzd,stopdesk_fee_dzd,fee_dzd')
      .eq('is_active', true)
      .eq('rate_status', 'confirmed')
      .order('wilaya')
      .then(({ data }) => { if (active) { setRates((data || []) as Rate[]); setRatesLoading(false); } });
    return () => { active = false; };
  }, []);

  const selectedRate = rates.find((rate) => rate.wilaya === wilaya);
  const deliveryFee = selectedRate ? (deliveryMethod === 'home' ? selectedRate.home_fee_dzd : selectedRate.stopdesk_fee_dzd) ?? selectedRate.fee_dzd : null;
  const subtotal = price * quantity;
  const total = useMemo(() => deliveryFee === null ? null : Math.max(subtotal - discount, 0) + deliveryFee, [deliveryFee, subtotal, discount]);

  // A discount validated for one quantity must not survive a quantity change.
  useEffect(() => { setDiscount(0); setCouponMsg(''); }, [quantity]);

  function validate(): Errors {
    const e: Errors = {};
    if (fullName.trim().length < 2) e.fullName = 'Écrivez votre nom et prénom.';
    if (!isValidAlgerianPhone(phone)) e.phone = PHONE_ERROR;
    if (!wilaya) e.wilaya = 'Choisissez votre wilaya pour voir les frais de livraison.';
    else if (deliveryFee === null) e.wilaya = 'Livraison non disponible pour cette wilaya avec ce mode. Essayez l’autre mode ou appelez-nous au ' + STORE_PHONE + '.';
    return e;
  }
  const missing = Object.keys(validate()).length > 0;

  async function applyCoupon() {
    setCouponMsg(''); setDiscount(0);
    if (!coupon.trim()) { setCouponMsg('Écrivez d’abord votre code promo.'); return; }
    const { data, error } = await supabase.rpc('validate_coupon', {
      p_code: coupon.trim(), p_subtotal_dzd: subtotal,
    });
    const result = data as { valid?: boolean; discount_dzd?: number; min_subtotal_dzd?: number } | null;
    if (error || !result?.valid) {
      setCouponMsg(result?.min_subtotal_dzd
        ? `Ce code demande un minimum de ${money(result.min_subtotal_dzd)}.`
        : 'Code invalide ou expiré. Vérifiez l’orthographe ou laissez le champ vide.');
      return;
    }
    setDiscount(result.discount_dzd || 0);
    setCouponMsg(`Remise appliquée : −${money(result.discount_dzd || 0)}`);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      setMessage('Il manque des informations : corrigez les champs indiqués en rouge.');
      document.querySelector('.field-invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setBusy(true);
    setMessage('');
    setSuccess(false);
    if (!requestId.current) requestId.current = crypto.randomUUID();
    const query = new URLSearchParams(window.location.search);
    const utm = Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
      .map((key) => [key, query.get(key) || ''])
      .filter(([, value]) => Boolean(value)));
    const payload = {
      productId,
      landingPageId: landingPageId || null,
      fullName: fullName.trim(), phone: phone.trim(), wilaya,
      commune: commune.trim(), address: deliveryMethod === 'home' ? address.trim() : '',
      notes: notes.trim(), quantity, deliveryMethod,
      website: honeypot.current?.value || '',
      requestId: requestId.current,
      couponCode: coupon.trim() || null,
      location,
      utm
    };
    try {
      if (landingPageId) void supabase.from('landing_page_events').insert({ landing_page_id: landingPageId, event_type: 'order_start' });
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Impossible d’envoyer la commande. Réessayez ou appelez-nous au ' + STORE_PHONE + '.');
      setSuccess(true);
      requestId.current = null;
      setMessage('Demande reçue · Commande N° ' + result.orderNumber + ' · Total à payer à la livraison : ' + money(result.totalDzd || 0) + '. Notre équipe vous contactera pour confirmer.');
      setFullName(''); setPhone(''); setWilaya(''); setCommune(''); setAddress(''); setNotes('');
      setLocation(null); setQuantity(1); setCoupon(''); setDiscount(0); setErrors({});
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erreur réseau. Vérifiez votre connexion et réessayez.');
    } finally {
      setBusy(false);
    }
  }

  const err = (key: keyof Errors) => errors[key] ? <span className="form-error" role="alert">{errors[key]}</span> : null;
  const cls = (key: keyof Errors) => 'field' + (errors[key] ? ' field-invalid' : '');

  return <form className="form" onSubmit={submit} noValidate>
    <div aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0, 0, 0, 0)' }}><label>Website<input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <h3>Commander cette pièce</h3>
    <p className="muted">Simple : votre nom, votre téléphone, votre wilaya — et c’est tout. Paiement en espèces à la livraison.</p>
    <div className="form-grid">
      <label className="field-label">Nom et prénom *
        <input className={cls('fullName')} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ex. Mohamed Benali" maxLength={100} autoComplete="name" />
        {err('fullName')}</label>
      <label className="field-label">Téléphone *
        <input className={cls('phone')} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Ex. 0553 18 66 50" inputMode="tel" maxLength={20} autoComplete="tel" />
        <span className="muted">10 chiffres : 05, 06 ou 07… (ou +213…)</span>{err('phone')}</label>
    </div>
    <label className="field-label">Wilaya *
      <select className={cls('wilaya') + ' field-big'} value={wilaya} onChange={(e) => setWilaya(e.target.value)} disabled={ratesLoading}>
        <option value="">{ratesLoading ? 'Chargement des wilayas…' : '👆 Choisir votre wilaya'}</option>
        {rates.map((rate) => <option key={rate.wilaya} value={rate.wilaya}>{rate.wilaya}</option>)}
      </select>
      {!ratesLoading && rates.length > 0 && rates.length < 58 && <span className="muted">Livraison disponible pour {rates.length} wilayas pour le moment. Si la vôtre n’apparaît pas, appelez-nous au {STORE_PHONE}.</span>}
      {err('wilaya')}</label>
    <div className="field-label">Mode de livraison *
      <div className="choice-row" role="radiogroup" aria-label="Mode de livraison">
        <button type="button" role="radio" aria-checked={deliveryMethod === 'home'} className={'choice-btn' + (deliveryMethod === 'home' ? ' active' : '')} onClick={() => setDeliveryMethod('home')}>🏠 À domicile<small>Le livreur vient chez vous</small></button>
        <button type="button" role="radio" aria-checked={deliveryMethod === 'stopdesk'} className={'choice-btn' + (deliveryMethod === 'stopdesk' ? ' active' : '')} onClick={() => setDeliveryMethod('stopdesk')}>🏢 Bureau / Stop Desk<small>Vous récupérez au bureau</small></button>
      </div>
    </div>
    <GeolocationButton onLocation={setLocation} />
    <div className="field-label">Quantité
      <div className="qty-stepper">
        <button type="button" aria-label="Diminuer" onClick={() => setQuantity(Math.max(1, quantity - 1))}>−</button>
        <b>{quantity}</b>
        <button type="button" aria-label="Augmenter" onClick={() => setQuantity(Math.min(20, quantity + 1))}>+</button>
      </div>
    </div>
    {!showDetail
      ? <button type="button" className="optional-toggle" onClick={() => setShowDetail(true)}>+ Ajouter un détail (commune, adresse, note — facultatif)</button>
      : <>
          <div className="form-grid">
            <label className="field-label">Commune (facultatif)
              <input className="field" value={commune} onChange={(e) => setCommune(e.target.value)} placeholder="Ex. Bab Ezzouar" maxLength={100} autoComplete="address-level2" /></label>
            <label className="field-label">Note (facultatif)<input className="field" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Précision utile…" maxLength={500} /></label>
          </div>
          {deliveryMethod === 'home' && <label className="field-label">Adresse (facultatif)
            <textarea className="field" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rue, bâtiment, repère proche…" maxLength={300} rows={2} autoComplete="street-address" /></label>}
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
    <div className="order-summary">
      <div className="summary-row"><span>{productName} × {quantity}</span><strong>{hidePrice ? 'Prix confirmé par téléphone' : money(subtotal)}</strong></div>
      {discount > 0 && <div className="summary-row"><span>Remise</span><strong>−{money(discount)}</strong></div>}
      <div className="summary-row"><span>Livraison {wilaya ? '· ' + wilaya + (deliveryMethod === 'home' ? ' · domicile' : ' · Stop Desk') : ''}</span><strong>{deliveryFee === null ? (wilaya ? 'Non disponible' : 'Choisissez la wilaya') : money(deliveryFee)}</strong></div>
      <div className="summary-row summary-total"><span>Total à payer à la livraison</span><strong>{hidePrice ? 'À confirmer' : total === null ? '—' : money(total)}</strong></div>
      <span className="muted">{total === null && !hidePrice ? 'Le total s’affichera dès que vous choisirez votre wilaya. ' : ''}Le montant définitif est confirmé par notre équipe avant expédition.</span>
    </div>
    <button className="btn order-submit" type="submit" disabled={busy || ratesLoading}>
      {busy ? 'Envoi en cours…' : 'Confirmer ma demande'}
    </button>
    {missing && !busy && <p className="muted" role="status">Pour envoyer, complétez les champs obligatoires (*) ci-dessus{!wilaya ? ' — commencez par choisir votre wilaya' : ''}.</p>}
    {!ratesLoading && rates.length === 0 && <div className="notice">Les tarifs de livraison ne sont pas encore disponibles en ligne. Appelez-nous au {STORE_PHONE} pour commander.</div>}
    {message && <div className={success ? 'notice form-success' : 'notice form-error'} role="status">{message}</div>}
    <p className="muted">Paiement à la livraison · Aucun compte client nécessaire.</p>
  </form>;
}
