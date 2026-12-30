import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://beardy-wood.vercel.app'),
  title: { default: 'Beardy Wood Algeria — Mobilier & décoration', template: '%s | Beardy Wood Algeria' },
  description: 'Découvrez l’univers Beardy Wood : mobilier, bois et aménagements en Algérie.',
  applicationName: 'Beardy Wood Algeria',
  openGraph: {
    type: 'website',
    locale: 'fr_DZ',
    siteName: 'Beardy Wood Algeria',
    title: 'Beardy Wood Algeria — Mobilier & décoration',
    description: 'Mobilier, bois et aménagements en Algérie.'
  },
  robots: { index: true, follow: true }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
