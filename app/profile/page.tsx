import Link from 'next/link';
import StoreHeader from '@/components/store-header';
export const metadata={title:'Mon espace | MP Professionnel Meubles'};
export default function Profile(){return <main className="bw-catalog shell"><StoreHeader/><div className="bw-breadcrumb"><Link href="/">Accueil</Link> / Mon espace</div><section className="bw-empty"><p className="eyebrow">MP PROFESSIONNEL MEUBLES</p><h1>Votre espace client</h1><p>Vous pouvez commander sans créer de compte. Pour suivre une commande, utilisez votre numéro de commande et le téléphone communiqué à notre équipe.</p><div className="bw-detail-actions"><Link className="btn" href="/orders">Suivre une commande</Link><Link className="btn light" href="/boutique">Continuer mes achats</Link></div></section></main>}
