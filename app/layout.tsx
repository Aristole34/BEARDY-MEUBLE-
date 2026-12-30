import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://mp-professionnel-meubles.vercel.app'),
  title: { default: 'MP Professionnel Meubles — Mobilier professionnel', template: '%s | MP Professionnel Meubles' },
  description: 'Découvrez MP Professionnel Meubles : mobilier professionnel et aménagements en Algérie.',
  applicationName: 'MP Professionnel Meubles',
  openGraph: {
    type: 'website',
    locale: 'fr_DZ',
    siteName: 'MP Professionnel Meubles',
    title: 'MP Professionnel Meubles — Mobilier professionnel',
    description: 'Mobilier professionnel et aménagements en Algérie.'
  },
  robots: { index: true, follow: true }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
