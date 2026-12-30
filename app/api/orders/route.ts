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
  website?: unknown;
  utm?: unknown;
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

    const body = await request.json() as OrderPayload;
    const fullName = clean(body.fullName);
    const phone = clean(body.phone);
    const phoneDigits = phone.replace(/\D/g, '');
    const wilaya = clean(body.wilaya);
    const commune = clean(body.commune);
    const address = clean(body.address);
    const notes = clean(body.notes);
    const website = clean(body.website);
    const requestId = clean(body.requestId);
    const method = body.deliveryMethod === 'stopdesk' ? 'stopdesk' : 'home';
    const raw = Array.isArray(body.items) ? body.items : [{ productId: body.productId, quantity: body.quantity ?? 1 }];
    const items = raw.map((item) => ({
      productId: clean((item as { productId?: unknown }).productId),
      quantity: Number((item as { quantity?: unknown }).quantity),
    }));
    const rawUtm = body.utm && typeof body.utm === 'object' ? body.utm as Record<string, unknown> : {};
    const utm = Object.fromEntries(utmKeys
      .map((key) => [key, clean(rawUtm[key]).slice(0, 200)] as const)
      .filter(([, value]) => Boolean(value)));

    if (website) {
      return NextResponse.json({ error: 'تعذر التحقق من الطلب. حاول مجدداً.' }, { status: 400 });
    }

    if (!items.length || items.length > 20
      || items.some((item) => !uuid.test(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)
      || !fullName || fullName.length > 100
      || !/^0[567][0-9]{8}$/.test(phoneDigits)
      || wilaya.length < 2 || wilaya.length > 80
      || commune.length < 2 || commune.length > 100
      || (method === 'home' && address.length < 5)
      || address.length > 300 || notes.length > 500
      || !uuid.test(requestId)) {
      return NextResponse.json({ error: 'يرجى إدخال رقم جزائري صحيح (05/06/07) والتحقق من معلومات الطلب.' }, { status: 400 });
    }

    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.rpc('create_store_order', {
      p_customer_name: fullName,
      p_phone: phone,
      p_wilaya: wilaya,
      p_commune: commune,
      p_address: address || ('Stop Desk - ' + commune),
      p_notes: notes,
      p_items: items.map((item) => ({ product_id: item.productId, quantity: item.quantity })),
      p_delivery_method: method,
      p_landing_page_id: clean(body.landingPageId) || null,
      p_idempotency_key: requestId,
      p_utm: utm,
    });

    if (error) {
      const message = error.message || '';
      const safe = message.includes('التوصيل') || message.includes('متاح') || message.includes('الكمية')
        || message.includes('معلومات') || message.includes('صالح') || message.includes('الهاتف')
        ? message
        : 'Impossible de confirmer cette commande pour le moment. Veuillez réessayer.';
      return NextResponse.json({ error: safe }, { status: 409 });
    }

    const result = data as { order_number?: number; total_dzd?: number } | null;
    if (!result?.order_number) {
      return NextResponse.json({ error: 'La commande n’a pas pu être confirmée.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, orderNumber: result.order_number, totalDzd: result.total_dzd });
  } catch (error) {
    console.error('order submission failed', error);
    return NextResponse.json({ error: 'Une erreur est survenue. Veuillez réessayer ou nous contacter.' }, { status: 500 });
  }
}
