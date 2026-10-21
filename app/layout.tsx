import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Manrope, DM_Sans } from 'next/font/google';
import './globals.css';
import { SmoothScroll } from './components/SmoothScroll';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f3ec' },
    { media: '(prefers-color-scheme: dark)', color: '#121413' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'Daylo — Make every day count',
  description: 'A quieter workspace for clearer days, focused work, and meaningful progress.',
  applicationName: 'Daylo',
  authors: [{ name: 'Daylo Team' }],
  keywords: [
    'productivity',
    'task manager',
    'focus timer',
    'daily planner',
    'habits tracker',
    'notes',
    'AI assistant',
    'calm workspace',
  ],
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://daylo.app'),
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: '/daylo-logo.png',
    apple: '/daylo-logo.png',
  },
  openGraph: {
    title: 'Daylo — Make every day count',
    description: 'A quieter workspace for clearer days, focused work, and meaningful progress.',
    url: 'https://daylo.app',
    siteName: 'Daylo',
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: '/daylo-hero.png',
        width: 1200,
        height: 630,
        alt: 'Daylo Productivity Workspace',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Daylo — Make every day count',
    description: 'A quieter workspace for clearer days, focused work, and meaningful progress.',
    images: ['/daylo-hero.png'],
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Daylo',
  applicationCategory: 'ProductivityApplication',
  operatingSystem: 'Any (Web Browser)',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  description: 'A calm, private productivity workspace bringing tasks, notes, goals, habits, and AI assistance together in one place.',
  url: 'https://daylo.app',
  image: 'https://daylo.app/daylo-hero.png',
  author: {
    '@type': 'Organization',
    name: 'Daylo',
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${manrope.variable} ${dmSans.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
