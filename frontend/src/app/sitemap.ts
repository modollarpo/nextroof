import type { MetadataRoute } from 'next';
import { SITE_URL as BASE_URL, API_URL } from '@/lib/config';

// ISR: regenerate every hour so new property/agent/agency pages are picked up
// without fetching the API on every crawl. If the API is unreachable at
// build/revalidate time, the sitemap gracefully falls back to static URLs.
export const revalidate = 3600;

function extractResults(body: unknown): Record<string, unknown>[] {
  if (!body || typeof body !== 'object') return [];
  const b = body as Record<string, unknown>;
  if (Array.isArray(body)) return body as Record<string, unknown>[];
  if (Array.isArray(b.results)) return b.results as Record<string, unknown>[];
  if (Array.isArray((b.data as Record<string, unknown>)?.results)) {
    return (b.data as Record<string, unknown>).results as Record<string, unknown>[];
  }
  return [];
}

async function fetchResults(path: string): Promise<Record<string, unknown>[]> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: { accept: 'application/json' },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    return extractResults(await res.json());
  } catch {
    return [];
  }
}

function toUrls(rows: Record<string, unknown>[], prefix: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']): MetadataRoute.Sitemap {
  return rows
    .filter((r) => typeof r?.id === 'string' && r.id.trim())
    .slice(0, 1000)
    .map((r) => ({
      url: `${BASE_URL}/${prefix}/${encodeURIComponent(String(r.id))}`,
      lastModified: new Date(),
      changeFrequency,
      priority,
    }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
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
    { url: `${BASE_URL}/integrations`,        lastModified: new Date(), changeFrequency: 'monthly',  priority: 0.5 },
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

  const [properties, newBuilds, agents, agencies] = await Promise.all([
    fetchResults('/properties/search?limit=1000'),
    fetchResults('/properties/search?limit=1000&listingType=new_build'),
    fetchResults('/agents?limit=1000'),
    fetchResults('/agencies?limit=1000'),
  ]);

  return [
    ...staticUrls,
    ...toUrls(properties, 'properties', 0.8, 'daily'),
    ...toUrls(newBuilds, 'new-homes', 0.7, 'weekly'),
    ...toUrls(agents, 'agents', 0.6, 'weekly'),
    ...toUrls(agencies, 'agencies', 0.6, 'weekly'),
  ];
}
