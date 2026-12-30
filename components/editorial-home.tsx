"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Heart, Home, Menu, Package, Search, ShoppingBag, SlidersHorizontal, UserRound } from "lucide-react";

type Product = { slug:string; name:string; category:string; price:number; image:string; featured?:boolean; demo?:boolean };
type CartLine = { slug:string; quantity:number };
const money=(value:number)=>new Intl.NumberFormat("fr-DZ",{maximumFractionDigits:0}).format(value)+" DA";
function readCart():CartLine[]{try{const value=JSON.parse(localStorage.getItem("beardy-cart")||"[]");return Array.isArray(value)?value:[]}catch{return[]}}
function ProductTile({product}:{product:Product}){
 const [favorite,setFavorite]=useState(false),[added,setAdded]=useState(false),[imageFailed,setImageFailed]=useState(false);
 useEffect(()=>{try{const ids=JSON.parse(localStorage.getItem("beardy-favorites")||"[]");setFavorite(Array.isArray(ids)&&ids.includes(product.slug))}catch{}},[product.slug]);
 function toggleFavorite(){let ids:string[]=[];try{const v=JSON.parse(localStorage.getItem("beardy-favorites")||"[]");if(Array.isArray(v))ids=v}catch{}const next=ids.includes(product.slug)?ids.filter(x=>x!==product.slug):[...ids,product.slug];localStorage.setItem("beardy-favorites",JSON.stringify(next));setFavorite(next.includes(product.slug));window.dispatchEvent(new Event("beardy-favorites-updated"))}
 function add(){if(product.demo)return;const cart=readCart();const line=cart.find(x=>x.slug===product.slug);if(line)line.quantity=Math.min(20,line.quantity+1);else cart.push({slug:product.slug,quantity:1});localStorage.setItem("beardy-cart",JSON.stringify(cart));window.dispatchEvent(new Event("beardy-cart-updated"));setAdded(true);window.setTimeout(()=>setAdded(false),1100)}
 return <article className="oak-product">
  <div className="oak-product-photo"><Link href={"/p/"+product.slug} aria-label={"Voir "+product.name}>{product.image&&!imageFailed?<Image src={product.image} alt={product.name} fill sizes="(max-width:700px) 46vw, 240px" unoptimized onError={()=>setImageFailed(true)}/>:<span className="oak-no-photo" aria-label="Image indisponible">MP</span>}</Link>
   <button type="button" className={"oak-heart"+(favorite?" active":"")} onClick={toggleFavorite} aria-label={favorite?"Retirer des favoris":"Ajouter aux favoris"}><Heart size={18} fill={favorite?"currentColor":"none"}/></button>
   {product.demo?<span className="oak-demo">DÉMO</span>:null}
  </div>
  <div className="oak-product-info"><Link href={"/p/"+product.slug}><h3>{product.name}</h3></Link><strong>{money(product.price)}</strong>{product.demo?<small>Aperçu non commandable</small>:null}</div>
  {!product.demo?<button className={"oak-add"+(added?" added":"")} onClick={add}>{added?<><Check size={15}/> Ajouté</>:<><ShoppingBag size={15}/> Ajouter au panier</>}</button>:null}
 </article>
}
function MiniCart({products}:{products:Product[]}){
 const [cart,setCart]=useState<CartLine[]>([]);
 useEffect(()=>{const refresh=()=>setCart(readCart());refresh();window.addEventListener("beardy-cart-updated",refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener("beardy-cart-updated",refresh);window.removeEventListener("storage",refresh)}},[]);
 const count=cart.reduce((s,x)=>s+Math.max(0,Number(x.quantity)||0),0),total=cart.reduce((s,x)=>s+(products.find(p=>p.slug===x.slug)?.price||0)*x.quantity,0),first=products.find(p=>p.slug===cart[0]?.slug);
 if(!count)return null;
 return <Link className="oak-cart-float" href="/panier"><span className="oak-cart-thumb">{first?.image?<Image src={first.image} alt="" fill sizes="42px" unoptimized/>:<ShoppingBag size={18}/>}</span><span><b>{count} article{count>1?"s":""} dans le panier</b><strong>{money(total)}</strong></span><em>Voir panier <ArrowRight size={15}/></em></Link>
}
export default function EditorialHome({products}:{products:Product[]}){
 const [category,setCategory]=useState("Tout"),[query,setQuery]=useState(""),[slide,setSlide]=useState(0),[cartCount,setCartCount]=useState(0),[heroImageFailed,setHeroImageFailed]=useState(false);
 const touchStart=useRef<number|null>(null);
 const categories=useMemo(()=>["Tout",...Array.from(new Set(products.map(p=>p.category).filter(Boolean)))],[products]);
 const filtered=useMemo(()=>products.filter(p=>(category==="Tout"||p.category===category)&&(!query||p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))),[products,category,query]);
 const featured=useMemo(()=>{const list=products.filter(p=>p.image&&p.price>0);const picks=list.filter(p=>p.featured);return(picks.length?picks:list).slice(0,5)},[products]);
 const current=featured[slide]||featured[0];\n useEffect(()=>{setHeroImageFailed(false)},[current?.slug]);
 const popular=useMemo(()=>filtered.filter(p=>p.image&&p.price>0).slice(0,10),[filtered]);
 useEffect(()=>{if(featured.length<2)return;const id=window.setInterval(()=>setSlide(v=>(v+1)%featured.length),5000);return()=>window.clearInterval(id)},[featured.length]);
 useEffect(()=>{const refresh=()=>setCartCount(readCart().reduce((s,x)=>s+Number(x.quantity||0),0));refresh();window.addEventListener("beardy-cart-updated",refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener("beardy-cart-updated",refresh);window.removeEventListener("storage",refresh)}},[]);
 const phone=(process.env.NEXT_PUBLIC_BEARDY_PHONE||"").replace(/[^0-9+]/g,"");
 return <div className="oak-app">
  <header className="oak-header"><Link href="/" className="oak-logo" aria-label="MP Professionnel Meubles Algeria accueil"><img src="/mp-professionnel-meubles.svg" alt="MP Professionnel Meubles Algeria" className="mp-brand-logo"/></Link><Link href="/panier" className="oak-header-cart" aria-label="Panier"><ShoppingBag size={21}/>{cartCount>0?<b>{cartCount}</b>:null}</Link></header>
  <form className="oak-search-row" action="/boutique"><label className="oak-search"><Search size={19}/><input name="q" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher meubles, décor…"/></label><button type="submit" className="oak-filter" aria-label="Ouvrir la boutique et les filtres"><SlidersHorizontal size={19}/></button></form>
  <nav className="oak-category-chips" aria-label="Catégories">{categories.map(name=><button type="button" key={name} className={category===name?"active":""} onClick={()=>setCategory(name)}>{name}</button>)}</nav>
  {current?<section className="oak-hero" onTouchStart={e=>{touchStart.current=e.touches[0]?.clientX??null}} onTouchEnd={e=>{if(touchStart.current===null)return;const delta=(e.changedTouches[0]?.clientX??touchStart.current)-touchStart.current;if(Math.abs(delta)>35)setSlide(v=>delta<0?(v+1)%featured.length:(v-1+featured.length)%featured.length);touchStart.current=null}}>
   <div className="oak-hero-image">{current.image&&!heroImageFailed?<Image src={current.image} alt={current.name} fill priority sizes="(max-width:700px) 100vw, 900px" unoptimized onError={()=>setHeroImageFailed(true)}/>:<div className="oak-hero-image-fallback" role="img" aria-label="Collection MP Professionnel Meubles"><span>MP</span><small>PROFESSIONNEL MEUBLES · ALGERIA</small></div>}<div className="oak-hero-shade"/><div className="oak-hero-copy"><span>MP PROFESSIONNEL MEUBLES · ALGERIA</span><h1>Le confort<br/>au quotidien.</h1><p>Découvrez des meubles pensés pour votre espace.</p><Link href="/boutique">Découvrir <ArrowRight size={16}/></Link></div></div>
   {featured.length>1?<div className="oak-dots">{featured.map((p,i)=><button type="button" key={p.slug} className={i===slide?"active":""} onClick={()=>setSlide(i)} aria-label={"Bannière "+(i+1)}/>)}</div>:null}
  </section>:<div className="oak-empty">Les produits seront bientôt disponibles.</div>}
  <section className="oak-popular"><div className="oak-section-title"><h2>{category==="Tout"?"Sélection populaire":category}</h2><Link href="/boutique">Voir tout <ArrowRight size={15}/></Link></div>
   {popular.length?<div className="oak-product-rail">{popular.map(p=><ProductTile key={p.slug} product={p}/>)}</div>:<div className="oak-empty">Aucun produit dans cette sélection.</div>}
  </section>
  <footer className="oak-footer"><span>MP PROFESSIONNEL MEUBLES ALGERIA</span><Link href="/boutique">Explorer la boutique</Link>{phone?<a href={"tel:"+phone}>Nous appeler</a>:null}</footer>
  <nav className="oak-bottom-nav" aria-label="Navigation mobile"><Link className="active" href="/"><Home size={20}/><span>Accueil</span></Link><Link href="/boutique"><Package size={20}/><span>Boutique</span></Link><Link href="/favoris"><Heart size={20}/><span>Favoris</span></Link><Link href="/panier"><ShoppingBag size={20}/><span>Panier</span></Link></nav>
  <MiniCart products={products}/>
 </div>
}
