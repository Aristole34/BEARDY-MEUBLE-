import type { Metadata } from 'next';
import './globals.css';
import { MobileBottomNav } from '@/components/store-header';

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
  return <html lang="fr"><body>{children}<MobileBottomNav /><style>{`
    .mp-editorial-logo::before,
    .mp-editorial-logo::after,
    .mp-editorial-footer .mp-footer-brand::before,
    .mp-editorial-footer .mp-footer-brand::after {
      content: none !important;
      display: none !important;
    }
  `}</style></body></html>;
}
