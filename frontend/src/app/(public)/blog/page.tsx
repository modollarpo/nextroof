'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ContentCard } from '@/components/content/ContentCard';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.nextroof.co.uk/api/v1';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  tags: string[];
  coverImageUrl: string;
  featured: boolean;
  publishedAt: string;
  viewCount: number;
  readingTime?: number;
}

const CATEGORIES = ['All', 'AI & PropTech', 'Legislation', 'Finance', 'Compliance', 'Company News', 'Market Insights', 'How-To Guides', 'Product Updates'];

const CATEGORY_DESC: Record<string, string> = {
  'All': 'Browse all insights from the NextRoof team.',
  'AI & PropTech': 'How artificial intelligence is transforming property management.',
  'Legislation': 'UK property law, regulations, and what they mean for you.',
  'Finance': 'Rent collection, FX, accounting, and financial planning.',
  'Compliance': 'Gas safety, EPC, deposits, and regulatory deadlines.',
  'Company News': 'NextRoof updates, milestones, and community stories.',
  'Market Insights': 'Data, trends, and analysis from UK and global property markets.',
  'How-To Guides': 'Step-by-step guides for landlords, agents, and investors.',
  'Product Updates': 'New features, deep-dives, and platform improvements.',
};

function FeaturedHero({ post }: { post: BlogPost }) {
  if (!post) return null;
  return (
    <Link href={`/blog/${post.slug}`} className="group block mb-12 rounded-2xl overflow-hidden border border-slate-200 hover:shadow-xl transition-shadow">
      <div className="grid md:grid-cols-2 gap-0">
        {post.coverImageUrl && (
          <div className="aspect-[4/3] md:aspect-auto bg-slate-100 overflow-hidden">
            <img src={post.coverImageUrl} alt={post.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
          </div>
        )}
        <div className="p-8 md:p-10 flex flex-col justify-center bg-gradient-to-br from-[#0B1F33] to-[#0C3B52]">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-xs font-semibold text-[#2DD4BF] bg-[#2DD4BF]/10 px-3 py-1 rounded-full">{post.category}</span>
            <span className="text-xs font-semibold text-amber-400 bg-amber-400/10 px-3 py-1 rounded-full">Featured</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-white leading-tight mb-3 group-hover:text-[#2DD4BF] transition-colors">{post.title}</h2>
          {post.excerpt && <p className="text-slate-300 leading-relaxed mb-4 line-clamp-3">{post.excerpt}</p>}
          <div className="flex items-center gap-4 text-sm text-slate-500">
            {post.readingTime && <span>{post.readingTime} min read</span>}
            {post.viewCount > 0 && <span>{post.viewCount} views</span>}
          </div>
          <span className="mt-6 inline-flex items-center gap-2 text-[#2DD4BF] font-bold text-sm group-hover:gap-3 transition-all">
            Read article <span aria-hidden="true">&rarr;</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

function TrendingPosts({ posts }: { posts: BlogPost[] }) {
  if (!posts?.length) return null;
  return (
    <section className="mb-12">
      <h2 className="text-lg font-extrabold text-slate-900 mb-4">Trending Now</h2>
      <div className="flex gap-4 overflow-x-auto pb-2 -mx-4 px-4 snap-x">
        {posts.map((p) => (
          <Link key={p.id} href={`/blog/${p.slug}`} className="group snap-start shrink-0 w-72 block rounded-xl border border-slate-200 overflow-hidden hover:shadow-lg transition-shadow">
            {p.coverImageUrl && (
              <div className="aspect-video bg-slate-100 overflow-hidden">
                <img src={p.coverImageUrl} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" loading="lazy" />
              </div>
            )}
            <div className="p-3">
              <span className="text-[10px] font-semibold text-[#0E7490] bg-teal-50 px-2 py-0.5 rounded-full">{p.category}</span>
              <h3 className="mt-1.5 text-sm font-bold text-slate-900 leading-snug group-hover:text-[#0E7490] transition-colors line-clamp-2">{p.title}</h3>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function NewsletterSignup() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setStatus('loading');
    try {
      const r = await fetch(`${API}/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source: 'blog' }),
      });
      const data = await r.json();
      if (data.status === 'already_subscribed') {
        setMessage("You're already subscribed!");
      } else {
        setMessage("Welcome aboard! Check your inbox.");
      }
      setStatus('success');
      setEmail('');
    } catch {
      setMessage('Something went wrong. Try again.');
      setStatus('error');
    }
  };

  return (
    <div className="bg-gradient-to-r from-[#0B1F33] to-[#0C3B52] rounded-2xl p-8 mb-12 flex flex-col md:flex-row items-center gap-6">
      <div className="flex-1">
        <h3 className="text-lg font-extrabold text-white mb-1">Stay ahead of the market</h3>
        <p className="text-slate-300 text-sm">Weekly property insights, compliance alerts, and product updates. No spam.</p>
      </div>
      {status === 'success' ? (
        <p className="text-[#2DD4BF] font-semibold text-sm">{message}</p>
      ) : (
        <form className="flex gap-2 w-full md:w-auto" onSubmit={handleSubmit}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="your@email.com"
            required
            className="flex-1 md:w-64 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-white/40 text-sm focus:outline-none focus:border-[#2DD4BF]"
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className="px-6 py-3 bg-[#0E7490] hover:bg-[#0C3B52] text-white font-bold text-sm rounded-xl transition-colors shrink-0 disabled:opacity-50"
          >
            {status === 'loading' ? '...' : 'Subscribe'}
          </button>
        </form>
      )}
    </div>
  );
}

export default function BlogPage() {
  const [active, setActive] = useState('All');
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [featured, setFeatured] = useState<BlogPost | null>(null);
  const [trending, setTrending] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchPosts = useCallback(async (category: string, p: number) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(p), limit: '12' });
      if (category !== 'All') params.set('category', category);
      const res = await fetch(`${API}/blog?${params}`);
      const data = await res.json();
      setPosts(data.results || []);
      setTotalPages(data.pages || 1);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPosts(active, page);
  }, [active, page, fetchPosts]);

  useEffect(() => {
    fetch(`${API}/blog?limit=1`).then(r => r.json()).then(d => {
      const all = d.results || [];
      const f = all.find((p: BlogPost) => p.featured);
      if (f) setFeatured(f);
    }).catch(() => {});
    fetch(`${API}/blog/trending?limit=5`).then(r => r.json()).then(d => setTrending(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  const handleCategory = (cat: string) => {
    setActive(cat);
    setPage(1);
  };

  return (
    <main className="max-w-5xl mx-auto px-4 py-20">
      <div className="mb-8">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-4">Property Intelligence</h1>
        <p className="text-lg text-slate-600">Insights from the NextRoof team on property, technology and markets.</p>
      </div>

      {featured && <FeaturedHero post={featured} />}

      {trending.length > 0 && <TrendingPosts posts={trending} />}

      <NewsletterSignup />

      <div className="mb-6">
        <p className="text-sm text-slate-500 mb-3">{CATEGORY_DESC[active] || ''}</p>
        <div className="flex gap-2 flex-wrap">
          {CATEGORIES.map(c => (
            <button key={c} onClick={() => handleCategory(c)}
              className={`px-3 py-1.5 rounded-xl border text-sm font-medium transition-colors ${
                active === c
                  ? 'bg-[#0B1F33] text-white border-[#0B1F33]'
                  : 'border-slate-200 text-slate-600 hover:border-[#0E7490] hover:text-[#0E7490]'
              }`}>{c}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 overflow-hidden animate-pulse">
              <div className="aspect-video bg-slate-100" />
              <div className="p-5 space-y-3">
                <div className="h-4 bg-slate-100 rounded w-1/3" />
                <div className="h-5 bg-slate-100 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-20 text-slate-500">
          <p className="text-lg">No posts found.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map(post => (
            <ContentCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-12">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium disabled:opacity-40 hover:border-[#0E7490]">Previous</button>
          <span className="px-4 py-2 text-sm text-slate-500">Page {page} of {totalPages}</span>
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium disabled:opacity-40 hover:border-[#0E7490]">Next</button>
        </div>
      )}
    </main>
  );
}
