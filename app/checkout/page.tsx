import {redirect} from 'next/navigation';
export const metadata={title:'Finaliser ma commande | Beardy Meuble'};
export default function Checkout(){redirect('/panier')}
