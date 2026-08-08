import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/config';
import { CookiesClient } from './CookiesClient';

export const metadata: Metadata = {
  title: 'Cookie Policy',
  description: 'NextRoof Cookie Policy — how we use cookies and similar technologies to provide, improve and secure the platform. Full GDPR/ePrivacy compliance.',
  keywords: ['cookie policy', 'nextroof cookies', 'tracking', 'GDPR cookies', 'ePrivacy'],
  robots: { index: true, follow: false },
  alternates: { canonical: `${SITE_URL}/cookies` },
};

export default function CookiesPage() {
  return <CookiesClient />;
}
