'use client';
import type { CSSProperties } from 'react';
import { supabase } from '@/lib/supabase';
export default function LandingCTA({pageId,label,accent}:{pageId:string;label:string;accent:string}){
 return <a className="dz-lp-primary" href="#order" style={{'--dz-cta':accent} as CSSProperties} onClick={()=>{void supabase.from('landing_page_events').insert({landing_page_id:pageId,event_type:'cta_click'})}}>{label}<span aria-hidden="true">↗</span></a>;
}