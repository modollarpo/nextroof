'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Sparkles, Copy, Check, Wand2,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, EmptyState } from '@/components/ui/index';
import { generatePropertyDescription, generateMultipleDescriptions, generateSocialPosts } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function AIDescriptionsPage() {
  const [propertyType, setPropertyType] = useState('flat');
  const [bedrooms, setBedrooms] = useState(2);
  const [bathrooms, setBathrooms] = useState(1);
  const [price, setPrice] = useState(1500);
  const [listingType, setListingType] = useState('rent');
  const [features, setFeatures] = useState('parking, garden, ensuite');
  const [country, setCountry] = useState('GB');
  const [style, setStyle] = useState('professional');
  const [generated, setGenerated] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  const generate = useMutation({
    mutationFn: () => generatePropertyDescription({
      propertyType,
      bedrooms,
      bathrooms,
      price,
      listingType,
      features: features.split(',').map(f => f.trim()).filter(Boolean),
      country,
      style,
    }),
    onSuccess: (data) => setGenerated(data),
    onError: () => toast.error('Generation failed'),
  });

  const generateAll = useMutation({
    mutationFn: () => generateMultipleDescriptions({
      propertyType,
      bedrooms,
      bathrooms,
      price,
      listingType,
      features: features.split(',').map(f => f.trim()).filter(Boolean),
      country,
    }),
    onSuccess: (data) => setGenerated({ styles: data }),
    onError: () => toast.error('Generation failed'),
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const STYLES = [
    { value: 'professional', label: 'Professional', desc: 'Clear, informative, factual' },
    { value: 'luxury', label: 'Luxury', desc: 'Elegant, aspirational' },
    { value: 'family', label: 'Family', desc: 'Warm, welcoming' },
    { value: 'investor', label: 'Investor', desc: 'ROI-focused, data-driven' },
    { value: 'casual', label: 'Casual', desc: 'Friendly, approachable' },
  ];

  return (
    <DashboardShell title="AI Property Descriptions" subtitle="Generate compelling listing descriptions with AI">
      <div className="page-container section-gap">

        {/* Property details form */}
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 to-teal-500 flex items-center justify-center">
              <Sparkles className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Property Details</h3>
              <p className="text-xs text-slate-500">Enter details to generate a listing description</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="label">Property Type</label>
              <select className="input" value={propertyType} onChange={e => setPropertyType(e.target.value)}>
                <option value="flat">Flat</option>
                <option value="terraced">Terraced</option>
                <option value="semi-detached">Semi-Detached</option>
                <option value="detached">Detached</option>
                <option value="bungalow">Bungalow</option>
                <option value="cottage">Cottage</option>
              </select>
            </div>
            <div>
              <label className="label">Bedrooms</label>
              <select className="input" value={bedrooms} onChange={e => setBedrooms(parseInt(e.target.value))}>
                {[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Bathrooms</label>
              <select className="input" value={bathrooms} onChange={e => setBathrooms(parseInt(e.target.value))}>
                {[1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Price (£{listingType === 'rent' ? '/month' : ''})</label>
              <input type="number" className="input" value={price} onChange={e => setPrice(parseInt(e.target.value) || 0)} />
            </div>
            <div>
              <label className="label">Listing Type</label>
              <select className="input" value={listingType} onChange={e => setListingType(e.target.value)}>
                <option value="rent">To Rent</option>
                <option value="sale">For Sale</option>
              </select>
            </div>
            <div>
              <label className="label">Country</label>
              <select className="input" value={country} onChange={e => setCountry(e.target.value)}>
                <option value="GB">United Kingdom</option>
                <option value="NG">Nigeria</option>
                <option value="GH">Ghana</option>
                <option value="KE">Kenya</option>
                <option value="ZA">South Africa</option>
                <option value="AE">UAE</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="label">Features (comma-separated)</label>
              <input className="input" value={features} onChange={e => setFeatures(e.target.value)}
                placeholder="e.g. parking, garden, ensuite, fireplace, bay window" />
            </div>
          </div>

          {/* Style selector */}
          <div className="mt-5">
            <label className="label">Writing Style</label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {STYLES.map(s => (
                <button key={s.value} onClick={() => setStyle(s.value)}
                  className={`p-3 rounded-xl text-left transition-all ${
                    style === s.value
                      ? 'bg-teal-50 border-2 border-teal-500 shadow-sm'
                      : 'bg-slate-50 border-2 border-transparent hover:border-slate-200'
                  }`}>
                  <p className={`text-sm font-medium ${style === s.value ? 'text-teal-700' : 'text-slate-900'}`}>{s.label}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{s.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Generate buttons */}
          <div className="flex flex-wrap gap-3 mt-5">
            <Button variant="primary" onClick={() => generate.mutate()} loading={generate.isPending}
              leftIcon={<Wand2 className="w-4 h-4" />}>
              Generate Description
            </Button>
            <Button variant="secondary" onClick={() => generateAll.mutate()} loading={generateAll.isPending}
              leftIcon={<Sparkles className="w-4 h-4" />}>
              Generate All Styles
            </Button>
          </div>
        </div>

        {/* Generated content */}
        {generated && !generated.styles && (
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900">Generated Description</h3>
                <Badge color="blue">{generated.style}</Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{generated.wordCount} words</span>
                <button onClick={() => copyToClipboard(generated.description)}
                  className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
                  {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                </button>
              </div>
            </div>
            {generated.headline && (
              <p className="text-lg font-bold text-slate-900 mb-3">{generated.headline}</p>
            )}
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{generated.description}</p>
            
            {/* Compliance flags */}
            {generated.complianceFlags?.length > 0 && (
              <div className="mt-4 space-y-2">
                {generated.complianceFlags.map((flag: any, i: number) => (
                  <div key={i} className={`text-xs px-3 py-2 rounded-lg ${
                    flag.type === 'warning' ? 'bg-amber-50 text-amber-700' :
                    flag.type === 'error' ? 'bg-red-50 text-red-700' :
                    'bg-blue-50 text-blue-700'
                  }`}>
                    {flag.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Multiple styles */}
        {generated?.styles && (
          <div className="space-y-4">
            {generated.styles.map((desc: any, i: number) => (
              <div key={i} className="card p-5">
                <div className="flex items-center justify-between mb-3">
                  <Badge color="blue">{desc.style}</Badge>
                  <span className="text-xs text-slate-500">{desc.wordCount} words</span>
                </div>
                <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{desc.description}</p>
                <button onClick={() => copyToClipboard(desc.description)}
                  className="mt-3 text-xs text-teal-600 font-medium hover:text-teal-700">
                  Copy to clipboard
                </button>
              </div>
            ))}
          </div>
        )}

        {!generated && (
          <EmptyState icon={<Sparkles className="w-6 h-6" />} title="Generate property descriptions"
            description="Enter property details above and click Generate to create compelling listing copy" />
        )}
      </div>
    </DashboardShell>
  );
}
