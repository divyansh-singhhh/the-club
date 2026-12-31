import type { ReactNode } from 'react';
import { UnifrakturMaguntia, EB_Garamond, Courier_Prime } from 'next/font/google';
import './globals.css';

const gothic = UnifrakturMaguntia({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-gothic',
});

const garamond = EB_Garamond({
  subsets: ['latin'],
  variable: '--font-serif',
});

const mono = Courier_Prime({
  weight: ['400', '700'],
  subsets: ['latin'],
  variable: '--font-mono',
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${gothic.variable} ${garamond.variable} ${mono.variable}`}>
      <body className="club-bg min-h-screen text-[#2c2119] antialiased selection:bg-[#6e1f27] selection:text-[#f5edd8]">
        {children}
      </body>
    </html>
  );
}
