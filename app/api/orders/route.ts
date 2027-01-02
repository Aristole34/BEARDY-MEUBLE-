import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

type OrderPayload = {
  productId?: unknown;
  items?: unknown;
  landingPageId?: unknown;
  fullName?: unknown;
  phone?: unknown;
  wilaya?: unknown;
  commune?: unknown;
  address?: unknown;
  notes?: unknown;
  quantity?: unknown;
  deliveryMethod?: unknown;
  requestId?: unknown;
  couponCode?: unknown;
  website?: unknown;
  utm?: unknown;
  location?: unknown;
};

const clean = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

export async function POST(request: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      return NextResponse.json({ error: 'Le service de commande est momentanément indisponible.' }, { status: 503 });
    }

    let body: OrderPayload;
    try { body = await request.json() as OrderPayload; }
    catch { return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 }); }
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
    }
    const fullName = clean(body.fullName);
    // Accept 05/06/07…, +2135… and 002135…; store the local 0X form.
    let phoneDigits = clean(body.phone).replace(/\D/g, '');
    if (phoneDigits.startsWith('00213')) phoneDigits = '0' + phoneDigits.slice(5);
    else if (phoneDigits.startsWith('213') && phoneDigits.length === 12) phoneDigits = '0' + phoneDigits.slice(3);
    const phone = phoneDigits;
    const wilaya = clean(body.wilaya);
    // Commune/address are optional in the simplified form: sensible defaults
    // keep the RPC satisfied without blocking the customer.
    const commune = clean(body.commune) || wilaya;
    const rawLocation = body.location && typeof body.location === 'object'
      ? body.location as { latitude?: unknown; longitude?: unknown; accuracy?: unknown } : null;
    const lat = Number(rawLocation?.latitude), lng = Number(rawLocation?.longitude);
    const hasLocation = rawLocation !== null && Number.isFinite(lat) && Number.isFinite(lng)
      && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    const mapsLink = hasLocation ? `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}` : '';
    const address = clean(body.address) || mapsLink;
    const locationNote = hasLocation
      ? `📍 Position du client : ${mapsLink}${Number.isFinite(Number(rawLocation?.accuracy)) ? ` (précision ~${Math.round(Number(rawLocation?.accuracy))} m)` : ''}`
      : '';
    const notes = [clean(body.notes), locationNote].filter(Boolean).join('\n').slice(0, 900);
    const website = clean(body.website);
    const requestId = clean(body.requestId);
    if (body.deliveryMethod !== undefined && body.deliveryMethod !== 'home' && body.deliveryMethod !== 'stopdesk') {
      return NextResponse.json({ error: 'Mode de livraison invalide.' }, { status: 400 });
    }
    const method = body.deliveryMethod === 'stopdesk' ? 'stopdesk' : 'home';
    const couponCode = clean(body.couponCode).toUpperCase().slice(0, 40) || null;
    const raw = Array.isArray(body.items) ? body.items : [{ productId: body.productId, quantity: body.quantity ?? 1 }];
    const items = raw.map((item) => {
      const it = (item && typeof item === 'object') ? item as { productId?: unknown; quantity?: unknown } : {};
      return { productId: clean(it.productId), quantity: Number(it.quantity) };
    });
    const rawUtm = body.utm && typeof body.utm === 'object' ? body.utm as Record<string, unknown> : {};
    const utm = Object.fromEntries(utmKeys
      .map((key) => [key, clean(rawUtm[key]).slice(0, 200)] as const)
      .filter(([, value]) => Boolean(value)));

    if (website) {
      return NextResponse.json({ error: 'Vérification impossible. Réessayez.' }, { status: 400 });
    }

    const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
    if (!items.length || items.length > 20
      || items.some((item) => !uuid.test(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)) {
      return bad('Produit ou quantité invalide. Actualisez la page et réessayez.');
    }
    if (fullName.length < 2 || fullName.length > 100) return bad('Écrivez votre nom et prénom.');
    if (!/^0[567][0-9]{8}$/.test(phoneDigits)) {
      return bad('Numéro invalide : 10 chiffres commençant par 05, 06 ou 07 (ex. 0553 18 66 50), ou +213 suivi du numéro sans le 0.');
    }
    if (wilaya.length < 2 || wilaya.length > 80) return bad('Choisissez votre wilaya.');
    if (commune.length > 100 || address.length > 300) return bad('Adresse trop longue. Raccourcissez-la et réessayez.');
    if ((clean(body.landingPageId) !== '' && !uuid.test(clean(body.landingPageId))) || !uuid.test(requestId)) {
      return bad('Demande invalide. Actualisez la page et réessayez.');
    }

    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.rpc('create_store_order_v2', {
      p_customer_name: fullName,
      p_phone: phone,
      p_wilaya: wilaya,
      p_commune: commune,
      p_address: address || (method === 'stopdesk' ? 'Stop Desk - ' + commune : 'À confirmer par téléphone'),
      p_notes: notes,
      p_items: items.map((item) => ({ product_id: item.productId, quantity: item.quantity })),
      p_delivery_method: method,
      p_landing_page_id: clean(body.landingPageId) || null,
      p_idempotency_key: requestId,
      p_utm: utm,
      p_coupon_code: couponCode,
    });

    if (error) {
      const message = error.message || '';
      const safe = message.includes('الخصم') && message.includes('أدنى')
        ? 'Ce code promo demande un montant minimum plus élevé.'
        : message.includes('الخصم')
        ? 'Code promo invalide ou expiré. Retirez-le ou vérifiez-le, puis réessayez.'
        : message.includes('الهاتف')
        ? 'Numéro invalide : 10 chiffres commençant par 05, 06 ou 07.'
        : message.includes('غير منشور') || message.includes('الهبوط')
        ? 'Ce produit n’est plus disponible à la commande. Choisissez un autre modèle ou appelez-nous.'
        : message.includes('التوصيل') || message.includes('متاح')
        ? 'Livraison non disponible pour cette wilaya pour le moment. Appelez-nous au 0553 18 66 50 pour commander.'
        : 'Impossible de confirmer cette commande pour le moment. Réessayez ou appelez-nous au 0553 18 66 50.';
      return NextResponse.json({ error: safe }, { status: 409 });
    }

    const result = data as { order_number?: number; total_dzd?: number; discount_dzd?: number } | null;
    if (!result?.order_number) {
      return NextResponse.json({ error: 'La commande n’a pas pu être confirmée.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, orderNumber: result.order_number, totalDzd: result.total_dzd, discountDzd: result.discount_dzd || 0 });
  } catch (error) {
    console.error('order submission failed', error);
    return NextResponse.json({ error: 'Une erreur est survenue. Réessayez ou appelez-nous au 0553 18 66 50.' }, { status: 500 });
  }
}
