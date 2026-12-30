"use client";
import { useState } from 'react';
export default function ProductGallery({images,productName}:{images:string[];productName:string}) {
 const [failed,setFailed]=useState<string[]>([]);
 const usable=images.filter((src)=>!failed.includes(src));
 return <div className="bw-detail-gallery">{usable.length ? <><div className="bw-detail-main"><img src={usable[0]} alt={productName} onError={()=>setFailed((old)=>[...old,usable[0]])}/></div>{usable.slice(1,5).map((src,index)=><div className="bw-detail-thumb" key={src+index}><img src={src} alt={productName+' — vue '+(index+2)} loading="lazy" onError={()=>setFailed((old)=>[...old,src])}/></div>)}</> : <div className="bw-detail-main bw-no-product-image" role="img" aria-label="Photo du produit non disponible">Photo bientôt disponible</div>}</div>;
}
