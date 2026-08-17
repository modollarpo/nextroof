'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Brain, CheckCircle, Clock, AlertTriangle, RefreshCw,
  FileText, Download, Zap, Eye,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner } from '@/components/ui/index';
import { ProgressBar } from '@/components/ui/atoms';
import { getAutoCertChecks, getAutoCertCertificates, getAutoCertRenewals, getAiComplianceStats, runAutoCertCheck, generateCertificatePdf } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function AiCompliancePage() {
  const [tab, setTab] = useState<'checks' | 'certificates' | 'renewals'>('checks');
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ['ai-compliance-stats'],
    queryFn: getAiComplianceStats,
    staleTime: 60_000,
  });

  const { data: checks, isLoading: checksLoading } = useQuery({
    queryKey: ['auto-cert-checks'],
    queryFn: () => getAutoCertChecks({ limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'checks',
  });

  const { data: certificates, isLoading: certsLoading } = useQuery({
    queryKey: ['auto-cert-certificates'],
    queryFn: () => getAutoCertCertificates({ limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'certificates',
  });

  const { data: renewals, isLoading: renewalsLoading } = useQuery({
    queryKey: ['auto-cert-renewals'],
    queryFn: getAutoCertRenewals,
    staleTime: 30_000,
    enabled: tab === 'renewals',
  });

  const runCheck = useMutation({
    mutationFn: (propertyId: string) => runAutoCertCheck(propertyId),
    onSuccess: () => {
      toast.success('AutoCert check complete');
      qc.invalidateQueries({ queryKey: ['auto-cert-checks'] });
      qc.invalidateQueries({ queryKey: ['auto-cert-certificates'] });
      qc.invalidateQueries({ queryKey: ['auto-cert-renewals'] });
      qc.invalidateQueries({ queryKey: ['ai-compliance-stats'] });
    },
    onError: () => toast.error('Check failed'),
  });

  const generatePdf = useMutation({
    mutationFn: (certificateId: string) => generateCertificatePdf(certificateId),
    onSuccess: (res: any) => {
      window.open(res?.url, '_blank', 'noopener,noreferrer');
      qc.invalidateQueries({ queryKey: ['auto-cert-certificates'] });
    },
    onError: () => toast.error('Could not generate certificate PDF'),
  });

  if (statsError) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(statsError as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  return (
    <DashboardShell title="AI Compliance" subtitle="AutoCert checks, certificates, and renewal scheduling">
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
                    <Brain className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalChecks ?? 0}</p>
                    <p className="stat-label">AutoCert Checks</p>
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
                    <p className="stat-value">{stats?.renewalsDue ?? 0}</p>
                    <p className="stat-label">Renewals Due</p>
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

        {/* Compliance score */}
        {stats && (
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 to-teal-500 flex items-center justify-center">
                  <Brain className="w-4.5 h-4.5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Portfolio Compliance Score</h3>
                  <p className="text-xs text-slate-500">Based on all AutoCert checks across your properties</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-slate-900">{stats.overallScore ?? 0}%</p>
              </div>
            </div>
            <ProgressBar value={stats.overallScore ?? 0} color="teal" />
          </div>
        )}

        <Tabs
          tabs={[
            { key: 'checks', label: 'AutoCert Checks', count: checks?.checks?.length },
            { key: 'certificates', label: 'Certificates', count: certificates?.certificates?.length },
            { key: 'renewals', label: 'Renewals', count: renewals?.renewals?.length },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Checks tab */}
        {tab === 'checks' && (
          <div className="section-gap">
            {checksLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : (checks?.checks ?? []).length === 0 ? (
              <EmptyState icon={<Brain className="w-6 h-6" />} title="No AutoCert checks"
                description="Run AI-powered compliance checks on your properties" />
            ) : (
              <div className="space-y-3">
                {(checks?.checks ?? []).map((check: any) => (
                  <div key={check.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{check.propertyAddress}</p>
                          <Badge color={check.status === 'compliant' ? 'green' : check.status === 'non-compliant' ? 'red' : 'amber'}>
                            {check.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Score: {check.score}/100 · {check.checksPassed}/{check.totalChecks} checks passed
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-slate-400 flex-wrap">
                          <span>Last check: {check.lastCheckDate}</span>
                          {check.nextCheckDate && <span>Next: {check.nextCheckDate}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="w-12 h-12 relative">
                          <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                            <circle cx="24" cy="24" r="20" fill="none" stroke="#e2e8f0" strokeWidth="4" />
                            <circle cx="24" cy="24" r="20" fill="none"
                              stroke={check.score >= 80 ? '#16a34a' : check.score >= 50 ? '#d97706' : '#dc2626'}
                              strokeWidth="4"
                              strokeDasharray={`${check.score * 1.257} 125.7`}
                            />
                          </svg>
                          <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-slate-900">
                            {check.score}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Certificates tab */}
        {tab === 'certificates' && (
          <div className="section-gap">
            {certsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : (certificates?.certificates ?? []).length === 0 ? (
              <EmptyState icon={<FileText className="w-6 h-6" />} title="No certificates" description="Compliance certificates are generated after passing AutoCert checks" />
            ) : (
              <div className="space-y-3">
                {(certificates?.certificates ?? []).map((cert: any) => (
                  <div key={cert.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm capitalize">{cert.certificateType}</p>
                          <Badge color={cert.status === 'active' ? 'green' : 'red'}>{cert.status}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Property <span className="font-mono">{cert.propertyId?.slice(0, 8)}…</span></p>
                        <p className="text-xs text-slate-400 mt-1">
                          {cert.validFrom ? `Issued: ${new Date(cert.validFrom).toLocaleDateString('en-GB')}` : ''}
                          {cert.validUntil ? ` · Expires: ${new Date(cert.validUntil).toLocaleDateString('en-GB')}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {cert.documentUrl ? (
                          <>
                            <a href={cert.documentUrl} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>View</Button>
                            </a>
                            <a href={cert.documentUrl} target="_blank" rel="noopener noreferrer" download>
                              <Button variant="ghost" size="sm" leftIcon={<Download className="w-3.5 h-3.5" />}>Download</Button>
                            </a>
                          </>
                        ) : (
                          <Button variant="ghost" size="sm" leftIcon={generatePdf.isPending ? <Spinner size="sm" /> : <Download className="w-3.5 h-3.5" />}
                            disabled={generatePdf.isPending}
                            onClick={() => generatePdf.mutate(cert.id)}>
                            Generate PDF
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Renewals tab */}
        {tab === 'renewals' && (
          <div className="section-gap">
            {renewalsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : (renewals?.renewals ?? []).length === 0 ? (
              <EmptyState icon={<RefreshCw className="w-6 h-6" />} title="No renewals due" description="Upcoming certificate renewals will appear here" />
            ) : (
              <div className="space-y-3">
                {(renewals?.renewals ?? []).map((r: any, i: number) => (
                  <div key={i} className="card p-4 flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      r.urgent ? 'bg-red-50' : 'bg-amber-50'
                    }`}>
                      <RefreshCw className={`w-5 h-5 ${r.urgent ? 'text-red-600' : 'text-amber-600'}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-900 text-sm">{r.propertyAddress}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{r.certificateType} · Expires: {r.expiryDate}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-sm font-bold ${r.urgent ? 'text-red-600' : 'text-amber-600'}`}>{r.daysLeft} days</p>
                      <Button variant="primary" size="sm" className="mt-1" leftIcon={<Zap className="w-3 h-3" />}
                        onClick={() => runCheck.mutate(r.propertyId)}>
                        Renew
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
