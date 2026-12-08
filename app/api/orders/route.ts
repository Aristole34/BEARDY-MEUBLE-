import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

type OrderPayload = {
  productId?: unknown;
  landingPageId?: unknown;
  fullName?: unknown;
  phone?: unknown;
  wilaya?: unknown;
  commune?: unknown;
  address?: unknown;
  notes?: unknown;
  quantity?: unknown;
  deliveryMethod?: unknown;
};

const clean = (value: unknown) => typeof value === 'string' ? value.trim() : '';

export async function POST(request: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      return NextResponse.json({ error: 'Le service de commande est momentanément indisponible.' }, { status: 503 });
    }

    const body = await request.json() as OrderPayload;
    const productId = clean(body.productId);
    const landingPageId = clean(body.landingPageId);
    const fullName = clean(body.fullName);
    const phone = clean(body.phone);
    const wilaya = clean(body.wilaya);
    const commune = clean(body.commune);
    const address = clean(body.address);
    const notes = clean(body.notes);
    const deliveryMethod = body.deliveryMethod === 'stopdesk' ? 'stopdesk' : 'home';
    const quantity = Number(body.quantity);

    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const phoneDigits = phone.replace(/\D/g, '');
    if (!uuid.test(productId) || (landingPageId && !uuid.test(landingPageId)) || fullName.length < 2 || fullName.length > 100 ||
        phoneDigits.length < 8 || phoneDigits.length > 15 || wilaya.length < 2 ||
        wilaya.length > 80 || commune.length < 2 || commune.length > 100 ||
        (deliveryMethod === 'home' && address.length < 5) || address.length > 300 ||
        !Number.isInteger(quantity) || quantity < 1 || quantity > 20 || notes.length > 500) {
      return NextResponse.json({ error: 'Veuillez vérifier le nom, le téléphone, la wilaya, la commune et la quantité.' }, { status: 400 });
    }

    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.rpc('create_store_order', {
      p_customer_name: fullName,
      p_phone: phone,
      p_wilaya: wilaya,
      p_commune: commune,
      p_address: address || ('Stop Desk - ' + commune),
      p_notes: notes,
      p_items: [{ product_id: productId, quantity }],
      p_delivery_method: deliveryMethod,
      p_landing_page_id: landingPageId || null
    });

    if (error) {
      const message = error.message || '';
      const safeMessage = message.includes('تعذر') || message.includes('التوصيل') || message.includes('متاح') ||
        message.includes('الكمية') || message.includes('معلومات') || message.includes('صالح')
        ? message : 'Impossible de confirmer cette commande pour le moment. Veuillez réessayer.';
      return NextResponse.json({ error: safeMessage }, { status: 409 });
    }

    const result = data as { order_number?: number; total_dzd?: number } | null;
    if (!result?.order_number) {
      return NextResponse.json({ error: 'La commande n’a pas pu être confirmée. Veuillez réessayer.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, orderNumber: result.order_number, totalDzd: result.total_dzd });
  } catch (error) {
    console.error('order submission failed', error);
    return NextResponse.json({ error: 'Une erreur est survenue. Veuillez réessayer ou nous contacter.' }, { status: 500 });
  }
}
