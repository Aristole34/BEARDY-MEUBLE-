import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Beardy Wood — Mobilier & décoration', description: 'Mobilier contemporain et pièces soigneusement sélectionnées.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="fr"><body>{children}</body></html>; }
