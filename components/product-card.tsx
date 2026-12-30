'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type Product = {id:string;name:string;slug:string;price:number;image:string;description:string;stock:number};
const money=(value:number)=>Number(value||0).toLocaleString('fr-DZ')+' DA';
export default function ProductCard({product}:{product:Product}) {
 const [favorite,setFavorite]=useState(false); const [added,setAdded]=useState(false);
 useEffect(()=>{try{const ids=JSON.parse(localStorage.getItem('beardy-favorites')||'[]');setFavorite(Array.isArray(ids)&&ids.includes(product.slug));}catch{}},[product.slug]);
 function toggleFavorite(){let ids:string[]=[];try{const value=JSON.parse(localStorage.getItem('beardy-favorites')||'[]');if(Array.isArray(value))ids=value;}catch{}const next=ids.includes(product.slug)?ids.filter(x=>x!==product.slug):[...ids,product.slug];localStorage.setItem('beardy-favorites',JSON.stringify(next));setFavorite(next.includes(product.slug));window.dispatchEvent(new Event('beardy-favorites-updated'));}
 function add(){let cart:{slug:string;quantity:number}[]=[];try{const value=JSON.parse(localStorage.getItem('beardy-cart')||'[]');if(Array.isArray(value))cart=value;}catch{}const line=cart.find(x=>x.slug===product.slug);if(line)line.quantity=Math.min(20,line.quantity+1);else cart.push({slug:product.slug,quantity:1});localStorage.setItem('beardy-cart',JSON.stringify(cart));window.dispatchEvent(new Event('beardy-cart-updated'));setAdded(true);window.setTimeout(()=>setAdded(false),1200);}
 return <article className="bw-product-card"><div className="bw-product-media"><Link href={'/p/'+product.slug} aria-label={'Voir '+product.name}>{product.image?<img src={product.image} alt={product.name} loading="lazy"/>:<span className="bw-no-image">BEARDY</span>}</Link><button type="button" className={'bw-favorite'+(favorite?' active':'')} onClick={toggleFavorite} aria-label={favorite?'Retirer des favoris':'Ajouter aux favoris'}>{favorite?'♥':'♡'}</button></div><div className="bw-product-meta"><div><Link href={'/p/'+product.slug}><h3>{product.name}</h3></Link><p>{product.description||'Design contemporain · Beardy Meuble'}</p></div><strong>{money(product.price)}</strong></div><div className="bw-product-actions"><Link href={'/p/'+product.slug}>Voir le produit ↗</Link><button type="button" onClick={add}>{added?'Ajouté ✓':'Ajouter au panier +'}</button></div></article>;
}
