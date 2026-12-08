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
  const¶»§q«^