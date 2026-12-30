import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
export const dynamic = 'force-dynamic';
type OrderPayload={productId?:unknown;items?:unknown;landingPageId?:unknown;fullName?:unknown;phone?:unknown;wilaya?:unknown;commune?:unknown;address?:unknown;notes?:unknown;quantity?:unknown;deliveryMethod?:unknown};
const clean=(v:unknown)=>typeof v==='string'?v.trim():'';
export async function POST(request:Request){
 try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)return NextResponse.json({error:'Le service de commande est momentanément indisponible.'},{status:503});
  const body=await request.json() as OrderPayload;const fullName=clean(body.fullName);const phone=clean(body.phone);const wilaya=clean(body.wilaya);const commune=clean(body.commune);const address=clean(body.address);const notes=clean(body.notes);const method=body.deliveryMethod==='stopdesk'?'stopdesk':'home';
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const raw=Array.isArray(body.items)?body.items:[{productId:body.productId,quantity:body.quantity??1}];
  const items=raw.map((x)=>({product_id:clean((x as {productId?:unknown}).productId),quantity:Number((x as {quantity?:unknown}).quantity)}));
  const digits=phone.replace(/\D/g,'');
  if(!items.length||items.length>20||items.some(x=>!uuid.test(x.product_id)||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>20)||!fullName||fullName.length>100||digits.length<8||digits.length>15||wilaya.length<2||wilaya.length>80||commune.length<2||commune.length>100||(method==='home'&&address.length<5)||address.length>300||notes.length>500)
   return NextResponse.json({error:'Veuillez vérifier vos coordonnées, la livraison et les quantités.'},{status:400});
  const supabase=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await supabase.rpc('create_store_order',{p_customer_name:fullName,p_phone:phone,p_wilaya:wilaya,p_commune:commune,p_address:address||('Stop Desk - '+commune),p_notes:notes,p_items:items,p_delivery_method:method,p_landing_page_id:clean(body.landingPageId)||null});
  if(error){const msg=error.message||'';const safe=msg.includes('تعذر')||msg.includes('التوصيل')||msg.includes('متاح')||msg.includes('الكمية')||msg.includes('معلومات')||msg.includes('صالح')?msg:'Impossible de confirmer cette commande pour le moment. Veuillez réessayer.';return NextResponse.json({error:safe},{status:409})}
  const result=data as {order_number?:number;total_dzd?:number}|null;if(!result?.order_number)return NextResponse.json({error:'La commande n’a pas pu être confirmée.'},{status:500});
  return NextResponse.json({ok:true,orderNumber:result.order_number,totalDzd:result.total_dzd});
 }catch(error){console.error('order submission failed',error);return NextResponse.json({error:'Une erreur est survenue. Veuillez réessayer ou nous contacter.'},{status:500})}
}
