import type { Metadata, Viewport } from 'next';
import { DM_Sans, DM_Mono } from 'next/font/google';
import { SITE_URL, API_ORIGIN, CDN_URL } from '@/lib/config';
import { DEFAULT_CURRENCY } from '@/lib/currency';
import { QueryProvider } from '@/providers/QueryProvider';
import { AuthProvider }  from '@/providers/AuthProvider';
import { LocaleProvider } from '@/i18n/context';
import { CookieConsentProvider } from '@/components/consent/CookieConsentContext';
import { CookieBanner } from '@/components/consent/CookieBanner';
import { Toaster }       from '@/components/ui/Toaster';
import { PWAUpdatePrompt } from '@/components/pwa/PWAUpdatePrompt';

import './globals.css';

// Revalidate static pages every 60s so CDN HTML caches (Cloudflare) can never
// hold stale markup for a year after a deploy. Old asset hashes then expire
// within a minute instead of breaking the site until a manual purge.
export const revalidate = 60;

const dmSans = DM_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-dm-sans',
});

const dmMono = DM_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
  variable: '--font-dm-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'NextRoof — AI-Powered Property Management', template: '%s · NextRoof' },
  description: 'Enterprise property management platform for agents, landlords & tenants across the UK, Nigeria, Ghana, Kenya, South Africa and US. AI-powered search, blockchain contracts, and integrated payments.',
  applicationName: 'NextRoof',
  keywords: [
    'property management', 'estate agent software', 'lettings platform', 'real estate', 'proptech',
    'AI property management', 'blockchain contracts', 'tenant portal', 'landlord portal',
    'property search', 'rent collection', 'property valuation', 'digital tenancy agreement',
  ],
  authors: [{ name: 'NextRoof Ltd', url: SITE_URL }],
  creator: 'NextRoof Ltd',
  publisher: 'NextRoof Ltd',
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-video-preview': -1, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  alternates: {
    canonical: '/',
    languages: {
      'en-GB': SITE_URL,
      'en-NG': `${SITE_URL}/ng`,
      'en-GH': `${SITE_URL}/gh`,
      'en-KE': `${SITE_URL}/ke`,
      'en-ZA': `${SITE_URL}/za`,
      'en-AE': `${SITE_URL}/ae`,
      'x-default': SITE_URL,
    },
  },
  openGraph: {
    type: 'website',
    siteName: 'NextRoof',
    locale: 'en_GB',
    title: 'NextRoof — AI-Powered Property Management',
    description: 'AI-powered property management for agents, landlords and tenants across 6 global markets. Search, manage, and transact — all in one platform.',
    images: [{ url: '/og-image.svg', width: 1200, height: 630, type: 'image/svg+xml', alt: 'NextRoof — Enterprise Property Platform' }],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@nextroof',
    creator: '@nextroof',
    title: 'NextRoof — AI-Powered Property Management',
    description: 'AI-powered property management for agents, landlords and tenants across 6 global markets.',
    images: [{ url: '/og-image.svg', alt: 'NextRoof — Enterprise Property Platform' }],
  },
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/icon-180.png', sizes: '180x180' },
      { url: '/icons/icon-152.png', sizes: '152x152' },
    ],
    shortcut: '/favicon.svg',
  },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'NextRoof' },
  formatDetection: { telephone: false, email: false, address: false },
  category: 'technology',
  classification: 'Business Software',
  other: {
    'mobile-web-app-capable': 'yes',
    'msapplication-TileColor': '#0F2942',
    'msapplication-config': '/browserconfig.xml',
  },
};

export const viewport: Viewport = {
  themeColor: '#0F2942',
  colorScheme: 'light',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${dmMono.variable}`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://api.stripe.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://js.stripe.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://maps.googleapis.com" crossOrigin="anonymous" />
        <link rel="preconnect" href={API_ORIGIN} crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://fonts.googleapis.com" />
        <link rel="dns-prefetch" href="https://fonts.gstatic.com" />
        <link rel="dns-prefetch" href={API_ORIGIN} />
        <link rel="dns-prefetch" href={CDN_URL} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="msapplication-TileColor" content="#0F2942" />
        <meta name="msapplication-config" content="/browserconfig.xml" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'NextRoof',
              url: SITE_URL,
              logo: `${SITE_URL}/icons/icon-512.png`,
              description: 'AI-powered property management platform for agents, landlords and tenants across 6 global markets.',
              sameAs: [
                'https://twitter.com/nextroof',
                'https://www.linkedin.com/company/nextroof',
                'https://www.facebook.com/nextroof',
                'https://www.instagram.com/nextroof',
              ],
              contactPoint: {
                '@type': 'ContactPoint',
                contactType: 'customer service',
                email: 'support@nextroof.co.uk',
                availableLanguage: ['English'],
              },
              address: {
                '@type': 'PostalAddress',
                streetAddress: '20 Farringdon Road',
                addressLocality: 'London',
                postalCode: 'EC1M 3HE',
                addressCountry: 'GB',
              },
              areaServed: [
                { '@type': 'Country', name: 'GB' },
                { '@type': 'Country', name: 'NG' },
                { '@type': 'Country', name: 'GH' },
                { '@type': 'Country', name: 'KE' },
                { '@type': 'Country', name: 'ZA' },
                { '@type': 'Country', name: 'AE' },
              ],
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'NextRoof',
              url: SITE_URL,
              description: 'AI-powered property management platform for agents, landlords and tenants across 6 global markets.',
              potentialAction: {
                '@type': 'SearchAction',
                target: {
                  '@type': 'EntryPoint',
                  urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
                },
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'SoftwareApplication',
              name: 'NextRoof',
              applicationCategory: 'BusinessApplication',
              operatingSystem: 'Web, iOS, Android',
              url: SITE_URL,
              description: 'AI-powered property management for agents, landlords and tenants across 6 global markets.',
              offers: [
                {
                  '@type': 'Offer',
                  price: '0',
                  priceCurrency: DEFAULT_CURRENCY,
                  description: 'Free tier available.',
                },
                {
                  '@type': 'Offer',
                  price: '49',
                  priceCurrency: DEFAULT_CURRENCY,
                  description: 'Professional plan from £49/month.',
                },
              ],
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: '4.8',
                ratingCount: '1200',
                bestRating: '5',
              },
              featureList: 'AI Valuation, Blockchain Contracts, Tenant Screening, Rent Collection, Maintenance Tracking, CRM, Open Banking, Kiki AI Assistant',
            }),
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <QueryProvider>
          <AuthProvider>
            <LocaleProvider>
            <CookieConsentProvider>
              {children}
              <CookieBanner />
              <Toaster />
              <PWAUpdatePrompt />
            </CookieConsentProvider>
            </LocaleProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
