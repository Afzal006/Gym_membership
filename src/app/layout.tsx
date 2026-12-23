import type { Metadata } from 'next';
import './globals.css';
import { GYM_CONTENT } from '@/data/gym';

export const metadata: Metadata = {
  title: `${GYM_CONTENT.brandName} — Build Your Stronger Self`,
  description: GYM_CONTENT.heroSubtitle,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Commissioner:wght@400;600;700&family=Red+Hat+Display:wght@700;800;900&family=Red+Hat+Mono:wght@500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-surface font-body text-on-surface antialiased selection:bg-primary selection:text-on-primary">
        {children}
      </body>
    </html>
  );
}
