'use client';

import { SITE_URL } from '@/lib/config';
import { DEFAULT_CURRENCY } from '@/lib/currency';

// ── Property Schema (Product) ──────────────────────────────
interface PropertyStructuredDataProps {
  property: {
    id: string;
    title: string;
    description?: string;
    price: number;
    currency: string;
    bedrooms?: number;
    bathrooms?: number;
    sqm?: number;
    propertyType: string;
    listingType: string;
    address?: string;
    city: string;
    postcode: string;
    regionCode?: string;
    images?: string[];
    thumbnailUrl?: string;
    epcRating?: string;
    publishedAt?: string;
    updatedAt?: string;
  };
  agency?: { name: string; url: string };
}

export function PropertyStructuredData({ property, agency }: PropertyStructuredDataProps) {
  const images = property.images?.length ? property.images : [property.thumbnailUrl].filter(Boolean);

  const sd: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: property.title,
    description: property.description ?? `${property.bedrooms ?? ''} bedroom ${property.propertyType} in ${property.city}, ${property.postcode}`,
    image: images,
    url: `${SITE_URL}/properties/${property.id}`,
    datePosted: property.publishedAt,
    dateModified: property.updatedAt,
    offers: {
      '@type': 'Offer',
      price: property.price,
      priceCurrency: property.currency,
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: agency
        ? { '@type': 'Organization', name: agency.name, url: agency.url }
        : { '@type': 'Organization', name: 'NextRoof', url: SITE_URL },
    },
    additionalProperty: [
      property.bedrooms != null && { '@type': 'PropertyValue', name: 'Bedrooms', value: property.bedrooms },
      property.bathrooms != null && { '@type': 'PropertyValue', name: 'Bathrooms', value: property.bathrooms },
      property.sqm != null && { '@type': 'PropertyValue', name: 'Area', value: property.sqm, unitText: 'm²' },
      property.epcRating && { '@type': 'PropertyValue', name: 'EPC Rating', value: property.epcRating },
    ].filter(Boolean),
    address: {
      '@type': 'PostalAddress',
      streetAddress: property.address ?? '',
      addressLocality: property.city,
      postalCode: property.postcode,
      addressRegion: property.regionCode ?? '',
      addressCountry: 'GB',
    },
    ...(property.listingType === 'rental' ? { category: 'Rental Property' } : {}),
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}

// ── Organization Schema ────────────────────────────────────
interface OrganizationStructuredDataProps {
  name?: string;
  url?: string;
  logo?: string;
  description?: string;
}

export function OrganizationStructuredData({
  name = 'NextRoof',
  url = SITE_URL,
  logo = `${SITE_URL}/logo.svg`,
  description = 'AI-powered property management platform for agents, landlords and tenants across 6 global markets.',
}: OrganizationStructuredDataProps) {
  const sd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url,
    logo,
    description,
    sameAs: [
      'https://twitter.com/nextroof',
      'https://www.linkedin.com/company/nextroof',
      'https://www.facebook.com/nextroof',
      'https://www.instagram.com/nextroof',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      availableLanguage: ['English'],
      email: 'support@nextroof.co.uk',
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: '20 Farringdon Road',
      addressLocality: 'London',
      postalCode: 'EC1M 3HE',
      addressCountry: 'GB',
    },
    foundingDate: '2023',
    numberOfEmployees: { '@type': 'QuantitativeValue', value: '50' },
    areaServed: [
      { '@type': 'Country', name: 'GB' },
      { '@type': 'Country', name: 'NG' },
      { '@type': 'Country', name: 'GH' },
      { '@type': 'Country', name: 'KE' },
      { '@type': 'Country', name: 'ZA' },
      { '@type': 'Country', name: 'AE' },
    ],
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}

// ── BreadcrumbList Schema ──────────────────────────────────
interface BreadcrumbStructuredDataProps {
  items: { name: string; url: string }[];
}

export function BreadcrumbStructuredData({ items }: BreadcrumbStructuredDataProps) {
  const sd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url.startsWith('https://') ? item.url : `${SITE_URL}${item.url}`,
    })),
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}

// ── FAQPage Schema ─────────────────────────────────────────
interface FAQStructuredDataProps {
  questions: { question: string; answer: string }[];
}

export function FAQStructuredData({ questions }: FAQStructuredDataProps) {
  const sd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map(q => ({
      '@type': 'Question',
      name: q.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: q.answer,
      },
    })),
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}

// ── Service Schema (for buy, rent, sell, etc.) ─────────────
interface ServiceStructuredDataProps {
  name: string;
  description: string;
  provider?: string;
  areaServed?: string[];
  serviceType: string;
  url?: string;
  offers?: { name: string; description: string }[];
}

export function ServiceStructuredData({
  name,
  description,
  provider = 'NextRoof',
  areaServed = ['GB', 'NG', 'GH', 'KE', 'ZA', 'AE'],
  serviceType,
  url,
  offers,
}: ServiceStructuredDataProps) {
  const sd: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name,
    description,
    serviceType,
    ...(url ? { url } : {}),
    provider: {
      '@type': 'Organization',
      name: provider,
      url: SITE_URL,
    },
    areaServed: areaServed.map(c => ({ '@type': 'Country', name: c })),
  };

  if (offers?.length) {
    sd.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: `${name} Services`,
      itemListElement: offers.map(o => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: o.name, description: o.description },
      })),
    };
  }

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}

// ── Article Schema (for blog) ──────────────────────────────
interface ArticleStructuredDataProps {
  headline: string;
  description: string;
  imageUrl: string;
  datePublished: string;
  dateModified?: string;
  authorName: string;
  authorUrl?: string;
  publisherName?: string;
  publisherLogo?: string;
}

export function ArticleStructuredData({
  headline,
  description,
  imageUrl,
  datePublished,
  dateModified,
  authorName,
  authorUrl,
  publisherName = 'NextRoof',
  publisherLogo = `${SITE_URL}/icons/icon-512.png`,
}: ArticleStructuredDataProps) {
  const sd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline,
    description,
    image: imageUrl,
    datePublished,
    ...(dateModified ? { dateModified } : {}),
    author: {
      '@type': 'Person',
      name: authorName,
      ...(authorUrl ? { url: authorUrl } : {}),
    },
    publisher: {
      '@type': 'Organization',
      name: publisherName,
      logo: { '@type': 'ImageObject', url: publisherLogo },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${SITE_URL}/blog`,
    },
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}

// ── Product Schema (for pricing) ───────────────────────────
interface ProductOfferStructuredDataProps {
  name: string;
  description: string;
  price: number;
  priceCurrency?: string;
  priceCategory?: string;
}

export function ProductOfferStructuredData({
  name,
  description,
  price,
  priceCurrency = DEFAULT_CURRENCY,
  priceCategory,
}: ProductOfferStructuredDataProps) {
  const sd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description,
    offers: {
      '@type': 'Offer',
      price,
      priceCurrency,
      priceCategory: priceCategory ?? 'https://schema.org/Free',
    },
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}

// ── LocalBusiness Schema ───────────────────────────────────
export function LocalBusinessStructuredData() {
  const sd = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateAgent',
    name: 'NextRoof',
    url: SITE_URL,
    logo: `${SITE_URL}/logo.svg`,
    image: `${SITE_URL}/og-image.svg`,
    telephone: '+44 20 1234 5678',
    email: 'support@nextroof.co.uk',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '20 Farringdon Road',
      addressLocality: 'London',
      postalCode: 'EC1M 3HE',
      addressCountry: 'GB',
    },
    openingHours: 'Mo-Fr 09:00-17:30',
    priceRange: '££',
    areaServed: [
      { '@type': 'Country', name: 'United Kingdom' },
      { '@type': 'Country', name: 'Nigeria' },
      { '@type': 'Country', name: 'Ghana' },
      { '@type': 'Country', name: 'Kenya' },
      { '@type': 'Country', name: 'South Africa' },
      { '@type': 'Country', name: 'United Arab Emirates' },
    ],
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}

// ── WebSite Schema ─────────────────────────────────────────
export function WebSiteStructuredData() {
  const sd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'NextRoof',
    url: SITE_URL,
    description: 'AI-powered property management platform for agents, landlords and tenants across 6 global markets.',
    potentialAction: [
      {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    ],
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}

// ── SoftwareApplication Schema ─────────────────────────────
export function SoftwareAppStructuredData() {
  const sd = {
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
    screenshot: `${SITE_URL}/screenshots/desktop.png`,
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sd) }} />
  );
}
