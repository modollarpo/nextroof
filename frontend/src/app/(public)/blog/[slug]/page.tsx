import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ShareButtons } from '@/components/ui/ShareButtons';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.nextroof.co.uk/api/v1';
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://nextroof.co.uk';

async function getPost(slug: string) {
  const res = await fetch(`${API}/blog/${slug}`, { next: { revalidate: 300 } });
  if (!res.ok) return null;
  const data = await res.json();
  if (data.error) return null;
  return data;
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = await getPost(params.slug);
  if (!post) return { title: 'Post Not Found' };
  return {
    title: post.seoTitle || post.title,
    description: post.seoDescription || post.excerpt || '',
    keywords: post.seoKeywords?.length ? post.seoKeywords : post.tags,
    openGraph: {
      title: post.title,
      description: post.excerpt || '',
      type: 'article',
      siteName: 'NextRoof',
      publishedTime: post.publishedAt,
      images: post.coverImageUrl ? [{ url: post.coverImageUrl, width: 1200, height: 630 }] : [],
    },
    twitter: { card: 'summary_large_image' },
    alternates: { canonical: `${SITE}/blog/${post.slug}` },
  };
}

function renderBody(body: string) {
  if (!body) return null;
  return body.split('\n\n').map((para, i) => {
    if (para.startsWith('- ') || para.startsWith('• ')) {
      const items = para.split('\n').filter(Boolean);
      return (
        <ul key={i} className="list-disc list-inside space-y-1 my-4 text-slate-700">
          {items.map((item, j) => <li key={j}>{item.replace(/^[-•]\s*/, '')}</li>)}
        </ul>
      );
    }
    if (/^\d+\.\s/.test(para)) {
      const items = para.split('\n').filter(Boolean);
      return (
        <ol key={i} className="list-decimal list-inside space-y-1 my-4 text-slate-700">
          {items.map((item, j) => <li key={j}>{item.replace(/^\d+\.\s*/, '')}</li>)}
        </ol>
      );
    }
    // Inline CTA: [CTA:type=X-label=Y=url=Z]
    const ctaMatch = para.match(/^\[CTA:type=(\w+)-label=([^=]+)=url=([^\]]+)\]$/);
    if (ctaMatch) {
      const [, type, label, url] = ctaMatch;
      const styles: Record<string, string> = {
        try: 'bg-[#0E7490] hover:bg-[#0C3B52] text-white',
        start: 'bg-[#0E7490] hover:bg-[#0C3B52] text-white',
        download: 'border-2 border-[#0E7490] text-[#0E7490] hover:bg-[#0E7490] hover:text-white',
        book: 'bg-[#0B1F33] hover:bg-[#0F2942] text-white',
        watch: 'border-2 border-slate-300 text-slate-700 hover:border-[#0E7490] hover:text-[#0E7490]',
      };
      const style = styles[type] || styles.try;
      return (
        <div key={i} className="my-8 flex justify-center">
          <Link href={url} className={`inline-flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-base transition-all ${style}`}>
            {label} <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      );
    }
    // Inline image: ![alt](url)
    const imgMatch = para.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const [, alt, src] = imgMatch;
      return (
        <figure key={i} className="my-6">
          <img src={src} alt={alt} className="w-full h-auto rounded-xl" loading="lazy" />
          {alt && <figcaption className="text-sm text-slate-500 mt-2 text-center">{alt}</figcaption>}
        </figure>
      );
    }
    // Inline video: [video](url)
    const vidMatch = para.match(/^\[video\]\(([^)]+)\)$/);
    if (vidMatch) {
      return (
        <div key={i} className="my-6 rounded-xl overflow-hidden bg-slate-100">
          <video src={vidMatch[1]} controls className="w-full" preload="metadata" />
        </div>
      );
    }
    // Bold text: **text**
    const rendered = para.split(/(\*\*[^*]+\*\*)/g).map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={j} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
    return <p key={i} className="my-4 text-slate-700 leading-relaxed">{rendered}</p>;
  });
}

function SocialProofStrip() {
  return (
    <div className="bg-gradient-to-r from-[#0B1F33] to-[#0C3B52] text-white py-3 px-6 rounded-xl mb-8 flex flex-wrap items-center justify-center gap-6 text-sm">
      <span className="font-semibold">Join <span className="text-[#2DD4BF]">1,200+</span> property professionals</span>
      <span className="hidden sm:inline text-white/20">|</span>
      <span>Managing <span className="text-[#2DD4BF]">8,400+</span> properties</span>
      <span className="hidden sm:inline text-white/20">|</span>
      <span>Across <span className="text-[#2DD4BF]">8</span> markets</span>
    </div>
  );
}

function RelatedPosts({ posts }: { posts: any[] }) {
  if (!posts?.length) return null;
  return (
    <section className="mt-16 pt-8 border-t border-slate-200">
      <h2 className="text-2xl font-extrabold text-slate-900 mb-6">Continue Reading</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {posts.map((r) => (
          <Link key={r.id} href={`/blog/${r.slug}`} className="group block rounded-xl border border-slate-200 overflow-hidden hover:shadow-lg transition-shadow">
            {r.coverImageUrl && (
              <div className="aspect-video bg-slate-100 overflow-hidden">
                <img src={r.coverImageUrl} alt={r.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" loading="lazy" />
              </div>
            )}
            <div className="p-4">
              <span className="text-xs font-semibold text-[#0E7490] bg-teal-50 px-2 py-0.5 rounded-full">{r.category}</span>
              <h3 className="mt-2 text-sm font-bold text-slate-900 leading-snug group-hover:text-[#0E7490] transition-colors">{r.title}</h3>
              {r.readingTime && <p className="mt-1 text-xs text-slate-500">{r.readingTime} min read</p>}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = await getPost(params.slug);
  if (!post) notFound();

  const published = post.publishedAt ? new Date(post.publishedAt) : null;
  const dateStr = published?.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <article className="max-w-3xl mx-auto px-6 py-16">
      <Link href="/blog" className="text-[#0E7490] hover:text-[#0C3B52] text-sm font-semibold mb-6 inline-block">
        &larr; Back to blog
      </Link>

      <SocialProofStrip />

      <header className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-xs font-semibold text-[#0E7490] bg-teal-50 px-3 py-1 rounded-full">{post.category}</span>
          {post.featured && (
            <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-3 py-1 rounded-full">Featured</span>
          )}
          {post.readingTime && (
            <span className="text-xs text-slate-500">{post.readingTime} min read</span>
          )}
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 leading-tight mb-4">{post.title}</h1>
        {post.excerpt && <p className="text-lg text-slate-500 leading-relaxed">{post.excerpt}</p>}
        <div className="flex items-center gap-4 mt-4 text-sm text-slate-500">
          {dateStr && <time dateTime={published!.toISOString()}>{dateStr}</time>}
          {post.viewCount > 0 && <span>{post.viewCount} views</span>}
        </div>
        <div className="mt-6">
          <ShareButtons url={`${SITE}/blog/${post.slug}`} title={post.title} />
        </div>
      </header>

      {post.coverImageUrl && (
        <div className="mb-8 rounded-2xl overflow-hidden bg-slate-100">
          <img src={post.coverImageUrl} alt={post.title} className="w-full h-auto" />
        </div>
      )}

      <div className="prose prose-slate max-w-none text-base">
        {renderBody(post.body)}
      </div>

      {post.tags?.length > 0 && (
        <footer className="mt-12 pt-8 border-t border-slate-200">
          <div className="flex flex-wrap gap-2">
            {post.tags.map((tag: string) => (
              <span key={tag} className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full">{tag}</span>
            ))}
          </div>
        </footer>
      )}

      <div className="mt-12 bg-gradient-to-br from-[#0B1F33] to-[#0C3B52] rounded-2xl p-8 text-center">
        <h3 className="text-xl font-extrabold text-white mb-3">Ready to transform your property management?</h3>
        <p className="text-slate-300 mb-6">Start your free trial today. No credit card required.</p>
        <div className="flex flex-wrap gap-4 justify-center">
          <Link href="/register" className="inline-flex items-center gap-2 bg-[#0E7490] hover:bg-[#0C3B52] text-white font-bold px-8 py-4 rounded-xl transition-all">
            Start Free Trial <span aria-hidden="true">&rarr;</span>
          </Link>
          <Link href="/register" className="inline-flex items-center gap-2 border-2 border-white/30 text-white hover:border-[#2DD4BF] hover:text-[#2DD4BF] font-bold px-8 py-4 rounded-xl transition-all">
            Book a Demo
          </Link>
        </div>
      </div>

      <RelatedPosts posts={post.related || []} />
    </article>
  );
}
