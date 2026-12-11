import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  variable: '--font-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

const jetbrains = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  title: 'TraceMotion — Precision Vector Motion Studio',
  description:
    'Turn any logo, SVG, or raster graphic into crisp self-drawing line motion. Auto-clean specks, customize draw sequence, preview per-UI templates, and export code or video.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrains.variable} scroll-smooth`}>
      <body className="min-h-screen font-sans antialiased selection:bg-[#E8491D]/20 selection:text-[#E8491D]">
        {children}
      </body>
    </html>
  );
}
