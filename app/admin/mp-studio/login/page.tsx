"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {supabase} from "@/lib/supabase";
import "../studio.css";
export default function MPStudioLogin(){
 const router=useRouter();
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [show,setShow]=useState(false);
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();if(busy)return;
  setBusy(true);setError("");
  try{
   const {data,error:authError}=await supabase.auth.signInWithPassword({email:email.trim(),password});
   if(authError){setError(authError.message==="Invalid login credentials"?"Adresse e-mail ou mot de passe incorrect.":authError.message);return;}
   if(!data.user){setError("Connexion non confirmée. Réessayez.");return;}
   const {data:member,error:memberError}=await supabase.from("admin_users").select("user_id,role").eq("user_id",data.user.id).maybeSingle();
   if(memberError){await supabase.auth.signOut();setError("Authentification réussie, mais vérification du rôle impossible : "+memberError.message);return;}
   if(!member){await supabase.auth.signOut();setError("Ce compte existe, mais il n’est pas autorisé dans admin_users. Demandez à l’administrateur principal de lui attribuer un accès.");return;}
   window.location.replace("/admin/mp-studio");
  }catch(err){setError(err instanceof Error?err.message:"Une erreur inattendue a interrompu la connexion.");}
  finally{setBusy(false);}
 };
 return <main className="mp2-login"><div className="mp2-login-glow"/><section className="mp2-login-card"><div className="mp2-login-brand"><span className="mp2-mark">MP</span><div><b>MEUBLE</b><small>PROFESSIONNEL · STUDIO</small></div></div><div className="mp2-eyebrow">ESPACE PRIVÉ</div><h1>Bienvenue<br/>dans votre studio.</h1><p>Connectez-vous avec l’adresse e-mail et le mot de passe de votre compte administrateur.</p><form onSubmit={submit}><label>Adresse e-mail<input type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Adresse e-mail du compte admin"/></label><label>Mot de passe<div className="mp2-password"><input type={show?"text":"password"} required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" onClick={()=>setShow(!show)}>{show?"Masquer":"Afficher"}</button></div></label>{error&&<div className="mp2-alert" role="alert">{error}</div>}<button className="mp2-login-submit" disabled={busy}>{busy?"Connexion…":"Se connecter"} <span>↗</span></button></form><small className="mp2-login-foot">Connexion chiffrée · Accès réservé aux administrateurs autorisés</small></section></main>;
}