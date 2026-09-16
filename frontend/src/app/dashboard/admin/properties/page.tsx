'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import Image from 'next/image';
import {
  Search, Plus, Trash2, Eye, Globe, Home, ChevronDown,
  MoreVertical, Pencil, Ban, ArrowUpDown, ExternalLink,
  CheckSquare, Square
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Badge } from '@/components/ui/index';
import { toast } from 'react-hot-toast';
import {
  getAdminProperties, deleteAdminProperty, publishAdminProperty,
  unpublishAdminProperty, bulkPublishProperties, bulkUnpublishProperties, bulkDeleteProperties
} from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { formatDate } from '@/lib/utils';
import { formatCurrency } from '@/lib/currency';
import { isImageMedia } from '@/lib/utils/media';

const STATUS_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  published:   { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  draft:       { bg: 'bg-slate-100', text: 'text-slate-600',   dot: 'bg-slate-400' },
  available:   { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  under_offer: { bg: 'bg-amber-50',  text: 'text-amber-700',   dot: 'bg-amber-500' },
  sold:        { bg: 'bg-slate-100', text: 'text-slate-600',   dot: 'bg-slate-500' },
  let:         { bg: 'bg-purple-50', text: 'text-purple-700',  dot: 'bg-purple-500' },
  unavailable: { bg: 'bg-red-50',    text: 'text-red-700',     dot: 'bg-red-500' },
  archived:    { bg: 'bg-slate-50',  text: 'text-slate-500',   dot: 'bg-slate-400' },
};

const LISTING_TYPES = ['sale', 'lettings', 'rental', 'rent', 'commercial'];
const PROPERTY_TYPES = ['flat', 'house', 'bungalow', 'maisonette', 'studio', 'land', 'commercial', 'new_build'];

export default function AdminPropertiesPage() {
  const user = useAuthStore(s => s.user);
  const qc = useQueryClient();
  const [filters, setFilters] = useState({
    search: '', status: '', listingType: '', propertyType: '', page: '1', limit: '25',
  });
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<string>('');

  const params: any = {};
  if (filters.search) params.search = filters.search;
  if (filters.status) params.status = filters.status;
  if (filters.listingType) params.listingType = filters.listingType;
  if (filters.propertyType) params.propertyType = filters.propertyType;
  params.page = filters.page;
  params.limit = filters.limit;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-properties', params],
    queryFn: () => getAdminProperties(params),
  });

  const publishMut = useMutation({
    mutationFn: (id: string) => publishAdminProperty(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-properties'] }); toast.success('Property published'); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed'),
  });

  const unpublishMut = useMutation({
    mutationFn: (id: string) => unpublishAdminProperty(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-properties'] }); toast.success('Property unpublished'); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteAdminProperty(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-properties'] }); toast.success('Property deleted'); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed'),
  });

  const bulkPublishMut = useMutation({
    mutationFn: (ids: string[]) => bulkPublishProperties(ids),
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ['admin-properties'] }); setSelected(new Set()); toast.success(`${data.published} properties published`); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed'),
  });

  const bulkUnpublishMut = useMutation({
    mutationFn: (ids: string[]) => bulkUnpublishProperties(ids),
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ['admin-properties'] }); setSelected(new Set()); toast.success(`${data.unpublished} properties unpublished`); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed'),
  });

  const bulkDeleteMut = useMutation({
    mutationFn: (ids: string[]) => bulkDeleteProperties(ids),
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ['admin-properties'] }); setSelected(new Set()); toast.success(`${data.deleted} properties deleted`); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed'),
  });

  const toggleSelect = (id: string) => setSelected(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const toggleSelectAll = () => {
    if (selected.size === results.length) { setSelected(new Set()); } else { setSelected(new Set(results.map((p: any) => p.id))); }
  };

  const executeBulkAction = () => {
    const ids = Array.from(selected);
    if (ids.length === 0) { toast.error('No properties selected'); return; }
    if (bulkAction === 'publish') bulkPublishMut.mutate(ids);
    else if (bulkAction === 'unpublish') bulkUnpublishMut.mutate(ids);
    else if (bulkAction === 'delete') {
      if (confirm(`Delete ${ids.length} properties permanently?`)) bulkDeleteMut.mutate(ids);
    }
    setBulkAction('');
  };

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) {
    return <DashboardShell><div className="p-20 text-center text-slate-500">Access denied</div></DashboardShell>;
  }

  const results: any[] = data?.results ?? [];
  const total: number = data?.total ?? 0;

  return (
    <DashboardShell title="Property Management" subtitle="View and manage all platform properties">
      <div className="px-4 lg:px-6 py-6 max-w-[1600px] mx-auto space-y-5">
        {/* Stats bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total', value: total, color: 'text-slate-800' },
            { label: 'Published', value: results.filter(r => r.status === 'published').length, color: 'text-emerald-600' },
            { label: 'Draft', value: results.filter(r => r.status === 'draft').length, color: 'text-slate-500' },
            { label: 'This Page', value: results.length, color: 'text-blue-600' },
          ].map(stat => (
            <div key={stat.label} className="bg-white rounded-xl border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500 uppercase font-medium">{stat.label}</p>
              <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              className="pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm w-full focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              placeholder="Search address, city, or postcode…"
              value={filters.search}
              onChange={e => setFilters(f => ({ ...f, search: e.target.value, page: '1' }))}
            />
          </div>
          <select
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            value={filters.status}
            onChange={e => setFilters(f => ({ ...f, status: e.target.value, page: '1' }))}
          >
            <option value="">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="under_offer">Under Offer</option>
            <option value="sold">Sold</option>
            <option value="archived">Archived</option>
          </select>
          <select
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            value={filters.listingType}
            onChange={e => setFilters(f => ({ ...f, listingType: e.target.value, page: '1' }))}
          >
            <option value="">All Types</option>
            {LISTING_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            value={filters.propertyType}
            onChange={e => setFilters(f => ({ ...f, propertyType: e.target.value, page: '1' }))}
          >
            <option value="">All Categories</option>
            {PROPERTY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <span className="text-xs text-slate-500 ml-auto">{total} properties</span>
        </div>

        {/* Bulk Action Bar */}
        {selected.size > 0 && (
          <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-teal-800">{selected.size} selected</span>
            <select
              className="px-3 py-1.5 rounded-lg border border-teal-200 text-sm bg-white focus:outline-none"
              value={bulkAction}
              onChange={e => setBulkAction(e.target.value)}
            >
              <option value="">Choose action…</option>
              <option value="publish">Publish</option>
              <option value="unpublish">Unpublish</option>
              <option value="delete">Delete</option>
            </select>
            <button
              className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50"
              disabled={!bulkAction || bulkPublishMut.isPending || bulkUnpublishMut.isPending || bulkDeleteMut.isPending}
              onClick={executeBulkAction}
            >
              {bulkPublishMut.isPending || bulkUnpublishMut.isPending || bulkDeleteMut.isPending ? 'Processing…' : 'Apply'}
            </button>
            <button className="px-3 py-1.5 rounded-lg text-sm text-slate-500 hover:bg-white" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        )}

        {/* Table */}
        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : results.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 py-16 text-center">
            <Home className="w-12 h-12 text-slate-200 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800 mb-1">No properties found</h3>
            <p className="text-sm text-slate-500">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {/* Table header */}
            <div className="hidden lg:grid grid-cols-[40px_80px_1fr_100px_120px_100px_120px_100px_90px] gap-3 items-center px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <div className="flex items-center justify-center">
                <button onClick={toggleSelectAll} className="text-slate-500 hover:text-teal-600">
                  {selected.size === results.length && results.length > 0 ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                </button>
              </div>
              <div>Photo</div>
              <div>Property</div>
              <div>Status</div>
              <div>Price</div>
              <div>Specs</div>
              <div>Agency</div>
              <div>Created</div>
              <div className="text-right">Actions</div>
            </div>

            {/* Rows */}
            {results.map((p: any) => {
              const photos = p.media?.filter(isImageMedia) ?? [];
              const primaryPhoto = photos.find((m: any) => m.isPrimary) ?? photos[0];
              const statusStyle = STATUS_STYLES[p.status] ?? STATUS_STYLES.draft;
              const isMenuOpen = openMenu === p.id;

              return (
                <div
                  key={p.id}
                  className="group grid grid-cols-1 lg:grid-cols-[40px_80px_1fr_100px_120px_100px_120px_100px_90px] gap-3 items-center px-4 py-3 border-b border-slate-100 hover:bg-slate-50/80 transition-colors"
                >
                  {/* Checkbox */}
                  <div className="flex items-center justify-center">
                    <button onClick={() => toggleSelect(p.id)} className="text-slate-500 hover:text-teal-600">
                      {selected.has(p.id) ? <CheckSquare className="w-4 h-4 text-teal-600" /> : <Square className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Thumbnail */}
                  <div className="hidden lg:block relative w-16 h-12 rounded-lg overflow-hidden bg-slate-100">
                    {primaryPhoto ? (
                      <Image src={primaryPhoto.url} alt="" fill className="object-cover" sizes="64px" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Home className="w-4 h-4 text-slate-300" />
                      </div>
                    )}
                  </div>

                  {/* Address + type */}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{p.addressLine1}</p>
                    <p className="text-xs text-slate-500 truncate">{p.city}{p.postcode ? `, ${p.postcode}` : ''}</p>
                    <span className="text-[10px] text-slate-500 uppercase font-medium">{p.listingType} · {p.propertyType}</span>
                  </div>

                  {/* Status */}
                  <div className="hidden lg:block">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${statusStyle.bg} ${statusStyle.text}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
                      {p.status}
                    </span>
                  </div>

                  {/* Price */}
                  <div className="hidden lg:block">
                    <p className="text-sm font-bold text-slate-800">{formatCurrency(Number(p.price), p.currency)}</p>
                    {p.listingType === 'rental' && <p className="text-[10px] text-slate-500">/mo</p>}
                  </div>

                  {/* Specs */}
                  <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-500">
                    <span>{p.bedrooms ?? '—'}bd</span>
                    <span>{p.bathrooms ?? '—'}ba</span>
                    {p.sqm && <span>{p.sqm}m²</span>}
                  </div>

                  {/* Agency */}
                  <div className="hidden lg:block">
                    <p className="text-xs text-slate-600 truncate">{p.agencyName}</p>
                  </div>

                  {/* Date */}
                  <div className="hidden lg:block">
                    <p className="text-[11px] text-slate-500">{formatDate(p.createdAt)}</p>
                  </div>

                  {/* Actions */}
                  <div className="hidden lg:flex items-center justify-end gap-1">
                    <Link
                      href={`/properties/${p.id}`}
                      target="_blank"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="View public page"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    {p.status !== 'published' ? (
                      <button
                        onClick={() => publishMut.mutate(p.id)}
                        disabled={publishMut.isPending}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-colors disabled:opacity-50"
                        title="Publish"
                      >
                        <Globe className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => unpublishMut.mutate(p.id)}
                        disabled={unpublishMut.isPending}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors disabled:opacity-50"
                        title="Unpublish"
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {user?.role === 'super_admin' && (
                      <button
                        onClick={() => { if (confirm(`Delete ${p.addressLine1}?`)) deleteMut.mutate(p.id); }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Mobile row */}
                  <div className="lg:hidden flex items-center justify-between gap-3 pt-2 border-t border-slate-100 mt-2">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${statusStyle.bg} ${statusStyle.text}`}>
                        {p.status}
                      </span>
                      <span className="text-sm font-bold text-slate-800">{formatCurrency(Number(p.price), p.currency)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => publishMut.mutate(p.id)} className="p-1.5 rounded text-emerald-600"><Globe className="w-3.5 h-3.5" /></button>
                      <button onClick={() => { if (confirm('Delete?')) deleteMut.mutate(p.id); }} className="p-1.5 rounded text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {(() => {
          const tp = Math.ceil(total / parseInt(filters.limit));
          return tp > 1 && (
            <div className="flex items-center justify-center gap-1">
              {Array.from({ length: Math.min(tp, 10) }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  onClick={() => setFilters(f => ({ ...f, page: String(p) }))}
                  className={`w-8 h-8 text-xs rounded-lg transition-colors ${String(p) === filters.page ? 'bg-teal-500 text-white' : 'hover:bg-slate-100 text-slate-600'}`}
                >{p}</button>
              ))}
            </div>
          );
        })()}
      </div>
    </DashboardShell>
  );
}
