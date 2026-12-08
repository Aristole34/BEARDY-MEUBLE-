'use client';
import { supabase } from '@/lib/supabase';
export default function LandingCTA({pageId,label,accent}:{pageId:string;label:string;accent:string}){
 return <a href="#order" onClick={()=>{void supabase.from('landing_page_events').insert({landing_page_id:pageId,event_type:'cta_click'})}} style={{display:'inline-flex',alignItems:'center',gap:14,padding:'17px 25px',background:accent,color:'#fff',borderRadius:999,textDecoration:'none',fontWeight:700,boxShadow:'0 12px 28px rgba(0,0,0,.12)'}}>{label} <span aria-hidden="true">↗</span></a>;
}
