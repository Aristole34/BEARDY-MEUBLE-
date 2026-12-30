import Link from 'next/link';
import StoreHeader from '@/components/store-header';
export const metadata={title:'Suivi des commandes | MP Professionnel Meubles'};
export default function Orders(){return <main className="bw-catalog shell"><StoreHeader/><div className="bw-breadcrumb"><Link href="/">Accueil</Link> / Commandes</div><section className="bw-empty"><p className="eyebrow">SUIVI CLIENT</p><h1>Suivre votre commande</h1><p>Gardez votre numéro de commande à portée de main. Pour connaître son état, contactez notre équipe avec le numéro de commande et le téléphone utilisé lors de l’achat.</p><Link className="btn" href="/boutique">Retour à la boutique</Link></section></main>}
