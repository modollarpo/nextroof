'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  BookOpen, Plus, Search, Filter, Trash2, Eye, Edit3, Clock,
  Send, Archive, RotateCcw, Star, StarOff, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner } from '@/components/ui/index';
import { toast } from 'react-hot-toast';
import {
  getContentPosts, getContentPostStats, publishContentPost,
  unpublishContentPost, archiveContentPost, deleteContentPost,
  updateContentPost,
} from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';

const STATUS_TABS = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Drafts' },
  { key: 'published', label: 'Published' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'archived', label: 'Archived' },
];

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-amber-50 text-amber-700 border-amber-200',
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
  archived: 'bg-slate-50 text-slate-500 border-slate-200',
};

export default function AdminContentPage() {
  const user = useAuthStore(s => s.user);
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const filters: any = { page: String(page), limit: '15' };
  if (tab) filters.status = tab;
  if (search) filters.search = search;

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['content-stats'],
    queryFn: getContentPostStats,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['content-posts', filters],
    queryFn: () => getContentPosts(filters),
  });

  const publishMut = useMutation({
    mutationFn: publishContentPost,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['content-posts'] }); qc.invalidateQueries({ queryKey: ['content-stats'] }); toast.success('Post published'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const unpublishMut = useMutation({
    mutationFn: unpublishContentPost,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['content-posts'] }); qc.invalidateQueries({ queryKey: ['content-stats'] }); toast.success('Post unpublished'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const archiveMut = useMutation({
    mutationFn: archiveContentPost,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['content-posts'] }); qc.invalidateQueries({ queryKey: ['content-stats'] }); toast.success('Post archived'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const deleteMut = useMutation({
    mutationFn: deleteContentPost,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['content-posts'] }); qc.invalidateQueries({ queryKey: ['content-stats'] }); toast.success('Post deleted'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const featureMut = useMutation({
    mutationFn: ({ id, featured }: { id: string; featured: boolean }) => updateContentPost(id, { featured }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['content-posts'] }); toast.success('Updated'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) {
    return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;
  }

  const results: any[] = data?.results ?? [];
  const total: number = data?.total ?? 0;
  const pages: number = data?.pages ?? 1;

  const formatDate = (d: string | null) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatDateTime = (d: string | null) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <DashboardShell title="Content Management" subtitle="Create, schedule and manage blog posts">
      <div className="px-4 lg:px-6 py-6 max-w-[1400px] mx-auto space-y-5">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Posts', value: stats?.total ?? 0, color: 'text-slate-900', icon: BookOpen },
            { label: 'Drafts', value: stats?.draft ?? 0, color: 'text-amber-600', icon: Edit3 },
            { label: 'Published', value: stats?.published ?? 0, color: 'text-emerald-600', icon: Send },
            { label: 'Scheduled', value: stats?.scheduled ?? 0, color: 'text-blue-600', icon: Clock },
            { label: 'Featured', value: stats?.featured ?? 0, color: 'text-purple-600', icon: Star },
          ].map(s => (
            <div key={s.label} className="card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center">
                <s.icon className="w-5 h-5 text-slate-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">{s.value}</p>
                <p className="text-xs text-slate-500">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Header row */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto w-full sm:w-auto">
            {STATUS_TABS.map(t => (
              <button key={t.key} onClick={() => { setTab(t.key); setPage(1); }}
                className={`px-3 py-1.5 text-sm font-medium rounded-lg whitespace-nowrap transition-colors ${
                  tab === t.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}>
                {t.label}
              </button>
            ))}
          </div>
          <button onClick={() => router.push('/dashboard/admin/content/new')}
            className="btn-primary flex items-center gap-2 text-sm">
            <Plus className="w-4 h-4" />
            New Post
          </button>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search posts..."
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10" />
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner /></div>
        ) : results.length === 0 ? (
          <div className="card p-12 text-center">
            <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500 text-lg">No posts found</p>
            <p className="text-slate-400 text-sm mt-1">
              {search ? 'Try a different search term' : 'Click "New Post" to create your first post'}
            </p>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left px-4 py-3 font-medium text-slate-500">Title</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-500 hidden md:table-cell">Category</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-500">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-500 hidden lg:table-cell">Created</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-500 hidden lg:table-cell">Published</th>
                    <th className="text-right px-4 py-3 font-medium text-slate-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((post: any) => (
                    <tr key={post.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {post.featured && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 flex-shrink-0" />}
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate max-w-[280px]">{post.title}</p>
                            <p className="text-xs text-slate-400 truncate max-w-[280px]">{post.excerpt || 'No excerpt'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <span className="text-xs text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full">{post.category}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex text-xs font-medium px-2.5 py-0.5 rounded-full border ${STATUS_STYLES[post.status] || STATUS_STYLES.draft}`}>
                          {post.status.charAt(0).toUpperCase() + post.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 hidden lg:table-cell">{formatDate(post.createdAt)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500 hidden lg:table-cell">
                        {post.status === 'scheduled' && post.scheduledFor
                          ? `Sched. ${formatDateTime(post.scheduledFor)}`
                          : formatDate(post.publishedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => router.push(`/dashboard/admin/content/${post.id}`)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                            title="Edit">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button onClick={() => featureMut.mutate({ id: post.id, featured: !post.featured })}
                            className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                            title={post.featured ? 'Unfeature' : 'Feature'}
                            style={{ color: post.featured ? '#f59e0b' : '#94a3b8' }}>
                            {post.featured ? <Star className="w-4 h-4 fill-current" /> : <StarOff className="w-4 h-4" />}
                          </button>
                          {post.status !== 'published' ? (
                            <button onClick={() => publishMut.mutate(post.id)}
                              className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 transition-colors"
                              title="Publish now">
                              <Send className="w-4 h-4" />
                            </button>
                          ) : (
                            <button onClick={() => unpublishMut.mutate(post.id)}
                              className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-400 hover:text-amber-600 transition-colors"
                              title="Unpublish">
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                          {post.status !== 'archived' && (
                            <button onClick={() => archiveMut.mutate(post.id)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                              title="Archive">
                              <Archive className="w-4 h-4" />
                            </button>
                          )}
                          <button onClick={() => { if (confirm('Delete this post permanently?')) deleteMut.mutate(post.id); }}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
                            title="Delete">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Showing {((page - 1) * 15) + 1}–{Math.min(page * 15, total)} of {total}
            </p>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm text-slate-600 font-medium">Page {page} of {pages}</span>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
