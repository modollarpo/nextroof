'use client';

import { useState, useEffect, useCallback } from 'react';
import { ContentCard } from '@/components/content/ContentCard';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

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
}

const CATEGORIES = ['All', 'AI & PropTech', 'Legislation', 'Finance', 'Compliance', 'Company News', 'Market Insights', 'How-To Guides', 'Product Updates'];

export default function BlogPage() {
  const [active, setActive] = useState('All');
  const [posts, setPosts] = useState<BlogPost[]>([]);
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

  const handleCategory = (cat: string) => {
    setActive(cat);
    setPage(1);
  };

  return (
    <main className="max-w-5xl mx-auto px-4 py-20">
      <div className="mb-12">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-4">Property Intelligence</h1>
        <p className="text-lg text-slate-600">Insights from the NextRoof team on property, technology and markets.</p>
        <div className="flex gap-2 mt-6 flex-wrap">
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
        <div className="text-center py-20 text-slate-400">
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
