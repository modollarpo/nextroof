'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import Image from 'next/image';
import { X, MapPin, Star, Zap, ArrowRight, BarChart3, Search } from 'lucide-react';
import { compareProperties, searchProperties } from '@/lib/api/index';
import { formatCurrency } from '@/lib/currency';
import { Button, Spinner } from '@/components/ui/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';
import { useSeo } from '@/lib/use-seo';

export default function ComparePage() {
  useSeo({
    title: 'Compare Properties Side by Side',
    description: 'Compare properties side by side on price, features and location. Make smarter buying and renting decisions with NextRoof.',
    path: '/compare',
    focusKeyphrase: 'compare properties',
    keywords: ['compare properties', 'property comparison tool', 'compare houses', 'compare flats', 'side by side property comparison', 'property price comparison'],
  });

  const user = useAuthStore(s => s.user);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  const { mutate: doSearch, isPending: searching } = useMutation({
    mutationFn: () => searchProperties({ q: searchQuery, limit: 8 } as any),
    onSuccess: (data: any) => setSearchResults(data?.results ?? []),
    onError: () => toast.error('Search failed'),
  });

  const { mutate: doCompare, data: comparison, isPending: comparing } = useMutation({
    mutationFn: () => compareProperties(selectedIds),
    onError: () => toast.error('Comparison failed'),
  });

  function toggleProperty(id: string) {
    setSelectedIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= 4) { toast.error('Maximum 4 properties to compare'); return prev; }
      return [...prev, id];
    });
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-teal-600" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Compare Properties</h1>
            <p className="text-sm text-slate-500">Select 2–4 properties to compare side-by-side</p>
          </div>
        </div>
      </div>

      {/* Search + selected */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left: search and results */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 space-y-4">
            {/* Search box */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <label className="text-sm font-semibold text-slate-900 mb-2 block">Find properties to compare</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && searchQuery.length >= 2 && doSearch()}
                  placeholder="e.g. 2-bed in London"
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal"
                />
                <Button size="sm" onClick={() => doSearch()} loading={searching}>
                  <Search className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Search results */}
            {searchResults.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <label className="text-sm font-semibold text-slate-900 mb-3 block">Results</label>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {searchResults.map((p: any) => {
                    const isSelected = selectedIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        onClick={() => toggleProperty(p.id)}
                        className={`w-full text-left p-3 rounded-xl border-2 transition-all ${
                          isSelected
                            ? 'border-teal bg-teal-50'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center mt-0.5 shrink-0 ${
                            isSelected ? 'border-teal bg-teal' : 'border-slate-300'
                          }`}>
                            {isSelected && <span className="text-white text-xs">&#10003;</span>}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">{p.title}</p>
                            <p className="text-xs text-slate-500">
                              {formatCurrency(Number(p.price), p.currency)} · {p.bedrooms}bed · {p.city}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Selected count */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-semibold text-slate-900">Selected ({selectedIds.length}/4)</label>
                {selectedIds.length > 0 && (
                  <button onClick={() => setSelectedIds([])} className="text-xs text-slate-500 hover:text-red-500">Clear all</button>
                )}
              </div>
              {selectedIds.length === 0 ? (
                <p className="text-xs text-slate-500">Search and select properties to compare</p>
              ) : (
                <div className="space-y-2">
                  {selectedIds.map(id => {
                    const p = searchResults.find((r: any) => r.id === id);
                    return (
                      <div key={id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50">
                        <span className="text-xs text-slate-700 truncate">{p?.title ?? id}</span>
                        <button onClick={() => toggleProperty(id)} className="text-slate-500 hover:text-red-500">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <Button
                className="w-full mt-3"
                size="sm"
                disabled={selectedIds.length < 2}
                loading={comparing}
                onClick={() => doCompare()}
              >
                Compare Now
              </Button>
            </div>
          </div>
        </div>

        {/* Right: comparison results */}
        <div className="lg:col-span-2">
          {!comparison ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
                <BarChart3 className="w-8 h-8 text-slate-300" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 mb-1">No comparison yet</h2>
              <p className="text-sm text-slate-500 max-w-sm">
                Search for properties on the left, select 2–4, and click &ldquo;Compare Now&rdquo; to see a side-by-side analysis.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Summary */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">Summary</h2>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-3 rounded-xl bg-slate-50">
                    <p className="text-xs text-slate-500">Price Range</p>
                    <p className="text-sm font-bold text-slate-900">
                      {comparison.summary.priceRange.currency}{' '}
                      {comparison.summary.priceRange.min.toLocaleString()} – {comparison.summary.priceRange.max.toLocaleString()}
                    </p>
                  </div>
                  <div className="text-center p-3 rounded-xl bg-slate-50">
                    <p className="text-xs text-slate-500">Avg Bedrooms</p>
                    <p className="text-sm font-bold text-slate-900">{comparison.summary.avgBeds}</p>
                  </div>
                  <div className="text-center p-3 rounded-xl bg-slate-50">
                    <p className="text-xs text-slate-500">Avg Size</p>
                    <p className="text-sm font-bold text-slate-900">{comparison.summary.avgSqM}m²</p>
                  </div>
                </div>
              </div>

              {/* AI Recommendation */}
              {comparison.aiRecommendation && (
                <div className="rounded-2xl border border-teal-200 bg-teal-50 p-5">
                  <div className="flex items-center gap-2 mb-2">
                    <Zap className="w-4 h-4 text-teal-600" />
                    <p className="text-xs font-bold text-teal-700 uppercase tracking-wide">Kiki AI Recommendation</p>
                  </div>
                  <p className="text-sm text-teal-800 leading-relaxed">{comparison.aiRecommendation}</p>
                </div>
              )}

              {/* Comparison grid */}
              <div className="overflow-x-auto">
                <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${comparison.properties.length}, minmax(200px, 1fr))` }}>
                  {comparison.properties.map((p: any, i: number) => (
                    <div key={p.id} className={`rounded-2xl border-2 p-4 ${
                      i === 0 ? 'border-teal bg-teal-50' : 'border-slate-200 bg-white'
                    } shadow-sm`}>
                      {/* Thumbnail */}
                      {p.thumbnailUrl && (
                        <div className="aspect-video rounded-xl overflow-hidden bg-slate-100 mb-3 relative">
                          <Image src={p.thumbnailUrl} alt={p.title} fill className="object-cover" sizes="(max-width: 768px) 50vw, 200px" unoptimized />
                        </div>
                      )}
                      <h3 className="text-sm font-bold text-slate-900 mb-2">{p.title}</h3>

                      {/* Value score */}
                      <div className="flex items-center gap-1 mb-3">
                        <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                        <span className="text-xs font-bold text-slate-700">{p.valueScore}/100</span>
                        <span className="text-[10px] text-slate-500 ml-1">value score</span>
                      </div>

                      {/* Stats */}
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Price</span>
                          <span className="font-semibold text-slate-900">{formatCurrency(Number(p.price), p.currency)}</span>
                        </div>
                        {p.pricePerSqm && (
                          <div className="flex justify-between">
                            <span className="text-slate-500">Price/m²</span>
                            <span className="font-semibold text-slate-900">{formatCurrency(Number(p.pricePerSqm), p.currency)}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-slate-500">Beds / Baths</span>
                          <span className="font-semibold text-slate-900">{p.bedrooms} / {p.bathrooms}</span>
                        </div>
                        {p.sqm && (
                          <div className="flex justify-between">
                            <span className="text-slate-500">Size</span>
                            <span className="font-semibold text-slate-900">{p.sqm}m²</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-slate-500">EPC</span>
                          <span className={`font-bold ${['A','B'].includes(p.epcRating) ? 'text-green-600' : ['C','D'].includes(p.epcRating) ? 'text-amber-600' : 'text-red-600'}`}>
                            {p.epcRating ?? '—'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Type</span>
                          <span className="font-semibold text-slate-900 capitalize">{p.propertyType}</span>
                        </div>
                      </div>

                      {/* Features */}
                      {p.features.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-200">
                          <p className="text-[10px] font-semibold text-slate-500 uppercase mb-1.5">Features</p>
                          <div className="flex flex-wrap gap-1">
                            {p.features.slice(0, 6).map((f: string) => (
                              <span key={f} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{f}</span>
                            ))}
                            {p.features.length > 6 && (
                              <span className="text-[10px] text-slate-500">+{p.features.length - 6}</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Link */}
                      <Link href={`/properties/${p.id}`} className="mt-3 w-full btn btn-secondary btn-sm text-center text-xs gap-1 inline-flex items-center justify-center">
                        View Details <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
