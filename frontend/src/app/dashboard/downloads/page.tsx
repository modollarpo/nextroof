'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Shield, Image, BarChart3, FileCheck, Search, Archive } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { EmptyState } from '@/components/ui/index';
import { api } from '@/lib/api/index';

const CATEGORIES = [
  { id: 'all',         label: 'All files',       icon: Archive },
  { id: 'contracts',   label: 'Contracts',       icon: FileText },
  { id: 'compliance',  label: 'Compliance',      icon: Shield },
  { id: 'reports',     label: 'Reports',         icon: BarChart3 },
  { id: 'photos',      label: 'Photos',          icon: Image },
  { id: 'receipts',    label: 'Receipts',        icon: FileCheck },
];

const EXT_COLOR: Record<string, string> = {
  pdf: 'bg-red-50 text-red-600 border-red-100',
  doc: 'bg-blue-50 text-blue-600 border-blue-100',
  docx: 'bg-blue-50 text-blue-600 border-blue-100',
  png: 'bg-purple-50 text-purple-600 border-purple-100',
  jpg: 'bg-purple-50 text-purple-600 border-purple-100',
  xlsx: 'bg-green-50 text-green-600 border-green-100',
};

export default function DownloadsPage() {
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['downloads', cat, q],
    queryFn: () => api.get(`/blockchain/documents?category=${cat === 'all' ? '' : cat}&search=${q}&limit=50`).then(r => r.data),
    staleTime: 60_000,
  });
  const files: any[] = data?.results ?? [];

  const fmtSize = (bytes: number) => bytes > 1_000_000 ? `${(bytes/1_000_000).toFixed(1)} MB` : bytes > 1_000 ? `${(bytes/1_000).toFixed(0)} KB` : `${bytes} B`;

  return (
    <DashboardShell title="Downloads" subtitle="All your documents ready to download">
      <div className="page-container">
        <div className="flex gap-4 mb-6 flex-wrap items-center">
          <div className="relative flex-1 min-w-52">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"/>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search files…" className="input w-full pl-9"/>
          </div>
        </div>
        <div className="flex gap-2 mb-6 flex-wrap">
          {CATEGORIES.map(c => {
            const Icon = c.icon;
            return (
              <button key={c.id} onClick={() => setCat(c.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all border ${cat === c.id ? 'bg-navy text-white border-navy' : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'}`}>
                <Icon className="w-3.5 h-3.5"/>{c.label}
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_,i) => <div key={i} className="skeleton h-28 rounded-2xl"/>)}
          </div>
        ) : files.length === 0 ? (
          <EmptyState icon={<Download className="w-8 h-8"/>} title="No files" description="Documents will appear here once generated or uploaded."/>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {files.map((f: any) => {
              const ext = (f.name ?? f.documentType ?? 'pdf').split('.').pop()?.toLowerCase() ?? 'pdf';
              const extClass = EXT_COLOR[ext] ?? 'bg-slate-50 text-slate-600 border-slate-100';
              return (
                <div key={f.id} className="card p-4 hover:shadow-md hover:border-teal-200 transition-all group">
                  <div className="flex items-start gap-3 mb-3">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 font-bold text-xs ${extClass}`}>
                      {ext.toUpperCase().slice(0,4)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 text-sm truncate">{f.name ?? f.documentType}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{f.size ? fmtSize(f.size) : ''} · {new Date(f.createdAt).toLocaleDateString('en-GB')}</p>
                    </div>
                  </div>
                  {f.blockchainHash && (
                    <p className="text-xs font-mono text-slate-500 truncate mb-3" title={f.blockchainHash}>
                      {f.blockchainHash.slice(0,24)}…
                    </p>
                  )}
                  {(f.url || f.pdfUrl) ? (
                    <a href={f.url ?? f.pdfUrl} download={f.name} target="_blank" rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-700 transition-all">
                      <Download className="w-4 h-4"/>Download
                    </a>
                  ) : (
                    <span className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-slate-100 text-sm font-semibold text-slate-300">
                      <Download className="w-4 h-4"/>No file
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
