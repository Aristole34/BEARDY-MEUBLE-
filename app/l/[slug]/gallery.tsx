'use client';
import { useState } from 'react';
export default function LandingGallery({images,productName}:{images:string[];productName:string}){
 const [active,setActive]=useState(0);
 if(!images.length)return <div className="dz-lp-gallery dz-lp-gallery-empty"><span>BEARDY MEUBLE</span></div>;
 return <div className="dz-lp-gallery"><div className="dz-lp-gallery-main" key={images[active]}><img src={images[active]} alt={productName+' — photo '+(active+1)}/><span className="dz-lp-gallery-count">{active+1} / {images.length}</span></div>{images.length>1?<div className="dz-lp-thumbs">{images.map((src,i)=><button type="button" key={src+i} className={active===i?'active':''} onClick={()=>setActive(i)} aria-label={'Voir photo '+(i+1)}><img src={src} alt=""/></button>)}</div>:null}</div>;
}