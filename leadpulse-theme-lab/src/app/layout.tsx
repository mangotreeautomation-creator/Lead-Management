import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AppProvider } from '../context/AppContext';
import { AnnotationProvider } from '../context/AnnotationContext';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'LeadPulse · Revenue & Attribution',
  description: 'GlobalInch VastuWheel · Razorpay, Meta Ads & AI Telemate Analytics',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#f8fafc] text-[#0f172a] font-sans antialiased selection:bg-violet-100 selection:text-violet-900">
        <AppProvider>
          <AnnotationProvider>
            {children}
          </AnnotationProvider>
        </AppProvider>
      </body>
    </html>
  );
}
