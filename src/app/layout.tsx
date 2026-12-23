import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono, Caveat } from 'next/font/google';
import './globals.css';
import AuthProvider from '@/components/AuthProvider';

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

const caveat = Caveat({
  variable: '--font-hand',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'TraceMotion — Vector Motion & Explainer Video Board',
  description:
    'Turn any logo, SVG, or picture into crisp self-drawing motion. Build hand-drawn YouTube explainer animations on an interactive Board with timeline and video export.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${jetbrains.variable} ${caveat.variable} scroll-smooth`}
    >
      <body className="min-h-screen font-sans antialiased selection:bg-[#E8491D]/20 selection:text-[#E8491D]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
