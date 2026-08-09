'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, Download, Eye, Upload, Search, Shield, Clock, CheckCircle, AlertTriangle } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState } from '@/components/ui/index';
import { api } from '@/lib/api/index';

const FOLDERS = [
  { id: 'tenancy',    label: 'Tenancy Documents', icon: FileText,  color: 'text-blue-600',  bg: 'bg-blue-50',  border: 'border-blue-100'  },
  { id: 'compliance', label: 'Compliance',         icon: Shield,    color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-100' },
  { id: 'contracts',  label: 'Contracts',          icon: FileText,  color: 'text-purple-600',bg: 'bg-purple-50',border: 'border-purple-100'},
  { id: 'invoices',   label: 'Invoices',           icon: FileText,  color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100' },
  { id: 'kyc',        label: 'KYC / Identity',     icon: Shield,    color: 'text-teal-600',  bg: 'bg-teal-50',  border: 'border-teal-100'  },
  { id: 'other',      label: 'Other',              icon: FileText,  color: 'text-slate-600', bg: 'bg-slate-50', border: 'border-slate-100' },
];

export default function DocumentsPage() {
  const [folder, setFolder] = useState('tenancy');
  const [q, setQ] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['documents', folder, q],
    queryFn: () => api.get(`/blockchain/documents?category=${folder}${q ? `&search=${q}` : ''}`).then(r => r.data),
    staleTime: 60_000,
  });

  if (error) return <DashboardShell title="Documents" subtitle="Blockchain-verified document centre"><div className="page-container"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(error as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  const docs: any[] = data?.results ?? [];

  const statusIcon = (s: string) => {
    if (s === 'signed' || s === 'verified') return <CheckCircle className="w-4 h-4 text-green-500" />;
    if (s === 'pending') return <Clock className="w-4 h-4 text-amber-500" />;
    if (s === 'expired') return <AlertTriangle className="w-4 h-4 text-red-500" />;
    return <FileText className="w-4 h-4 text-slate-400" />;
  };

  return (
    <DashboardShell title="Documents" subtitle="Blockchain-verified document centre">
      <div className="page-container">
        <div className="flex gap-6">
          {/* Folder sidebar */}
          <div className="w-52 flex-shrink-0 space-y-1">
            {FOLDERS.map(f => {
              const Icon = f.icon;
              return (
                <button key={f.id} onClick={() => setFolder(f.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left ${folder === f.id ? `${f.bg} ${f.color} ${f.border} border` : 'text-slate-600 hover:bg-slate-50'}`}>
                  <Icon className={`w-4 h-4 ${folder === f.id ? f.color : 'text-slate-400'}`} />
                  {f.label}
                </button>
              );
            })}
            <div className="pt-3">
              <label className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border-2 border-dashed border-slate-200 hover:border-teal-300 cursor-pointer transition-colors text-sm text-slate-500 hover:text-teal-600">
                <Upload className="w-4 h-4" />Upload document
                <input type="file" className="hidden" accept=".pdf,.doc,.docx" />
              </label>
            </div>
          </div>

          {/* Document list */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-5">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search documents..." className="input w-full pl-9" />
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)}</div>
            ) : docs.length === 0 ? (
              <EmptyState icon={<FileText className="w-8 h-8" />} title={`No ${FOLDERS.find(f => f.id === folder)?.label ?? 'documents'}`} description="Documents will appear here once uploaded or generated." />
            ) : (
              <div className="space-y-2">
                {docs.map((doc: any) => (
                  <div key={doc.id} className="flex items-center gap-4 p-4 bg-white rounded-xl border border-slate-200 hover:border-teal-200 hover:shadow-sm transition-all group">
                    <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-5 h-5 text-slate-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{doc.name ?? doc.documentType}</p>
                      <p className="text-xs text-slate-400 mt-0.5 font-mono">{doc.blockchainHash?.slice(0, 20)}…</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {statusIcon(doc.status)}
                      <Badge color={doc.status === 'signed' ? 'green' : doc.status === 'pending' ? 'amber' : 'slate'}>
                        {doc.status}
                      </Badge>
                      <p className="text-xs text-slate-400">{new Date(doc.createdAt).toLocaleDateString('en-GB')}</p>
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      {doc.url && <a href={doc.url} target="_blank" rel="noopener noreferrer" aria-label="View document" className="p-2 rounded-lg hover:bg-slate-100"><Eye className="w-4 h-4 text-slate-500" /></a>}
                      {doc.url && <a href={doc.url} download target="_blank" rel="noopener noreferrer" aria-label="Download document" className="p-2 rounded-lg hover:bg-slate-100"><Download className="w-4 h-4 text-slate-500" /></a>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
