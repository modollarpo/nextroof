import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ShareButtons } from '@/components/ui/ShareButtons';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';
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
    return <p key={i} className="my-4 text-slate-700 leading-relaxed">{para}</p>;
  });
}

export default async function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = await getPost(params.slug);
  if (!post) notFound();

  const published = post.publishedAt ? new Date(post.publishedAt) : null;
  const dateStr = published?.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <article className="max-w-3xl mx-auto px-6 py-16">
      <Link href="/blog" className="text-teal-600 hover:text-teal-700 text-sm font-semibold mb-6 inline-block">
        &larr; Back to blog
      </Link>

      <header className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-xs font-semibold text-teal-600 bg-teal-50 px-3 py-1 rounded-full">{post.category}</span>
          {post.featured && (
            <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-3 py-1 rounded-full">Featured</span>
          )}
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 leading-tight mb-4">{post.title}</h1>
        {post.excerpt && <p className="text-lg text-slate-500 leading-relaxed">{post.excerpt}</p>}
        <div className="flex items-center gap-4 mt-4 text-sm text-slate-400">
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

      <div className="mt-12 pt-8 border-t border-slate-200 text-sm text-slate-500">
        <p>Media enquiries: <a href="mailto:press@nextroof.co.uk" className="text-teal-600 font-semibold">press@nextroof.co.uk</a></p>
      </div>
    </article>
  );
}
