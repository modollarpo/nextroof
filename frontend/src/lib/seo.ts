import type { Metadata } from 'next';
import { SITE_URL, APP_NAME } from './config';

export { SITE_URL };
export const SITE_NAME = APP_NAME;
export const DEFAULT_OG_IMAGE = '/og-image.svg';
export const TWITTER_HANDLE = '@nextroof';

export const DEFAULT_KEYWORDS = [
  'property management', 'estate agent software', 'lettings platform', 'real estate', 'proptech',
  'AI property management', 'blockchain contracts', 'tenant portal', 'landlord portal',
  'property search', 'rent collection', 'property valuation', 'digital tenancy agreement',
  'Kiki AI', 'property CRM', 'UK property', 'Nigeria property',
];

export function buildMetadata({
  title,
  description,
  path = '/',
  type = 'website',
  images,
  keywords,
  publishedTime,
  authors,
  robots,
  alternates,
}: {
  title: string;
  description: string;
  path?: string;
  type?: 'website' | 'article';
  images?: { url: string; width?: number; height?: number; alt?: string }[];
  keywords?: string[];
  publishedTime?: string;
  authors?: string[];
  robots?: { index?: boolean; follow?: boolean };
  alternates?: Record<string, string>;
}): Metadata {
  const ogImages = images ?? [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, type: 'image/svg+xml' }];

  return {
    title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: {
      canonical: path,
      ...(alternates ? { languages: alternates } : {}),
    },
    openGraph: {
      type,
      url: path,
      siteName: SITE_NAME,
      title,
      description,
      locale: 'en_GB',
      images: ogImages,
      ...(publishedTime && type === 'article' ? { publishedTime } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      site: TWITTER_HANDLE,
      creator: TWITTER_HANDLE,
      title,
      description,
      images: ogImages.map((i) => i.url),
    },
    robots: robots
      ? { index: robots.index ?? true, follow: robots.follow ?? true }
      : { index: true, follow: true },
    other: {
      ...(keywords ? { 'article:tag': keywords.join(',') } : {}),
    },
  };
}
