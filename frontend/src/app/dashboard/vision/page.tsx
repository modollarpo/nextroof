'use client';

import { useState } from 'react';
import { Camera, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { api } from '@/lib/api/index';

interface AnalysisResult { analysisId: string; overallCondition: string; conditionScore: number; rooms: any[]; issuesDetected: any[]; estimatedRefurbCost: number; estimatedRefurbLow: number; estimatedRefurbHigh: number; currency: string; refurbBreakdown: any[]; imagesAnalysed: number; }

const COND_COLOR: Record<string, string> = { excellent: 'text-emerald-600 bg-emerald-50', good: 'text-blue-600 bg-blue-50', fair: 'text-amber-600 bg-amber-50', poor: 'text-orange-600 bg-orange-50', uninhabitable: 'text-red-600 bg-red-50' };
const SEV_COLOR: Record<string, string> = { minor: 'text-amber-700 bg-amber-50', moderate: 'text-orange-700 bg-orange-50', severe: 'text-red-700 bg-red-50' };

export default function VisionPage() {
  const [propertyId, setPropertyId] = useState('');
  const [images, setImages]         = useState<{ url: string; label: string }[]>([]);
  const [result, setResult]         = useState<AnalysisResult | null>(null);
  const [loading, setLoading]       = useState(false);
  const [expandedRoom, setExpandedRoom] = useState<number | null>(null);
  const [urlInput, setUrlInput]     = useState('');

  const addImageUrl = () => { if (urlInput.trim()) { setImages(imgs => [...imgs, { url: urlInput.trim(), label: `Image ${imgs.length + 1}` }]); setUrlInput(''); } };

  const analyse = async () => {
    if (!propertyId || !images.length) return;
    setLoading(true);
    try {
      const { data } = await api.post('/vision/property/' + propertyId + '/analyse', { images });
      setResult(data);
    } finally { setLoading(false); }
  };

  const scoreColor = (s: number) => s >= 80 ? 'text-emerald-600' : s >= 60 ? 'text-blue-600' : s >= 40 ? 'text-amber-600' : 'text-red-600';

  return (
    <DashboardShell title="AI Room Analysis" subtitle="Upload property images for AI-powered condition assessment and refurbishment cost estimates">
      <div className="page-container">

      {/* Input */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 mb-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Property ID</label>
          <input value={propertyId} onChange={e => setPropertyId(e.target.value)} placeholder="Property UUID"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Image URLs ({images.length} added)</label>
          <div className="flex gap-2">
            <input value={urlInput} onChange={e => setUrlInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && addImageUrl()}
              placeholder="https://storage.nextroof.co.uk/…"
              className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" />
            <button onClick={addImageUrl} className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-medium hover:bg-slate-200 transition-colors">Add</button>
          </div>
          {images.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {images.map((img, i) => (
                <span key={i} className="flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 text-xs rounded-full">
                  {img.label}
                  <button onClick={() => setImages(imgs => imgs.filter((_, j) => j !== i))} className="ml-1 hover:text-red-500">×</button>
                </span>
              ))}
            </div>
          )}
        </div>
        <button onClick={analyse} disabled={loading || !propertyId || !images.length}
          className="w-full py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
          {loading ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Analysing {images.length} images…</> : <><Camera className="w-4 h-4" /> Analyse Property</>}
        </button>
      </div>

      {result && (
        <div className="space-y-6">
          {/* Summary */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <span className={`text-4xl font-black ${scoreColor(result.conditionScore)}`}>{result.conditionScore}</span>
                <span className="text-slate-400 text-lg">/100</span>
                <span className={`ml-3 px-3 py-1 rounded-full text-sm font-medium capitalize ${COND_COLOR[result.overallCondition] ?? 'bg-slate-100 text-slate-600'}`}>{result.overallCondition}</span>
              </div>
              <div className="text-right">
                <p className="text-sm text-slate-500">Est. Refurb Cost</p>
                <p className="text-2xl font-bold text-slate-900">{result.currency} {result.estimatedRefurbCost.toLocaleString()}</p>
                <p className="text-xs text-slate-400">{result.currency} {result.estimatedRefurbLow.toLocaleString()} – {result.estimatedRefurbHigh.toLocaleString()}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 text-center">
              {[{ label: 'Rooms Analysed', value: result.rooms.length }, { label: 'Issues Found', value: result.issuesDetected.length }, { label: 'Images', value: result.imagesAnalysed }].map(s => (
                <div key={s.label} className="bg-slate-50 rounded-xl p-3">
                  <div className="text-xl font-bold text-slate-900">{s.value}</div>
                  <div className="text-xs text-slate-500">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Rooms */}
          {result.rooms.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100"><h2 className="font-semibold text-slate-900">Room Breakdown</h2></div>
              <div className="divide-y divide-slate-100">
                {result.rooms.map((room, i) => (
                  <div key={i}>
                    <button onClick={() => setExpandedRoom(expandedRoom === i ? null : i)}
                      className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors text-left">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-medium text-slate-900 capitalize">{room.roomType.replace(/_/g,' ')}</span>
                        {room.dimensions?.sqm && <span className="text-xs text-slate-500">{room.dimensions.sqm}m²</span>}
                        {room.issues?.length > 0 && <span className="px-2 py-0.5 bg-red-50 text-red-600 text-xs rounded-full">{room.issues.length} issue{room.issues.length > 1 ? 's' : ''}</span>}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-xs px-2 py-1 rounded-full ${COND_COLOR[room.condition] ?? 'bg-slate-100 text-slate-600'}`}>{room.condition}</span>
                        {expandedRoom === i ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                      </div>
                    </button>
                    {expandedRoom === i && room.issues?.length > 0 && (
                      <div className="px-6 pb-4 space-y-2">
                        {room.issues.map((issue: any, j: number) => (
                          <div key={j} className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl">
                            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-slate-900 capitalize">{issue.type.replace(/_/g,' ')}</span>
                                <span className={`text-xs px-1.5 py-0.5 rounded ${SEV_COLOR[issue.severity] ?? ''}`}>{issue.severity}</span>
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5">{issue.description}</p>
                              {issue.estimatedRepairCost && <p className="text-xs text-slate-700 font-medium mt-1">Est. {result.currency} {issue.estimatedRepairCost.toLocaleString()}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Refurb breakdown */}
          {result.refurbBreakdown.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100"><h2 className="font-semibold text-slate-900">Refurbishment Breakdown</h2></div>
              <div className="divide-y divide-slate-100">
                {result.refurbBreakdown.map((item, i) => (
                  <div key={i} className="px-6 py-4 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{item.description}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${item.priority === 'must' ? 'bg-red-50 text-red-600' : item.priority === 'should' ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-500'}`}>{item.priority}</span>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-900">{result.currency} {item.costLow.toLocaleString()} – {item.costHigh.toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div></DashboardShell>
  );
}

