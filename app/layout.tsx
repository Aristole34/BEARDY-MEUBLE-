import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://beardy-meuble.vercel.app'),
  title: { default: 'Beardy Meuble — Mobilier & décoration', template: '%s | Beardy Meuble' },
  description: 'Découvrez une sélection de mobilier et de décoration aux lignes intemporelles. Beardy Meuble, mobilier & décoration en Algérie.',
  applicationName: 'Beardy Meuble',
  openGraph: {
    type: 'website',
    locale: 'fr_DZ',
    siteName: 'Beardy Meuble',
    title: 'Beardy Meuble — Mobilier & décoration',
    description: 'Des meubles qui donnent du caractère à votre intérieur.'
  },
  robots: { index: true, follow: true }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
