import type { Metadata } from 'next';
import './globals.css';
import { MobileBottomNav } from '@/components/store-header';
import { LiquidRipple } from '@/components/liquid-ripple';
import { GlobalScrollMotion } from '@/components/global-scroll-motion';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://beardy-wood.vercel.app'),
  title: { default: 'Meuble Professionnel — Mobilier professionnel', template: '%s | Meuble Professionnel' },
  description: 'Découvrez Meuble Professionnel : mobilier professionnel et aménagements en Algérie.',
  applicationName: 'Meuble Professionnel',
  openGraph: {
    type: 'website',
    locale: 'fr_DZ',
    siteName: 'Meuble Professionnel',
    title: 'Meuble Professionnel — Mobilier professionnel',
    description: 'Mobilier professionnel et aménagements en Algérie.'
  },
  robots: { index: true, follow: true }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}<MobileBottomNav /><LiquidRipple /><GlobalScrollMotion /><style>{`
    .mp-editorial-logo::before,
    .mp-editorial-logo::after,
    .mp-editorial-footer .mp-footer-brand::before,
    .mp-editorial-footer .mp-footer-brand::after {
      content: none !important;
      display: none !important;
    }
  `}</style></body></html>;
}
