import type { MetadataRoute } from 'next';
import { SITE_URL as BASE_URL } from '@/lib/config';

export default function sitemap(): MetadataRoute.Sitemap {
  const staticUrls: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`,                    lastModified: new Date(), changeFrequency: 'weekly',   priority: 1.0 },
    { url: `${BASE_URL}/buy`,                 lastModified: new Date(), changeFrequency: 'daily',    priority: 0.9 },
    { url: `${BASE_URL}/rent`,                lastModified: new Date(), changeFrequency: 'daily',    priority: 0.9 },
    { url: `${BASE_URL}/sell`,                lastModified: new Date(), changeFrequency: 'weekly',   priority: 0.8 },
    { url: `${BASE_URL}/new-homes`,           lastModified: new Date(), changeFrequency: 'weekly',   priority: 0.7 },
    { url: `${BASE_URL}/agents`,              lastModified: new Date(), changeFrequency: 'weekly',   priority: 0.7 },
    { url: `${BASE_URL}/pricing`,             lastModified: new Date(), changeFrequency: 'monthly',  priority: 0.7 },
    { url: `${BASE_URL}/about`,               lastModified: new Date(), changeFrequency: 'monthly',  priority: 0.6 },
    { url: `${BASE_URL}/careers`,             lastModified: new Date(), changeFrequency: 'weekly',   priority: 0.6 },
    { url: `${BASE_URL}/partners`,            lastModified: new Date(), changeFrequency: 'monthly',  priority: 0.5 },
    { url: `${BASE_URL}/contact`,             lastModified: new Date(), changeFrequency: 'yearly',   priority: 0.5 },
    { url: `${BASE_URL}/help`,                lastModified: new Date(), changeFrequency: 'monthly',  priority: 0.6 },
    { url: `${BASE_URL}/blog`,                lastModified: new Date(), changeFrequency: 'weekly',   priority: 0.7 },
    { url: `${BASE_URL}/compare`,             lastModified: new Date(), changeFrequency: 'monthly',  priority: 0.5 },
    { url: `${BASE_URL}/map`,                 lastModified: new Date(), changeFrequency: 'monthly',  priority: 0.5 },
    { url: `${BASE_URL}/portal`,              lastModified: new Date(), changeFrequency: 'monthly',  priority: 0.5 },
    { url: `${BASE_URL}/saved-searches`,      lastModified: new Date(), changeFrequency: 'monthly',  priority: 0.4 },
    { url: `${BASE_URL}/cookies`,             lastModified: new Date(), changeFrequency: 'yearly',   priority: 0.3 },
    { url: `${BASE_URL}/cookies/preferences`, lastModified: new Date(), changeFrequency: 'yearly',   priority: 0.2 },
    { url: `${BASE_URL}/security`,            lastModified: new Date(), changeFrequency: 'yearly',   priority: 0.4 },
    { url: `${BASE_URL}/press`,               lastModified: new Date(), changeFrequency: 'weekly',   priority: 0.5 },
    { url: `${BASE_URL}/sitemap.xml`,         lastModified: new Date(), changeFrequency: 'yearly',   priority: 0.2 },
    { url: `${BASE_URL}/privacy`,             lastModified: new Date(), changeFrequency: 'yearly',   priority: 0.3 },
    { url: `${BASE_URL}/terms`,               lastModified: new Date(), changeFrequency: 'yearly',   priority: 0.3 },
    { url: `${BASE_URL}/search`,              lastModified: new Date(), changeFrequency: 'weekly',   priority: 0.6 },
  ];

  return staticUrls;
}
