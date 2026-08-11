import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Blog — Property Insights & PropTech',
  description: 'Expert articles on property management, AI in real estate, UK rental market trends, landlord guides and estate agent productivity tips from the nextroof team.',
  keywords: ['property management blog', 'proptech news', 'UK rental market', 'landlord guide', 'estate agent tips'],
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
