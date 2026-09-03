'use client';

import Link from 'next/link';
import { Clock, Eye, Share2 } from 'lucide-react';

interface ContentCardProps {
  post: {
    id: string;
    title: string;
    slug: string;
    excerpt: string;
    category: string;
    tags?: string[];
    coverImageUrl?: string;
    svgContent?: string;
    featured: boolean;
    publishedAt: string;
    viewCount: number;
    readingTime?: number;
  };
  className?: string;
  showShare?: boolean;
}

export function ContentCard({ post, className = '', showShare = false }: ContentCardProps) {
  const published = post.publishedAt ? new Date(post.publishedAt) : null;
  const dateStr = published?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <Link href={`/blog/${post.slug}`}>
      <article className={`card-hover group h-full flex flex-col ${className}`}>
        {/* Image / SVG cover */}
        <div className="relative aspect-video overflow-hidden rounded-t-xl bg-surface-subtle">
          {post.svgContent ? (
            <div
              className="w-full h-full flex items-center justify-center p-4"
              dangerouslySetInnerHTML={{ __html: post.svgContent }}
            />
          ) : post.coverImageUrl ? (
            <img
              src={post.coverImageUrl}
              alt={post.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0B1F33] to-[#0E7490] flex items-center justify-center">
              <span className="text-white/30 text-4xl font-extrabold">NR</span>
            </div>
          )}

          {/* Badges overlay */}
          <div className="absolute top-3 left-3 flex gap-1.5">
            {post.featured && (
              <span className="text-xs font-bold text-amber-700 bg-amber-100 backdrop-blur-sm px-2.5 py-1 rounded-full shadow-sm">
                Featured
              </span>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="p-5 flex flex-col flex-1">
          <span className="text-xs font-semibold text-[#0E7490] bg-teal-50 px-2.5 py-0.5 rounded-full w-fit mb-3">
            {post.category}
          </span>
          <h2 className="font-bold text-txt group-hover:text-[#0E7490] transition-colors leading-snug mb-2 line-clamp-2">
            {post.title}
          </h2>
          {post.excerpt && (
            <p className="text-sm text-txt-muted leading-relaxed line-clamp-2 mb-4">
              {post.excerpt}
            </p>
          )}

          {/* Meta */}
          <div className="flex items-center gap-3 text-xs text-txt-faint mt-auto pt-3 border-t border-surface-muted">
            {dateStr && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" /> {dateStr}
              </span>
            )}
            {post.readingTime && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" /> {post.readingTime} min read
              </span>
            )}
            {post.viewCount > 0 && (
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" /> {post.viewCount}
              </span>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
