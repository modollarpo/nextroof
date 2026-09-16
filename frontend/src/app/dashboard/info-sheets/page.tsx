'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen, CheckCircle, Clock, AlertTriangle, Download,
  Eye,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal } from '@/components/ui/index';
import { getInfoSheets, getInfoSheetStats, generateInfoSheet, getInfoSheet, downloadInfoSheet } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function InfoSheetsPage() {
  const [tab, setTab] = useState<'sheets' | 'stats'>('sheets');
  const [filter, setFilter] = useState('all');
  const [viewSheet, setViewSheet] = useState<any>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['info-sheet-stats'],
    queryFn: getInfoSheetStats,
    staleTime: 60_000,
  });

  const { data: sheetsData, isLoading: sheetsLoading } = useQuery({
    queryKey: ['info-sheets', filter],
    queryFn: () => getInfoSheets({ status: filter, limit: 50 }),
    staleTime: 30_000,
  });

  const generate = useMutation({
    mutationFn: (tenancyId: string) => generateInfoSheet(tenancyId),
    onSuccess: () => { toast.success('Info sheet generated'); qc.invalidateQueries({ queryKey: ['info-sheets'] }); },
    onError: () => toast.error('Generation failed'),
  });

  const downloadSheet = async (id: string) => {
    try {
      const blob = await downloadInfoSheet(id);
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `info-sheet-${id.slice(0, 8)}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      toast.error('Download failed');
    }
  };

  const sheets = sheetsData?.sheets ?? [];

  return (
    <DashboardShell title="Info Sheet Tracking" subtitle="RRA prescribed information compliance">
      <div className="page-container section-gap">

        {/* Stats */}
        <div className="stat-grid">
          {statsLoading ? (
            [...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)
          ) : (
            <>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.total ?? 0}</p>
                    <p className="stat-label">Total Sheets</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.compliant ?? 0}</p>
                    <p className="stat-label">Compliant</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.pending ?? 0}</p>
                    <p className="stat-label">Pending</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.nonCompliant ?? 0}</p>
                    <p className="stat-label">Non-Compliant</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* RRA info */}
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl">
          <p className="text-sm font-semibold text-blue-800">RRA Prescribed Information</p>
          <p className="text-xs text-blue-600 mt-0.5">
            Under the Renters Reform Bill, landlords must provide prescribed information to tenants within specified timeframes.
            This module tracks and auto-generates compliant info sheets for each tenancy.
          </p>
        </div>

        <Tabs
          tabs={[
            { key: 'sheets', label: 'Info Sheets', count: sheets.length },
            { key: 'stats', label: 'Compliance Audit' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Sheets tab */}
        {tab === 'sheets' && (
          <div className="section-gap">
            <div className="flex flex-wrap gap-2">
              {['all', 'compliant', 'pending', 'non-compliant'].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${
                    filter === f ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {f}
                </button>
              ))}
            </div>

            {sheetsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : sheets.length === 0 ? (
              <EmptyState icon={<BookOpen className="w-6 h-6" />} title="No info sheets" description="Info sheets are generated automatically for active tenancies" />
            ) : (
              <div className="space-y-3">
                {sheets.map((sheet: any) => (
                  <div key={sheet.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{sheet.tenantName}</p>
                          <Badge color={sheet.status === 'compliant' ? 'green' : sheet.status === 'pending' ? 'amber' : 'red'}>
                            {sheet.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{sheet.propertyAddress}</p>
                        <p className="text-xs text-slate-500 mt-1">Generated: {sheet.generatedAt ? new Date(sheet.generatedAt).toLocaleDateString() : '—'}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button variant="ghost" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}
                          onClick={() => { setViewSheet(sheet); setViewOpen(true); }}>View</Button>
                        <Button variant="ghost" size="sm" leftIcon={<Download className="w-3.5 h-3.5" />}
                          onClick={() => downloadSheet(sheet.id)}>Download</Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Stats tab */}
        {tab === 'stats' && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-4">Compliance Audit</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <p className="text-sm text-slate-500 mb-2">Overall Compliance</p>
                <div className="text-3xl font-bold text-teal-600">
                  {stats?.total ? Math.round((stats.compliant / stats.total) * 100) : 100}%
                </div>
              </div>
              <div>
                <p className="text-sm text-slate-500 mb-2">Action Required</p>
                <div className="text-3xl font-bold text-red-600">{stats?.nonCompliant ?? 0}</div>
              </div>
            </div>
          </div>
        )}

        {/* View modal */}
        <Modal open={viewOpen} onClose={() => setViewOpen(false)} title={viewSheet?.tenantName ?? 'Info Sheet'} size="lg">
          {viewSheet && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-slate-500">Tenant</p>
                  <p className="font-semibold">{viewSheet.tenantName}</p>
                </div>
                <div>
                  <p className="text-slate-500">Property</p>
                  <p className="font-semibold">{viewSheet.propertyAddress}</p>
                </div>
                <div>
                  <p className="text-slate-500">Status</p>
                  <Badge color={viewSheet.status === 'compliant' ? 'green' : viewSheet.status === 'pending' ? 'amber' : 'red'}>{viewSheet.status}</Badge>
                </div>
                <div>
                  <p className="text-slate-500">Generated</p>
                  <p className="font-semibold">{viewSheet.generatedAt ? new Date(viewSheet.generatedAt).toLocaleDateString() : '—'}</p>
                </div>
              </div>
              {viewSheet.notes && (
                <div>
                  <p className="text-sm text-slate-500 mb-1">Notes</p>
                  <p className="text-sm">{viewSheet.notes}</p>
                </div>
              )}
              <div className="flex justify-end">
                <Button variant="primary" size="sm" leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => downloadSheet(viewSheet.id)}>Download</Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </DashboardShell>
  );
}
