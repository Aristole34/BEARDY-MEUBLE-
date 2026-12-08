'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type Product = {
  id: string; name: string; slug: string; price_dzd: number; is_active: boolean;
  short_description: string | null; description: string | null; images: string[]; stock_quantity: number;
  category_id: string | null; is_featured: boolean; sku: string | null;
};
type Category = { id: string; name: string; slug: string; is_active: boolean };
type Order = {
  id: string; order_number: number; customer_name: string; phone: string; wilaya: string;
  commune: string; delivery_address: string; total_dzd: number; status: string; created_at: string;
  order_items: { product_name: string; quantity: number }[];
};
type Rate = {
  id: string; wilaya: string; fee_dzd: number; home_fee_dzd: number | null;
  stopdesk_fee_dzd: number | null; rate_status: string; is_active: boolean; source_note: string | null;
};

const money = (value: number) => Number(value || 0).toLocaleString('fr-FR') + ' DA';
const emptyForm = {
  name: '', slug: '', price: '', sku: '', category_id: '', stock_quantity: '0',
  short_description: '', description: '', images: '', is_featured: false, is_active: true
};
const statusLabels: Record<string, string> = {
  pending: 'En attente', confirmed: 'Confirm√©e', preparing: 'En pr√©paration',
  shipped: 'Exp√©di√©e', delivered: 'Livr√©e', cancelled: 'Annul√©e'
};

export default function Admin() {
  const [email, setEmail] = useState('');
  c∂ªßq´^