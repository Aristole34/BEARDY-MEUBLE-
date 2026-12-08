'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';

type Rate = { wilaya: string; home_fee_dzd: number | null; stopdesk_fee_dzd: number | null; fee_dzd: number | null };
type Props = { productId: string; productName: string; price: number; landingPageId?: string };

const money = (value: number) => Number(value || 0).toLocaleString('fr-FR') + ' DA';

export default function OrderForm({ productId, productName, price, landingPageId }: Props) {
  const [rates, setRates] = useState<Rate[]>([]);
  const [wilaya, setWilaya] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'home' | 'stopdesk'>('home');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.from('delivery_rates')
      .select('wilaya,home_fee_dzd,stopdesk_fee_dzd,fee_dzd')
      .eq('is_active', true)
      .eq('rate_status', 'confirmed')
      .order('wilaya')
      .then(({ data }) => { if (active) setRates((data || []) as Rate[]); });
    return () => { active = false; };
  }, []);

  const selectedRate = rates.find((rate) => rate.wilaya === wilaya);
  const deliveryFee = selectedRate ? (deliveryMethod === 'home' ? selectedRate.home_fee_dzd : selectedRate.stopdesk_fee_dzd) ?? selectedRate.fee_dzd : null;
  const subtotal = price * quantity;
  const total = useMemo(() => deliveryFee === null ? null : subtotal + deliveryFee, [deliveryFee, subtotal]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage('');
    setSuccess(false);
    const formData = new FormData(form);
    const payload = {
      productId,
      landingPageId: landingPageId || null,
      fullName: formData.get('fullName'),
      phone: formData.get('phone'),
      wilaya,
      commune: formData.get('commune'),
      address: formData.get('address'),
      notes: formData.get('notes'),
      quantity,
      deliveryMethod
    };

    try {
      if (landingPageId) void supabase.from('landing_page_events').insert({ landing_page_id: landingPageId, event_type: 'order_start' });
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Impossible d’envoyer la commande.');
      setSuccess(true);
      setMessage('Demande reçue · Commande N° ' + result.orderNumber + '. Notre équipe vous contactera pour confirmer.');
      form.reset();
      setWilaya('');
      setQuantity(1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erreur réseau. Réessayez.');
    } finally {
      setBusy(false);
    }
  }

  return <form className="form" onSubmit={submit}>
    <h3>Commander cette pièce</h3>
    <div className="form-grid">
      <label className="field-label">Nom et prénom<input className="field" name="fullName" placeholder="Votre nom complet" required minLength={2} maxLength={100} autoComplete="name" /></label>
      <label className="field-label">Téléphone<input className="field" name="phone" placeholder="05 / 06 / 07…" required inputMode="tel" pattern="[0-9+ ()-]{8,20}" autoComplete="tel" /></label>
    </div>
    <div className="form-grid">
      <label className="field-label">Wilaya
        <select className="field" value={wilaya} onChange={(event) => setWilaya(event.target.value)} required>
          <option value="">Choisir votre wilaya</option>
          {rates.map((rate) => <option key={rate.wilaya} value={rate.wilaya}>{rate.wilaya}</option>)}
        </select>
      </label>
      <label className="field-label">Commune<input className="field" name="commune" placeholder="Votre commune" required minLength={2} maxLength={100} autoComplete="address-level2" /></label>
    </div>
    <label className="field-label">Mode de livraison
      <select className="field" value={deliveryMethod} onChange={(event) => setDeliveryMethod(event.target.value as 'home' | 'stopdesk')}>
        <option value="home">À domicile</option>
        <option value="stopdesk">Bureau / Stop Desk</option>
      </select>
    </label>
    {deliveryMethod === 'home' && <label className="field-label">Adresse de livraison<textarea className="field" name="address" placeholder="Rue, bâtiment, repère…" required minLength={5} maxLength={300} rows={2} autoComplete="street-address" /></label>}
    <div className="form-grid">
      <label className="field-label">Quantité<input className="field" type="number" min="1" max="20" value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.min(20, Number(event.target.value) || 1)))} /></label>
      <label className="field-label">Note (facultatif)<input className="field" name="notes" placeholder="Précision utile…" maxLength={500} /></label>
    </div>
    <div className="order-summary">
      <div className="summary-row"><span>{productName} × {quantity}</span><strong>{money(subtotal)}</strong></div>
      <div className="summary-row"><span>Livraison {wilaya ? '· ' + wilaya : ''}</span><strong>{deliveryFee === null ? 'À confirmer' : money(deliveryFee)}</strong></div>
      <div className="summary-row summary-total"><span>Total estimé</span><strong>{total === null ? 'À confirmer' : money(total)}</strong></div>
      <span className="muted">Le montant définitif est confirmé par notre équipe avant expédition.</span>
    </div>
    <button className="btn" type="submit" disabled={busy || rates.length === 0 || !wilaya || deliveryFee === null}>
      {busy ? 'Envoi en cours…' : 'Confirmer ma demande'}
    </button>
    {rates.length === 0 && <div className="notice">Les tarifs de livraison confirmés ne sont pas encore disponibles. Contactez-nous pour connaître les modalités.</div>}
    {message && <div className={success ? 'notice form-success' : 'notice form-error'} role="status">{message}</div>}
    <p className="muted">Paiement à la livraison · Aucun compte client nécessaire.</p>
  </form>;
}
