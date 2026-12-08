'use client';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
export default function LandingTracker({pageId}:{pageId:string}){useEffect(()=>{void supabase.from('landing_page_events').insert({landing_page_id:pageId,event_type:'view'})},[pageId]);return null}

