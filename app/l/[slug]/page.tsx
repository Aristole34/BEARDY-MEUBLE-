import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import OrderForm from '@/app/p/[slug]/order-form';
import LandingTracker from './tracker';
import LandingCTA from './cta';
type Props={params:Promise<{slug:string}>};
async function getPage(slug:string){const{data}=await supabase.from('landing_pages').select('id,slug,status,headline,subheadline,body,cta_text,hero_image_url,accent_color,background_color,layout_style,show_price,show_delivery_note,products!inner(id,name,slug,price_dzd,images,is_active,short_description,description)').eq('slug',slug).eq('status','published').maybeSingle();return data}
export async function generateMetadata({params}:Props):Promise<Metadata>{const{slug}=await params;const p=await getPage(slug);if(!p)return{title:'Page introuvable | Beardy Wood'};const product=p.products as unknown as {name:string;images:string[];short_description:string|null};return{title:p.headline+' | Beardy Wood',description:p.subheadline||product.short_description||'DÃ©couvrez notre sÃ©lection Beardy Wood.',openGraph:{title:p.headline+' | Beardy Wood',description:p.subheadline||'',images:p.hero_image_url?[p.hero_image_url]:(product.images?.[0]?[product.images[0]]:[])}}}
export default async function LandingPage({params}:Props){const{slug}=await params;const page=await getPage(slug);if(!page)notFound();const product=page.products as unknown as {id:string;name:string;price_dzd:¶»§q«^