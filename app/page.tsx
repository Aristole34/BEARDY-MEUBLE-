import { supabase } from '@/lib/supabase';
import EditorialHome from '@/components/editorial-home';
export const revalidate=60;
export default async function Home(){
 const [{data:categories},{data:rows}]=await Promise.all([
  supabase.from('categories').select('id,name,slug').eq('is_active',true).order('sort_order'),
  supabase.from('products').select('id,name,slug,price_dzd,images,short_description,is_featured,category_id,stock_quantity').eq('is_active',true).order('created_at',{ascending:false}).limit(100)
 ]);
 const categoryById=new Map((categories||[]).map(c=>[c.id,c.name]));
 const products=(rows||[]).map(p=>({slug:p.slug,name:p.name,category:categoryById.get(p.category_id)||'Mobilier',price:Number(p.price_dzd||0),image:p.images?.[0]||'',featured:Boolean(p.is_featured)}));
 return <main className="bm-site"><EditorialHome products={products}/></main>;
}
