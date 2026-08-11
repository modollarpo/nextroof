'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell, Search, Trash2, Clock, Mail, ArrowRight, Plus, Settings } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSavedSearches, deleteSavedSearch } from '@/lib/api/index';
import { Spinner, EmptyState } from '@/components/ui/index';
import { useAuthStore } from '@/stores/auth.store';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useSeo } from '@/lib/use-seo';

const ALERT_FREQUENCIES = [
  { value: 'instant', label: 'Instant', desc: 'Get notified immediately when a match is found' },
  { value: 'daily', label: 'Daily digest', desc: 'One email per day with all new matches' },
  { value: 'weekly', label: 'Weekly digest', desc: 'Weekly summary of new matches' },
];

export default function SavedSearchesPage() {
  useSeo({
    title: 'Saved Searches & Property Alerts',
    description: 'Manage your saved property searches and get instant alerts when new matching properties are listed on NextRoof.',
    path: '/saved-searches',
    focusKeyphrase: 'saved property searches',
    keywords: ['saved property searches', 'property alerts', 'new listing alerts', 'property notifications', 'property email alerts', 'saved searches'],
  });

  const user = useAuthStore(s => s.user);
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: searches, isLoading } = useQuery({
    queryKey: ['saved-searches'],
    queryFn: getSavedSearches,
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSavedSearch(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-searches'] });
      toast.success('Search deleted');
    },
    onError: () => toast.error('Failed to delete'),
  });

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="Sign in to view saved searches"
          description="Save your property searches and get instant alerts when new matching properties are listed."
          action={{ label: 'Sign In', onClick: () => router.push('/login') }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center">
            <Bell className="w-5 h-5 text-teal-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Saved Searches & Alerts</h1>
            <p className="text-sm text-slate-500">Get notified when new properties match your criteria</p>
          </div>
        </div>
        <Link href="/buy" className="btn btn-primary btn-sm gap-1.5">
          <Plus className="w-4 h-4" /> New Search
        </Link>
      </div>

      {/* How it works */}
      <div className="mb-8 p-5 rounded-2xl bg-teal-50 border border-teal-200">
        <h2 className="text-sm font-semibold text-teal-800 mb-3">How saved searches work</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            { icon: Search, title: '1. Search', desc: 'Run any property search with your preferred filters' },
            { icon: Bell, title: '2. Save', desc: 'Click "Save Search" to store your criteria and set alert frequency' },
            { icon: Mail, title: '3. Get alerts', desc: 'Receive email/WhatsApp notifications when new matches are found' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-teal-100 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-teal-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-teal-900">{title}</p>
                <p className="text-xs text-teal-700">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Saved searches list */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : !searches?.length ? (
        <div className="text-center py-16">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
            <Bell className="w-7 h-7 text-slate-300" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mb-1">No saved searches yet</h2>
          <p className="text-sm text-slate-500 mb-4">Save a search to get alerts when new matching properties are listed.</p>
          <Link href="/buy" className="btn btn-primary btn-sm gap-1.5">
            <Search className="w-4 h-4" /> Start Searching
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {searches.map((search: any) => {
            const filters = search.filters ?? {};
            const summary = [
              filters.listingType === 'sale' ? 'For Sale' : filters.listingType === 'lettings' ? 'To Rent' : '',
              filters.city ? `in ${filters.city}` : '',
              filters.minBeds || filters.maxBeds ? `${filters.minBeds ?? 0}–${filters.maxBeds ?? 'any'} beds` : '',
              filters.minPrice || filters.maxPrice ? `${filters.currency ?? '£'}${(filters.minPrice ?? 0).toLocaleString()}–${filters.maxPrice ? filters.maxPrice.toLocaleString() : 'max'}` : '',
            ].filter(Boolean).join(' · ') || 'All properties';

            return (
              <div key={search.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{summary}</p>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      Saved {new Date(search.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                      <span className="mx-1">·</span>
                      Alert: {search.alertFrequency ?? 'instant'}
                    </p>
                    {search.resultCount != null && (
                      <p className="text-xs text-slate-400 mt-1">{search.resultCount} properties match</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => deleteMutation.mutate(search.id)}
                      className="p-2 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
                      title="Delete search"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Quick actions */}
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-100">
                  <Link
                    href={`/buy?${new URLSearchParams(filters).toString()}`}
                    className="btn btn-secondary btn-sm text-xs gap-1"
                  >
                    <Search className="w-3 h-3" /> Run Search
                  </Link>
                  <Link
                    href={`/map?${new URLSearchParams(filters).toString()}`}
                    className="btn btn-secondary btn-sm text-xs gap-1"
                  >
                    <ArrowRight className="w-3 h-3" /> View on Map
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Alert preferences */}
      <div className="mt-10 pt-8 border-t border-slate-200">
        <h2 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Settings className="w-4 h-4" /> Alert Delivery Preferences
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          {ALERT_FREQUENCIES.map(f => (
            <div key={f.value} className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center gap-2 mb-2">
                {f.value === 'instant' ? <Bell className="w-4 h-4 text-teal-600" /> :
                 f.value === 'daily' ? <Mail className="w-4 h-4 text-blue-600" /> :
                 <Clock className="w-4 h-4 text-amber-600" />}
                <p className="text-sm font-semibold text-slate-900">{f.label}</p>
              </div>
              <p className="text-xs text-slate-500">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
