import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://beardy-wood.vercel.app'),
  title: { default: 'MP Professionnel Meubles Algeria — Mobilier & décoration', template: '%s | MP Professionnel Meubles Algeria' },
  description: 'Découvrez une sélection de mobilier et de décoration aux lignes intemporelles. MP Professionnel Meubles Algeria, mobilier & décoration en Algérie.',
  applicationName: 'MP Professionnel Meubles Algeria',
  openGraph: {
    type: 'website',
    locale: 'fr_DZ',
    siteName: 'MP Professionnel Meubles Algeria',
    title: 'MP Professionnel Meubles Algeria — Mobilier & décoration',
    description: 'Mobilier professionnel et décoration en Algérie.'
  },
  robots: { index: true, follow: true }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
