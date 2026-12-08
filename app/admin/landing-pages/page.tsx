'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
type Product={id:string;name:string;slug:string;price_dzd:number;images:string[];is_active:boolean;short_description:string|null;description:string|null};
type LandingPage={id:string;product_id:string;slug:string;status:'draft'|'published';headline:string;subheadline:string;body:string;cta_text:string;hero_image_url:string|null;accent_color:string;background_color:string;layout_style:'editorial'|'minimal'|'bold';show_price:boolean;show_delivery_note:boolean;published_at:string|null;products:Product};
type EventRow={landing_page_id:string;event_type:string}; type OrderRow={landing_page_id:string|null;total_dzd:number;status:string}; type Metrics={views:number;clicks:number;orders:number;revenue:number};
type LayoutStyle='editorial'|'minimal'|'bold';
const initialForm={headline:'',subheadline:'',body:'',cta_text:'Commander maintenant',hero_image_url:'',accent_color:'#9a7658',background_color:'#f4efe7',layout_style:'editorial' as LayoutStyle,show_price:true,show_delivery_note:true,slug:''};
const money=(v:number)=>Number(v||0).toLocaleString('fr-FR')+' DA';
export default function LandingPagesAdmin(){
 const [userId,setUserId]=useState<string|null>(null),[pages,setPages]=useState<LandingPage[]>([]),[products,setProducts]=useState<Product[]>([]),[events,setEvents]=useState<EventRow[]>([]),[orders,setOrders]=useState<OrderRow[]>(¶»§q«^