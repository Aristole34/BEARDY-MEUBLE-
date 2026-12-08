import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://beardy-wood.vercel.app'),
  title: { default: 'Beardy Wood — Mobilier & décoration', template: '%s | Beardy Wood' },
  description: 'Découvrez une sélection de mobilier et de décoration aux lignes intemporelles. Beardy Wood, mobilier & décoration en Algérie.',
  applicationName: 'Beardy Wood',
  openGraph: {
    type: 'website',
    locale: 'fr_DZ',
    siteName: 'Beardy Wood',
    title: 'Beardy Wood — Mobilier & décoration',
    description: 'Des pièces qui donnent une âme à votre espace.'
  },
  robots: { index: true, follow: true }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
