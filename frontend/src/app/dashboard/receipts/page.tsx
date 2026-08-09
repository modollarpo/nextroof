'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Receipt, Download, Search, CheckCircle, FileText, TrendingUp } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { EmptyState } from '@/components/ui/index';
import { api } from '@/lib/api/index';

const TYPE_CFG: Record<string, { label: string; color: string; icon: any }> = {
  rent_receipt:      { label: 'Rent Receipt',        color: 'badge-green',  icon: Receipt },
  landlord_statement:{ label: 'Landlord Statement',  color: 'badge-blue',   icon: TrendingUp },
  invoice:           { label: 'Invoice',             color: 'badge-amber',  icon: FileText },
  deposit_receipt:   { label: 'Deposit Receipt',     color: 'badge-purple', icon: CheckCircle },
  maintenance_invoice:{ label: 'Maintenance Invoice',color: 'badge-teal',   icon: FileText },
};

export default function ReceiptsPage() {
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const { data, isLoading } = useQuery({
    queryKey: ['receipts', q, type],
    queryFn: () => api.get(`/payments/receipts?search=${q}&type=${type === 'all' ? '' : type}`).then(r => r.data),
    staleTime: 60_000,
  });
  const receipts: any[] = data?.results ?? [];

  const exportCsv = () => {
    const header = ['Reference', 'Type', 'Date', 'Amount', 'Description'];
    const rows = receipts.map(r => [
      r.reference ?? r.id,
      TYPE_CFG[r.type]?.label ?? r.type,
      r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-GB') : '',
      `${r.currency ?? ''} ${Number(r.amount || 0).toFixed(2)}`,
      r.description ?? '',
    ]);
    const csv = [header, ...rows]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextroof-receipts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardShell title="Receipts & Statements" subtitle="All payment records and financial documents">
      <div className="page-container space-y-6">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-52">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search receipts..." className="input w-full pl-9" />
          </div>
          <select value={type} onChange={e => setType(e.target.value)} className="select">
            <option value="all">All types</option>
            {Object.entries(TYPE_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <button onClick={exportCsv} disabled={receipts.length === 0} className="btn-secondary btn-sm gap-2"><Download className="w-4 h-4" />Export all</button>
        </div>

        {isLoading ? (
          <div className="space-y-2">{[...Array(5)].map((_,i) => <div key={i} className="skeleton h-16 rounded-xl"/>)}</div>
        ) : receipts.length === 0 ? (
          <EmptyState icon={<Receipt className="w-8 h-8"/>} title="No receipts yet" description="Payment receipts and financial statements will appear here as transactions are processed."/>
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>{['Document','Type','Date','Amount','Status',''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-400">{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {receipts.map((r: any) => {
                  const cfg = TYPE_CFG[r.type] ?? { label: r.type, color: 'badge-slate', icon: FileText };
                  const Icon = cfg.icon;
                  return (
                    <tr key={r.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center flex-shrink-0">
                            <Icon className="w-4 h-4 text-slate-500"/>
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{r.reference ?? r.id}</p>
                            <p className="text-xs text-slate-400">{r.description}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3"><span className={`badge ${cfg.color}`}>{cfg.label}</span></td>
                      <td className="px-4 py-3 text-slate-500 text-xs font-mono">{new Date(r.createdAt).toLocaleDateString('en-GB')}</td>
                      <td className="px-4 py-3 font-semibold font-mono text-slate-900">{r.currency} {Number(r.amount || 0).toLocaleString(undefined,{minimumFractionDigits:2})}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle className="w-3.5 h-3.5 text-green-500"/>
                          <span className="text-xs text-green-700 font-semibold">Verified</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          {r.pdfUrl && (
                            <a href={r.pdfUrl} download target="_blank" rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 px-2.5 py-1.5 rounded-lg hover:bg-teal-50 transition-colors">
                              <Download className="w-3.5 h-3.5"/>PDF
                            </a>
                          )}

                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
