'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Shield, CheckCircle, XCircle, AlertTriangle, Clock,
  Upload, Calculator, ChevronDown, ChevronUp, FileText,
  Info, Globe
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { SectionGuide, FieldHelp, InlineHint, StatusBadgeWithHelp } from '@/components/ui/HelperText';
import { Badge, Tabs, Button, Select, Alert, EmptyState, Spinner, Modal } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

// ── Types ──────────────────────────────────────────────────────
type RegionCode = 'GB' | 'NG' | 'GH' | 'KE' | 'ZA' | 'US';
type ListingType = 'rental' | 'sale';
type DocStatus = 'pending' | 'uploaded' | 'verified' | 'expired' | 'rejected';

const REGION_FLAGS: Record<RegionCode, string> = {
  GB: 'GB', NG: 'NG', GH: 'GH', KE: 'KE', ZA: 'ZA', US: 'US',
};

const REGION_NAMES: Record<RegionCode, string> = {
  GB: 'United Kingdom', NG: 'Nigeria', GH: 'Ghana',
  KE: 'Kenya', ZA: 'South Africa', US: 'United States',
};

const STATUS_CONFIG: Record<DocStatus, { color: string; icon: React.ComponentType<any>; label: string; badge: any }> = {
  verified:  { color: 'text-green-600', icon: CheckCircle,    label: 'Verified',  badge: 'green' },
  uploaded:  { color: 'text-blue-600',  icon: Clock,          label: 'In Review', badge: 'blue'  },
  pending:   { color: 'text-slate-400', icon: AlertTriangle,  label: 'Required',  badge: 'slate' },
  expired:   { color: 'text-red-600',   icon: XCircle,        label: 'Expired',   badge: 'red'   },
  rejected:  { color: 'text-red-600',   icon: XCircle,        label: 'Rejected',  badge: 'red'   },
};

export default function CompliancePage() {
  const [tab, setTab] = useState<'checklist' | 'taxes' | 'regions'>('checklist');
  const [region, setRegion] = useState<RegionCode>('GB');
  const [listingType, setListingType] = useState<ListingType>('rental');
  const [propertyId, setPropertyId] = useState('');
  const [taxValue, setTaxValue] = useState('');
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);
  const [uploadModal, setUploadModal] = useState<{ key: string; label: string } | null>(null);

  const qc = useQueryClient();

  // Requirements for selected region
  const { data: requirements, isLoading: reqLoading, error: reqError } = useQuery({
    queryKey: ['compliance-requirements', region, listingType],
    queryFn: async () => {
      const r = await api.get(`/compliance/regions/${region}?listingType=${listingType}`);
      return r.data;
    },
  });

  // Property compliance status
  const { data: complianceStatus, isLoading: statusLoading } = useQuery({
    queryKey: ['compliance-status', propertyId, listingType],
    queryFn: async () => {
      if (!propertyId) return null;
      const r = await api.get(`/compliance/properties/${propertyId}/status?listingType=${listingType}`);
      return r.data;
    },
    enabled: !!propertyId,
  });

  // Tax calculation
  const { data: taxes, isLoading: taxLoading } = useQuery({
    queryKey: ['taxes', region, taxValue],
    queryFn: async () => {
      if (!taxValue || parseFloat(taxValue) <= 0) return null;
      const currency = { GB:'GBP', NG:'NGN', GH:'GHS', KE:'KES', ZA:'ZAR', US:'USD' }[region];
      const r = await api.get(`/compliance/regions/${region}/taxes?value=${taxValue}&currency=${currency}`);
      return r.data as Array<{
        name: string; code: string; payer: string;
        amountDue: number; currency: string;
        breakdown?: Array<{ band: string; rate: string; amount: number }>;
        notes?: string; authority: string;
      }>;
    },
    enabled: !!taxValue && parseFloat(taxValue) > 0,
  });

  // All region summaries
  const { data: regionSummaries } = useQuery({
    queryKey: ['region-summaries'],
    queryFn: async () => { const r = await api.get('/compliance/regions'); return r.data; },
  });

  // Upload mutation
  const uploadDoc = useMutation({
    mutationFn: async (data: { documentKey: string; fileUrl: string }) => {
      await api.post(`/compliance/properties/${propertyId}/documents`, data);
    },
    onSuccess: () => {
      toast.success('Document uploaded — under review');
      setUploadModal(null);
      qc.invalidateQueries({ queryKey: ['compliance-status'] });
    },
    onError: () => toast.error('Upload failed'),
  });

  if (reqError) return <DashboardShell title="Compliance Centre"><div className="page-container"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(reqError as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  const currency = { GB:'GBP', NG:'NGN', GH:'GHS', KE:'KES', ZA:'ZAR', US:'USD' }[region];
  const totalTax = taxes?.reduce((s, t) => s + (t.payer === 'buyer' ? t.amountDue : 0), 0) ?? 0;

  return (
    <DashboardShell title="Compliance Centre">
      <div className="page-container">

        {/* Header banner */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 p-6 mb-6 text-white">
          <div className="flex items-center gap-3 mb-2">
            <Shield className="w-6 h-6" />
            <h1 className="text-xl font-bold">NextRoof Compliance Engine</h1>
          </div>
          <p className="text-blue-100 text-sm max-w-2xl">
            Country-specific legal requirements for listing properties. Every jurisdiction has mandatory
            documents and taxes. Listings are automatically blocked until all required documents are verified.
          </p>
          <div className="flex gap-4 mt-4 text-sm text-blue-200">
            {(['GB','NG','GH','KE','ZA','US'] as RegionCode[]).map(r => (
              <span key={r} className="flex items-center gap-1">
                {REGION_FLAGS[r]} {r}
              </span>
            ))}
          </div>
        </div>

        {/* Region + listing type selector */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="flex gap-2 bg-slate-100 rounded-xl p-1">
            {(['GB','NG','GH','KE','ZA','US'] as RegionCode[]).map(r => (
              <button
                key={r}
                onClick={() => setRegion(r)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  region === r ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {REGION_FLAGS[r]} {r}
              </button>
            ))}
          </div>
          <div className="flex gap-2 bg-slate-100 rounded-xl p-1">
            {(['rental','sale'] as ListingType[]).map(lt => (
              <button
                key={lt}
                onClick={() => setListingType(lt)}
                className={`px-4 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${
                  listingType === lt ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {lt}
              </button>
            ))}
          </div>
        </div>

        <Tabs
          tabs={[
            { key: 'checklist', label: 'Document Checklist' },
            { key: 'taxes',     label: 'Tax Calculator' },
            { key: 'regions',   label: 'All Regions' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* ── CHECKLIST TAB ─────────────────────────────── */}
        {tab === 'checklist' && (
          <div className="space-y-5">

            {/* Region info bar */}
            <div className="card p-4 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900">
                  {REGION_FLAGS[region]} {REGION_NAMES[region]} — {listingType === 'rental' ? 'To Let' : 'For Sale'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {requirements?.documents?.length ?? 0} required documents ·{' '}
                  {requirements?.listingGates?.length ?? 0} listing gates ·{' '}
                  {requirements?.taxRules?.length ?? 0} applicable taxes
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  className="input text-sm w-64"
                  placeholder="Enter property ID to check status…"
                  value={propertyId}
                  onChange={e => setPropertyId(e.target.value)}
                />
              </div>
            </div>

            {/* Compliance status for a specific property */}
            {propertyId && complianceStatus && (
              <div className={`card p-5 border-2 ${complianceStatus.canList ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    {complianceStatus.canList
                      ? <CheckCircle className="w-6 h-6 text-green-600" />
                      : <XCircle className="w-6 h-6 text-red-600" />}
                    <div>
                      <p className={`font-bold text-base ${complianceStatus.canList ? 'text-green-900' : 'text-red-900'}`}>
                        {complianceStatus.canList ? '✓ Property can be listed' : '✗ Listing blocked — action required'}
                      </p>
                      <p className="text-xs text-slate-500">Compliance score: {complianceStatus.overallScore}%</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="w-16 h-16 relative">
                      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                        <circle cx="32" cy="32" r="28" fill="none" stroke="#e2e8f0" strokeWidth="6" />
                        <circle cx="32" cy="32" r="28" fill="none"
                          stroke={complianceStatus.overallScore >= 80 ? '#16a34a' : complianceStatus.overallScore >= 50 ? '#d97706' : '#dc2626'}
                          strokeWidth="6"
                          strokeDasharray={`${complianceStatus.overallScore * 1.759} 175.9`}
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-900">
                        {complianceStatus.overallScore}%
                      </span>
                    </div>
                  </div>
                </div>

                {complianceStatus.blockers?.length > 0 && (
                  <div className="space-y-2 mb-4">
                    <p className="text-sm font-semibold text-red-800">Blockers ({complianceStatus.blockers.length})</p>
                    {complianceStatus.blockers.map((b: any) => (
                      <div key={b.key} className="flex items-start gap-2 text-sm text-red-800 bg-red-100 rounded-lg px-3 py-2">
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div><span className="font-medium">{b.label}:</span> {b.reason}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Document list */}
            {reqLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : requirements?.documents?.length ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-slate-700 mb-3">
                  Required Documents — {REGION_NAMES[region]} ({listingType})
                </p>
                {requirements.documents.map((doc: any) => {
                  const propDoc = complianceStatus?.documents?.find((d: any) => d.key === doc.key);
                  const status: DocStatus = propDoc?.status ?? 'pending';
                  const cfg = STATUS_CONFIG[status];
                  const IconComp = cfg.icon;
                  const isExpanded = expandedDoc === doc.key;

                  return (
                    <div key={doc.key} className={`card border ${status === 'rejected' || status === 'expired' ? 'border-red-200' : status === 'verified' ? 'border-green-200' : 'border-slate-200'}`}>
                      <button
                        className="w-full flex items-center gap-3 p-4 text-left"
                        onClick={() => setExpandedDoc(isExpanded ? null : doc.key)}
                      >
                        <IconComp className={`w-5 h-5 shrink-0 ${cfg.color}`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-slate-900 text-sm">{doc.label}</p>
                            {doc.mandatory && (
                              <span className="text-xs bg-red-50 text-red-700 px-1.5 py-0.5 rounded font-medium">Required</span>
                            )}
                            {doc.expiryMonths && (
                              <span className="text-xs text-slate-400">Expires every {doc.expiryMonths >= 12 ? `${doc.expiryMonths/12}yr` : `${doc.expiryMonths}mo`}</span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">{doc.authority}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <Badge color={cfg.badge as any}>{cfg.label}</Badge>
                          {propDoc?.daysUntilExpiry !== undefined && propDoc.daysUntilExpiry < 60 && (
                            <Badge color="amber">{propDoc.daysUntilExpiry}d left</Badge>
                          )}
                          {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="px-4 pb-4 pt-0 border-t border-slate-100">
                          <p className="text-sm text-slate-600 mt-3 mb-3 leading-relaxed">{doc.description}</p>
                          {doc.applicableIf && (
                            <p className="text-xs text-amber-700 bg-amber-50 rounded px-2 py-1 mb-3">
                              ⚠️ Only required if: <code className="font-mono">{doc.applicableIf}</code>
                            </p>
                          )}
                          <div className="flex items-center gap-3">
                            <p className="text-xs text-slate-500">Issued by: <strong>{doc.authority}</strong></p>
                            {propertyId && ['pending','rejected','expired'].includes(status) && (
                              <Button
                                variant="primary"
                                size="sm"
                                leftIcon={<Upload className="w-3.5 h-3.5" />}
                                onClick={() => setUploadModal({ key: doc.key, label: doc.label })}
                              >
                                Upload Document
                              </Button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState title="Select a region and listing type" description="Document requirements will appear here" icon={<FileText className="w-6 h-6" />} />
            )}

            {/* Listing gates */}
            {requirements?.listingGates?.length > 0 && (
              <div className="card p-5">
                <p className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-red-600" /> Listing Gates (Auto-Enforced)
                </p>
                <div className="space-y-2">
                  {requirements.listingGates.map((gate: any) => (
                    <div key={gate.code} className="flex items-start gap-2 text-sm">
                      <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-slate-800">{gate.description}</span>
                        {gate.penalty && <span className="ml-2 text-xs text-red-600 font-medium">— {gate.penalty}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Warnings */}
            {requirements?.warnings?.length > 0 && (
              <div className="card p-5">
                <p className="text-sm font-semibold text-amber-700 mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Advisory Notices
                </p>
                <div className="space-y-2">
                  {requirements.warnings.map((w: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
                      <Info className="w-4 h-4 shrink-0 mt-0.5" />
                      {w}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── TAX CALCULATOR TAB ────────────────────────── */}
        {tab === 'taxes' && (
          <div className="space-y-5">
            <div className="card p-6">
              <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Calculator className="w-5 h-5 text-blue-600" />
                Property Tax Calculator — {REGION_FLAGS[region]} {REGION_NAMES[region]}
              </h3>
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <label className="label">Property Value ({currency})</label>
                  <input
                    className="input text-lg font-semibold"
                    type="number"
                    placeholder="e.g. 500000"
                    value={taxValue}
                    onChange={e => setTaxValue(e.target.value)}
                  />
                </div>
                <div className="text-sm text-slate-500 pb-3">
                  {taxLoading && <Spinner size="sm" />}
                </div>
              </div>
            </div>

            {taxes && taxes.length > 0 && (
              <>
                {/* Summary strip */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="stat-card border-2 border-blue-100">
                    <p className="stat-label">Total Buyer Taxes</p>
                    <p className="stat-value text-blue-600">
                      {currency} {taxes.filter(t => t.payer === 'buyer').reduce((s, t) => s + t.amountDue, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">on top of purchase price</p>
                  </div>
                  <div className="stat-card border-2 border-amber-100">
                    <p className="stat-label">Total Seller Taxes</p>
                    <p className="stat-value text-amber-600">
                      {currency} {taxes.filter(t => t.payer === 'seller').reduce((s, t) => s + t.amountDue, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">deducted from proceeds</p>
                  </div>
                </div>

                {/* Tax breakdown cards */}
                <div className="space-y-4">
                  {taxes.map(tax => (
                    <div key={tax.code} className="card p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="font-semibold text-slate-900">{tax.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Payer: <span className="font-medium capitalize">{tax.payer}</span> · Authority: {tax.authority}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className={`text-xl font-bold ${tax.payer === 'buyer' ? 'text-blue-600' : 'text-amber-600'}`}>
                            {tax.currency} {tax.amountDue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </p>
                          <Badge color={tax.payer === 'buyer' ? 'blue' : 'amber'} className="mt-1">{tax.payer}</Badge>
                        </div>
                      </div>

                      {tax.breakdown && tax.breakdown.length > 0 && (
                        <div className="rounded-lg overflow-hidden border border-slate-100 mb-3">
                          <table className="w-full text-xs">
                            <thead className="bg-slate-50">
                              <tr>
                                <th className="text-left px-3 py-2 text-slate-500 font-medium">Band</th>
                                <th className="text-right px-3 py-2 text-slate-500 font-medium">Rate</th>
                                <th className="text-right px-3 py-2 text-slate-500 font-medium">Amount</th>
                              </tr>
                            </thead>
                            <tbody>
                              {tax.breakdown.map((b, i) => (
                                <tr key={i} className="border-t border-slate-50">
                                  <td className="px-3 py-2 text-slate-600">{b.band}</td>
                                  <td className="px-3 py-2 text-right text-slate-600">{b.rate}</td>
                                  <td className="px-3 py-2 text-right font-medium text-slate-900">
                                    {tax.currency} {b.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {tax.notes && (
                        <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2 flex items-start gap-2">
                          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />{tax.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <Alert variant="warning" title="Disclaimer">
                  Tax calculations are indicative only. Always verify with a qualified tax professional in {REGION_NAMES[region]}.
                  Rates are based on published figures and may change. NextRoof is not a tax advisor.
                </Alert>
              </>
            )}

            {taxValue && !taxLoading && (!taxes || taxes.length === 0) && (
              <EmptyState title="No tax data" description="Enter a property value above to calculate applicable taxes" />
            )}
          </div>
        )}

        {/* ── REGIONS TAB ───────────────────────────────── */}
        {tab === 'regions' && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(regionSummaries ?? []).map((r: any) => (
              <div
                key={r.region}
                className="card p-5 cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
                onClick={() => { setRegion(r.region); setTab('checklist'); }}
              >
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-3xl">{REGION_FLAGS[r.region as RegionCode]}</span>
                  <div>
                    <p className="font-bold text-slate-900">{REGION_NAMES[r.region as RegionCode]}</p>
                    <p className="text-xs text-slate-500">{r.region}</p>
                  </div>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Rental documents</span>
                    <span className="font-semibold text-slate-900">{r.rentalDocCount}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Sale documents</span>
                    <span className="font-semibold text-slate-900">{r.saleDocCount}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Tax rules</span>
                    <span className="font-semibold text-slate-900">{r.taxRuleCount}</span>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <p className="text-xs text-blue-600 font-medium">View requirements →</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upload Modal */}
      <Modal
        open={!!uploadModal}
        onClose={() => setUploadModal(null)}
        title={`Upload: ${uploadModal?.label}`}
        description="Provide the document URL (after uploading to your document store)"
        size="md"
      >
        <UploadDocumentForm
          documentKey={uploadModal?.key ?? ''}
          onSubmit={(fileUrl) => uploadDoc.mutate({ documentKey: uploadModal!.key, fileUrl })}
          loading={uploadDoc.isPending}
        />
      </Modal>
    </DashboardShell>
  );
}

function UploadDocumentForm({ documentKey, onSubmit, loading }: {
  documentKey: string;
  onSubmit: (fileUrl: string) => void;
  loading: boolean;
}) {
  const [url, setUrl] = useState('');
  const [issued, setIssued] = useState('');
  const [expiry, setExpiry] = useState('');

  return (
    <div className="space-y-4">
      <div>
        <label className="label">Document URL</label>
        <input className="input" placeholder="https://storage.nextroof.co.uk/docs/..." value={url} onChange={e => setUrl(e.target.value)} />
        <p className="text-xs text-slate-400 mt-1">Upload the file via the media uploader first, then paste the URL here.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Date Issued</label>
          <input type="date" className="input" value={issued} onChange={e => setIssued(e.target.value)} />
        </div>
        <div>
          <label className="label">Expiry Date (if applicable)</label>
          <input type="date" className="input" value={expiry} onChange={e => setExpiry(e.target.value)} />
        </div>
      </div>
      <Button
        variant="primary"
        className="w-full"
        disabled={!url}
        loading={loading}
        onClick={() => onSubmit(url)}
      >
        Submit for Review
      </Button>
    </div>
  );
}
