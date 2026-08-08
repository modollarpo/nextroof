import type { Metadata } from 'next';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { ScrollReveal } from '@/components/home/ScrollReveal';
import { KikiChatWidget } from '@/components/kiki/ChatWidget';
import { SITE_URL, TWITTER_HANDLE } from '@/lib/seo';
import '../landing.css';

export const metadata: Metadata = {
  title: { default: 'NextRoof — AI-Powered Property Platform', template: '%s · NextRoof' },
  description: 'Find your next home with AI. Search 222,000+ verified properties for sale and rent across UK, Nigeria, Ghana, Kenya, South Africa and UAE. AI-powered property management with Kiki AI.',
  keywords: [
    'property search', 'find property', 'rent property', 'buy property',
    'estate agent', 'lettings', 'real estate', 'proptech',
    'AI property search', 'Kiki AI', 'property management',
    'UK property', 'Nigeria property', 'Ghana property',
    'Kenya property', 'South Africa property', 'UAE property',
  ],
  openGraph: {
    type: 'website',
    siteName: 'NextRoof',
    locale: 'en_GB',
    title: 'NextRoof — AI-Powered Property Platform',
    description: 'Find your next home with AI. 222,000+ verified properties across 6 global markets.',
    images: [{ url: '/og-image.svg', width: 1200, height: 630, type: 'image/svg+xml' }],
  },
  twitter: { card: 'summary_large_image', site: TWITTER_HANDLE, creator: TWITTER_HANDLE },
  alternates: { canonical: SITE_URL },
};

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PublicHeader />
      <main className="min-h-screen pt-16 sm:pt-20">
        {children}
      </main>
      <PublicFooter />
      <KikiChatWidget />
      <ScrollReveal />
    </>
  );
}
