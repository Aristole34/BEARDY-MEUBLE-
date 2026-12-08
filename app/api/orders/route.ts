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
      return NextResponse.json({ error: 'Le service de commande est momentanÃ©ment indisponible.' }, { status: 503 });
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
    if (!uuid.test(productId) || (landingPageId &&¶»§q«^