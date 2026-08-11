import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Blog — Property Insights & PropTech',
  description: 'Expert articles on property management, AI in real estate, UK rental market trends, landlord guides and estate agent productivity tips from the NextRoof team.',
  keywords: ['property management blog', 'proptech news', 'UK rental market', 'landlord guide', 'estate agent tips', 'AI real estate', 'property market insights'],
  alternates: { canonical: '/blog' },
  openGraph: {
    type: 'website',
    siteName: 'NextRoof',
    locale: 'en_GB',
    title: 'Blog — Property Insights & PropTech',
    description: 'Expert articles on property management, AI in real estate, market trends and landlord guides from the NextRoof team.',
    images: [{ url: '/og-image.svg', width: 1200, height: 630, type: 'image/svg+xml' }],
  },
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
