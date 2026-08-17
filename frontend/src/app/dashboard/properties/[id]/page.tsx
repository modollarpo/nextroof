'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import { Bed, Bath, Square, MapPin, Calendar, Eye, Zap, CheckCircle, XCircle } from 'lucide-react';
import { getProperty, publishProperty, getValuation, uploadPropertyImages, deletePropertyImage } from '@/lib/api/index';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Spinner, Alert } from '@/components/ui/index';
import { toast } from 'react-hot-toast';

export default function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();

  const { data: property, isLoading } = useQuery({ queryKey: ['property', id], queryFn: () => getProperty(id) });
  const { data: valuation } = useQuery({ queryKey: ['valuation', id], queryFn: () => getValuation(id), enabled: !!property });

  const publishMutation = useMutation({
    mutationFn: () => publishProperty(id),
    onSuccess: () => { toast.success('Property published!'); qc.invalidateQueries({ queryKey: ['property', id] }); },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Publish failed'),
  });

  if (isLoading) return <DashboardShell><div className="flex justify-center p-20"><Spinner size="lg" /></div></DashboardShell>;
  if (!property) return <DashboardShell><Alert variant="error">Property not found</Alert></DashboardShell>;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    try {
      await uploadPropertyImages(id, Array.from(files));
      toast.success('Images uploaded successfully');
      qc.invalidateQueries({ queryKey: ['property', id] });
    } catch {
      toast.error('Failed to upload images');
    }
  };

  const handleDeleteImage = async (mediaId: string) => {
    if (!confirm('Delete this image?')) return;
    try {
      await deletePropertyImage(id, mediaId);
      toast.success('Image deleted');
      qc.invalidateQueries({ queryKey: ['property', id] });
    } catch {
      toast.error('Failed to delete image');
    }
  };

  const p = property;
  const primaryPhoto = p.media?.find((m: any) => m.isPrimary) ?? p.media?.[0];

  return (
    <DashboardShell title={p.addressLine1}>
      <div className="page-container">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main */}
          <div className="lg:col-span-2 space-y-5">
            {/* Hero image */}
            <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-100">
              {primaryPhoto ? (
                <Image src={primaryPhoto.url} alt={p.addressLine1} fill className="object-cover" sizes="(max-width: 1024px) 100vw, 66vw" unoptimized />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300 text-6xl"></div>
              )}
              <div className="absolute top-4 left-4 flex gap-2">
                <Badge color={p.status === 'published' ? 'green' : 'slate'}>{p.status}</Badge>
                <Badge color="blue" className="capitalize">{p.listingType}</Badge>
              </div>
            </div>

            {/* Details card */}
            <div className="card p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">
                    {p.currency} {Number(p.price).toLocaleString()}
                    {p.listingType === 'rental' && <span className="text-base font-normal text-slate-500">/mo</span>}
                  </h1>
                  <p className="text-slate-600 flex items-center gap-1.5 mt-1">
                    <MapPin className="w-4 h-4" />{p.addressLine1}, {p.city}, {p.postcode}
                  </p>
                </div>
              </div>

              <div className="flex gap-6 py-4 border-y border-slate-100 mb-4">
                <span className="flex items-center gap-2 text-sm text-slate-700"><Bed className="w-4 h-4 text-slate-400" />{p.bedrooms} beds</span>
                <span className="flex items-center gap-2 text-sm text-slate-700"><Bath className="w-4 h-4 text-slate-400" />{p.bathrooms} baths</span>
                {p.sqm && <span className="flex items-center gap-2 text-sm text-slate-700"><Square className="w-4 h-4 text-slate-400" />{p.sqm} m²</span>}
                {p.epcRating && <span className="flex items-center gap-2 text-sm text-slate-700"><Zap className="w-4 h-4 text-green-500" />EPC {p.epcRating}</span>}
                <span className="flex items-center gap-2 text-sm text-slate-700"><Eye className="w-4 h-4 text-slate-400" />{p.viewCount} views</span>
              </div>

              {p.description && <p className="text-sm text-slate-600 leading-relaxed">{p.description}</p>}
              {p.aiDescription && (
                <div className="mt-4 p-4 rounded-xl bg-blue-50 border border-blue-100">
                  <p className="text-xs font-semibold text-blue-700 mb-1">✨ AI-Enhanced Description</p>
                  <p className="text-sm text-blue-900">{p.aiDescription}</p>
                </div>
              )}

              {p.features?.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Features</p>
                  <div className="flex flex-wrap gap-2">
                    {p.features.map((f: string) => (
                      <span key={f} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 rounded-full text-xs text-slate-700 border border-slate-200">
                        <CheckCircle className="w-3 h-3 text-green-500" />{f}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Images Section */}
            {p.media && p.media.filter((m: any) => m.mediaType === 'image').length > 0 && (
              <div className="card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-slate-800">Property Images</h3>
                  <label className="btn btn-secondary text-xs cursor-pointer">
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    Add Images
                  </label>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {p.media.filter((m: any) => m.mediaType === 'image').map((m: any) => (
                    <div key={m.id} className="relative group aspect-video rounded-xl overflow-hidden bg-slate-100">
                      <img src={m.url} alt={m.caption || ''} className="w-full h-full object-cover" />
                      {m.isPrimary && (
                        <span className="absolute top-2 left-2 bg-teal-500 text-white text-xs px-2 py-0.5 rounded-full">Primary</span>
                      )}
                      <button
                        onClick={() => handleDeleteImage(m.id)}
                        className="absolute top-2 right-2 bg-red-500 text-white w-6 h-6 rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {p.media && p.media.filter((m: any) => m.mediaType === 'image').length === 0 && (
              <div className="card p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-800">Property Images</h3>
                    <p className="text-sm text-slate-500">No images uploaded yet</p>
                  </div>
                  <label className="btn btn-primary text-xs cursor-pointer">
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    Upload Images
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Publish card */}
            {p.status !== 'published' && (
              <div className="card p-5">
                <h3 className="font-semibold mb-3">Publish Listing</h3>
                <p className="text-sm text-slate-500 mb-4">Requires at least 3 photos and a complete description.</p>
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => publishMutation.mutate()}
                  loading={publishMutation.isPending}
                >
                  Publish Now
                </Button>
              </div>
            )}

            {/* Kiki AVM */}
            {valuation && (
              <div className="card p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Kiki AI Valuation</p>
                <p className="text-2xl font-bold text-slate-900 mb-1">
                  {p.currency} {Number(valuation.estimatedValue).toLocaleString()}
                </p>
                <p className="text-xs text-slate-500 mb-3">
                  Range: {p.currency} {Number(valuation.rangeLow).toLocaleString()} — {Number(valuation.rangeHigh).toLocaleString()}
                </p>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Badge color={valuation.confidence >= 0.8 ? 'green' : 'amber'}>
                    {(valuation.confidence * 100).toFixed(0)}% confidence
                  </Badge>
                  <span>{valuation.comparablesUsed} comparables</span>
                </div>
              </div>
            )}

            {/* Quick stats */}
            <div className="card p-5 space-y-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Activity</p>
              {[
                { label: 'Total views', value: p.viewCount ?? 0 },
                { label: 'Saved by', value: `${p.savedCount ?? 0} users` },
                { label: 'Listed', value: p.publishedAt ? new Date(p.publishedAt).toLocaleDateString('en-GB') : 'Not yet' },
                { label: 'Last updated', value: new Date(p.updatedAt).toLocaleDateString('en-GB') },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between text-sm">
                  <span className="text-slate-500">{label}</span>
                  <span className="font-medium text-slate-900">{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
