import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import ProductCard from '@/components/product-card';
import StoreHeader from '@/components/store-header';
import { demoCategories, demoProducts } from '@/lib/demo-products';
export const revalidate=60;
type Props={searchParams:Promise<{category?:string;q?:string;sort?:string}>};
export default async function Boutique({searchParams}:Props){
 const params=await searchParams;
 const [{data:categoryRows},{data:rows}]=await Promise.all([
  supabase.from('categories').select('id,name,slug').eq('is_active',true).order('sort_order'),
  supabase.from('products').select('id,name,slug,price_dzd,images,short_description,is_featured,category_id,stock_quantity').eq('is_active',true).order('created_at',{ascending:false}).limit(100)
 ]);
 const categories=categoryRows?.length?categoryRows:demoCategories;
 const active=categories.find(c=>c.slug===params.category);
 const q=(params.q||'').trim().toLocaleLowerCase();
 const live=(rows||[]).filter(p=>(!params.category||p.category_id===active?.id)&&(!q||[p.name,p.short_description].some(v=>(v||'').toLocaleLowerCase().includes(q)))).map(p=>({id:p.id,name:p.name,slug:p.slug,price:Number(p.price_dzd||0),image:p.images?.[0]||'',description:p.short_description||'',stock:Number(p.stock_quantity||0),demo:false}));
 const samples=demoProducts.filter(p=>(!params.category||p.category===active?.name)&&(!q||[p.name,p.category].some(v=>v.toLocaleLowerCase().includes(q)))).map(p=>({...p,description:'Aperçu visuel uniquement',stock:0}));
 let products=[...live,...samples];
 if(params.sort==='price-asc')products.sort((a,b)=>a.price-b.price);
 if(params.sort==='price-desc')products.sort((a,b)=>b.price-a.price);
 return <main className="bw-catalog shell"><StoreHeader/><div className="bw-breadcrumb"><Link href="/">Accueil</Link> / Boutique</div><div className="bw-catalog-head"><div><p className="eyebrow">BEARDY MEUBLE · COLLECTIONS</p><h1>{active?.name||'La boutique'}</h1><p>Découvrez les pièces disponibles et trouvez le meuble qui correspond à votre espace.</p></div><span>{products.length} produit(s)</span></div>
 <form className="bw-catalog-tools" action="/boutique"><input className="field" type="search" name="q" placeholder="Rechercher un meuble…" defaultValue={params.q||''}/><select className="field" name="sort" defaultValue={params.sort||'recent'}><option value="recent">Plus récents</option><option value="price-asc">Prix croissant</option><option value="price-desc">Prix décroissant</option></select><button className="btn small">Rechercher</button></form>
 <div className="bw-catalog-chips"><Link className={!params.category?'active':''} href="/boutique">Tout voir</Link>{categories.map(c=><Link className={params.category===c.slug?'active':''} key={c.id} href={'/boutique?category='+encodeURIComponent(c.slug)}>{c.name}</Link>)}</div>
 {products.length?<><p className="bw-demo-note">Les fiches marquées « Démo » sont des aperçus visuels non commandables. Les produits réels proviennent du catalogue administrateur.</p><div className="bw-products-grid">{products.map(p=><ProductCard key={p.id} product={p}/>)}</div></>:<div className="bw-empty"><h2>Aucun produit trouvé.</h2><p>Essayez une autre catégorie ou une recherche différente.</p><Link className="btn light" href="/boutique">Réinitialiser les filtres</Link></div>}
 </main>;
}
