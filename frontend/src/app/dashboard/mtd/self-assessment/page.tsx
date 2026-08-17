'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  User, Briefcase, Building2, Globe, FileText, Calculator,
  PoundSterling, ChevronDown, ChevronRight, CheckCircle, AlertTriangle,
  Link, Unlink, Eye, RefreshCw, TrendingUp, ArrowUpRight, ArrowDownRight,
  Landmark, Wallet, Clock,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal } from '@/components/ui/index';
import { FieldHelp, InlineHint } from '@/components/ui/HelperText';
import {
  getHmrcBusinesses, getHmrcBusinessDetails, getHmrcSelfEmploymentPeriods,
  getHmrcSelfEmploymentAnnual, getHmrcCalculations, getHmrcCalculation,
  triggerHmrcCalculation, getHmrcEmploymentIncome, getHmrcSelfEmploymentIncome,
  getHmrcPropertyIncome, getHmrcConnectionStatus, getHmrcAuthUrl, disconnectHmrc,
} from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const fmtDate = (v: any) => (v ? String(v).slice(0, 10) : '—');
const fmtMoney = (v: any) => (v == null ? '—' : `£${Number(v).toLocaleString()}`);

function DetailRow({ label, value, mono = false }: { label: string; value: any; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-50 last:border-0">
      <span className="text-xs text-slate-500">{label}</span>
      <span className={`text-sm font-medium text-slate-900 text-right ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  );
}

function HmrcStatusBanner({ status, onConnect, onDisconnect }: {
  status: any;
  onConnect: () => void;
  onDisconnect: () => void;
}) {
  if (status?.connected) {
    return (
      <div className="p-4 bg-green-50 border border-green-200 rounded-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-green-800">HMRC Connected</p>
              <p className="text-xs text-green-600">
                Environment: {status.environment} · Token expires: {fmtDate(status.expiresAt)}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" leftIcon={<Unlink className="w-3.5 h-3.5" />} onClick={onDisconnect}>
            Disconnect
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-800">HMRC Not Connected</p>
              <p className="text-xs text-amber-600">
                Connect to HMRC to access Self-Assessment data and submit tax returns.
              </p>
            </div>
          </div>
          <Button variant="primary" size="sm" leftIcon={<Link className="w-3.5 h-3.5" />} onClick={onConnect}>
            Connect to HMRC
          </Button>
        </div>
      </div>
    );
  }

function NinoInput({ nino, onNinoChange }: { nino: string; onNinoChange: (v: string) => void }) {
  return (
    <div className="card p-6">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
          <User className="w-5 h-5 text-blue-600" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-slate-900">National Insurance Number</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-3">
            Enter your NINO to fetch Self-Assessment data from HMRC. This must be the NINO registered for Self-Assessment.
          </p>
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={nino}
              onChange={(e) => onNinoChange(e.target.value.toUpperCase())}
              placeholder="QQ 12 34 56 C"
              className="w-56 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono
                placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500
                transition-colors"
              maxLength={14}
            />
            {nino && (
              <Button variant="secondary" size="sm" onClick={() => onNinoChange('')}>
                Clear
              </Button>
            )}
          </div>
          <InlineHint text="Format: 2 letters, 6 digits, 1 letter (e.g. AB 12 34 56 C). Spaces are optional." />
        </div>
      </div>
    </div>
  );
}

function BusinessCard({ business, isSelected, onToggle, details, detailsLoading }: {
  business: any;
  isSelected: boolean;
  onToggle: () => void;
  details: any;
  detailsLoading: boolean;
}) {
  const typeColors: Record<string, string> = {
    'self-employment': 'bg-blue-50 text-blue-600',
    'uk-property': 'bg-purple-50 text-purple-600',
    'foreign-property': 'bg-orange-50 text-orange-600',
  };

  return (
    <div className="card p-4 hover:shadow-md transition-all">
      <button className="w-full text-left" onClick={onToggle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              typeColors[business.type] || 'bg-slate-50 text-slate-600'
            }`}>
              {business.type === 'self-employment' ? (
                <Briefcase className="w-5 h-5" />
              ) : business.type === 'uk-property' ? (
                <Building2 className="w-5 h-5" />
              ) : (
                <Globe className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-semibold text-slate-900 text-sm">{business.name}</p>
                <Badge color={business.type === 'self-employment' ? 'blue' : business.type === 'uk-property' ? 'slate' : 'amber'}>
                  {business.type}
                </Badge>
                {business.tradingName && (
                  <span className="text-xs text-slate-400">({business.tradingName})</span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {business.address || 'No address on file'} · Status: {business.status || 'active'}
              </p>
            </div>
          </div>
          {isSelected ? (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </button>
      {isSelected && (
        <div className="mt-4 pt-4 border-t border-slate-100">
          {detailsLoading ? (
            <div className="flex justify-center py-4"><Spinner size="sm" /></div>
          ) : details ? (
            <div>
              <DetailRow label="Business ID" value={details.businessId ?? business.id} mono />
              <DetailRow label="Type" value={business.type} />
              {details.cessationDate && <DetailRow label="Cessation Date" value={fmtDate(details.cessationDate)} />}
              {details.accountingPeriod && (
                <DetailRow
                  label="Accounting Period"
                  value={
                    `${fmtDate(details.accountingPeriod.startDate)} → ${fmtDate(details.accountingPeriod.endDate)}`
                  }
                />
              )}
              {details.sicCode && <DetailRow label="SIC Code" value={details.sicCode} mono />}
              {details.tradingStartDate && <DetailRow label="Trading Start" value={fmtDate(details.tradingStartDate)} />}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No additional details available</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function SelfAssessmentPage() {
  const [nino, setNino] = useState('');
  const [tab, setTab] = useState<'businesses' | 'self-employment' | 'calculations' | 'income'>('businesses');
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null);
  const [expandedBusinessId, setExpandedBusinessId] = useState<string | null>(null);
  const [calcDetailId, setCalcDetailId] = useState<string | null>(null);
  const [incomeTab, setIncomeTab] = useState<'employment' | 'self-employment' | 'property'>('employment');
  const [selectedTaxYear, setSelectedTaxYear] = useState('2025-26');
  const qc = useQueryClient();

  const isValidNino = nino.replace(/\s/g, '').length >= 8;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('hmrcConnected') === 'true') {
      toast.success('Successfully connected to HMRC');
      qc.invalidateQueries({ queryKey: ['hmrc-status'] });
      window.history.replaceState({}, '', '/dashboard/mtd/self-assessment');
    }
    if (params.get('hmrc_error')) {
      toast.error(`HMRC connection failed: ${params.get('hmrc_error')}`);
      window.history.replaceState({}, '', '/dashboard/mtd/self-assessment');
    }
  }, [qc]);

  const { data: hmrcStatus, isLoading: hmrcLoading } = useQuery({
    queryKey: ['hmrc-status'],
    queryFn: getHmrcConnectionStatus,
    staleTime: 60_000,
  });

  const connectHmrc = useMutation({
    mutationFn: getHmrcAuthUrl,
    onSuccess: (data) => {
      if (data?.url) window.location.href = data.url;
    },
    onError: () => toast.error('Failed to generate HMRC authorisation URL'),
  });

  const disconnectMutation = useMutation({
    mutationFn: disconnectHmrc,
    onSuccess: () => {
      toast.success('Disconnected from HMRC');
      qc.invalidateQueries({ queryKey: ['hmrc-status'] });
    },
    onError: () => toast.error('Failed to disconnect from HMRC'),
  });

  // Businesses
  const { data: businesses, isLoading: businessesLoading } = useQuery({
    queryKey: ['hmrc-businesses', nino],
    queryFn: () => getHmrcBusinesses(nino),
    enabled: isValidNino && tab === 'businesses',
    staleTime: 60_000,
  });

  const { data: businessDetails, isLoading: businessDetailsLoading } = useQuery({
    queryKey: ['hmrc-business-details', nino, expandedBusinessId],
    queryFn: () => getHmrcBusinessDetails(nino, expandedBusinessId!),
    enabled: isValidNino && !!expandedBusinessId,
    staleTime: 60_000,
  });

  // Self-Employment periods
  const { data: periods, isLoading: periodsLoading } = useQuery({
    queryKey: ['hmrc-self-employment-periods', nino, selectedBusinessId],
    queryFn: () => getHmrcSelfEmploymentPeriods(nino, selectedBusinessId!),
    enabled: isValidNino && tab === 'self-employment' && !!selectedBusinessId,
    staleTime: 60_000,
  });

  const { data: annual, isLoading: annualLoading } = useQuery({
    queryKey: ['hmrc-self-employment-annual', nino, selectedBusinessId, selectedTaxYear],
    queryFn: () => getHmrcSelfEmploymentAnnual(nino, selectedBusinessId!, selectedTaxYear),
    enabled: isValidNino && tab === 'self-employment' && !!selectedBusinessId,
    staleTime: 60_000,
  });

  // Calculations
  const { data: calculations, isLoading: calculationsLoading } = useQuery({
    queryKey: ['hmrc-calculations', nino, selectedTaxYear],
    queryFn: () => getHmrcCalculations(nino, selectedTaxYear),
    enabled: isValidNino && tab === 'calculations',
    staleTime: 60_000,
  });

  const { data: calcDetail, isLoading: calcDetailLoading } = useQuery({
    queryKey: ['hmrc-calculation-detail', nino, selectedTaxYear, calcDetailId],
    queryFn: () => getHmrcCalculation(nino, selectedTaxYear, calcDetailId!),
    enabled: isValidNino && !!calcDetailId,
    staleTime: 60_000,
  });

  const triggerCalculation = useMutation({
    mutationFn: () => triggerHmrcCalculation(nino, selectedTaxYear),
    onSuccess: () => {
      toast.success(`Calculation triggered — this may take a few moments`);
      qc.invalidateQueries({ queryKey: ['hmrc-calculations', nino, selectedTaxYear] });
    },
    onError: () => toast.error('Failed to trigger calculation'),
  });

  // Income sources
  const { data: employmentIncome, isLoading: employmentIncomeLoading } = useQuery({
    queryKey: ['hmrc-employment-income', nino],
    queryFn: () => getHmrcEmploymentIncome(nino),
    enabled: isValidNino && tab === 'income' && incomeTab === 'employment',
    staleTime: 60_000,
  });

  const { data: selfEmploymentIncome, isLoading: selfEmploymentIncomeLoading } = useQuery({
    queryKey: ['hmrc-self-employment-income', nino],
    queryFn: () => getHmrcSelfEmploymentIncome(nino),
    enabled: isValidNino && tab === 'income' && incomeTab === 'self-employment',
    staleTime: 60_000,
  });

  const { data: propertyIncome, isLoading: propertyIncomeLoading } = useQuery({
    queryKey: ['hmrc-property-income', nino],
    queryFn: () => getHmrcPropertyIncome(nino),
    enabled: isValidNino && tab === 'income' && incomeTab === 'property',
    staleTime: 60_000,
  });

  const taxYears = ['2025-26', '2024-25', '2023-24', '2022-23'];

  return (
    <DashboardShell title="Self-Assessment" subtitle={`HMRC Self-Assessment — businesses, calculations, and income sources`}>
      <div className="page-container section-gap">

        {/* HMRC Connection Status */}
        {hmrcLoading ? (
          <div className="card p-4"><div className="skeleton h-16 rounded-xl" /></div>
        ) : (
          <HmrcStatusBanner
            status={hmrcStatus}
            onConnect={() => connectHmrc.mutate()}
            onDisconnect={() => disconnectMutation.mutate()}
          />
        )}

        {/* NINO Input */}
        <NinoInput nino={nino} onNinoChange={setNino} />

        {!isValidNino && (
          <div className="p-6 bg-blue-50 border border-blue-200 rounded-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-blue-800">NINO Required</p>
                <p className="text-xs text-blue-600 mt-0.5">
                  Enter your National Insurance Number above to load your Self-Assessment data from HMRC.
                  All queries depend on a valid NINO.
                </p>
              </div>
            </div>
          </div>
        )}

        {isValidNino && (
          <>
            {/* Tax year selector */}
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 font-medium">Tax Year:</span>
              <div className="flex gap-1">
                {taxYears.map((ty) => (
                  <button key={ty} onClick={() => setSelectedTaxYear(ty)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                      selectedTaxYear === ty
                        ? 'bg-teal-50 text-teal-700 border border-teal-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}>
                    {ty}
                  </button>
                ))}
              </div>
            </div>

            <Tabs
              tabs={[
                { key: 'businesses', label: 'Businesses', count: businesses?.businesses?.length },
                { key: 'self-employment', label: 'Self-Employment' },
                { key: 'calculations', label: 'Calculations', count: calculations?.calculations?.length },
                { key: 'income', label: 'Income Sources' },
              ]}
              active={tab}
              onChange={(k) => setTab(k as any)}
            />

            {/* Businesses tab */}
            {tab === 'businesses' && (
              <div className="section-gap">
                <p className="text-sm text-slate-600">
                  View all businesses registered for Self-Assessment. Click a business to expand and see detailed information including accounting periods, SIC codes, and cessation dates.
                </p>
                {businessesLoading ? (
                  <div className="space-y-3">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="card p-4"><div className="skeleton h-16 rounded-xl" /></div>
                    ))}
                  </div>
                ) : (businesses?.businesses ?? []).length === 0 ? (
                  <EmptyState
                    icon={<Briefcase className="w-6 h-6" />}
                    title="No businesses found"
                    description="No Self-Assessment businesses are registered for this NINO."
                  />
                ) : (
                  <div className="space-y-3">
                    {(businesses?.businesses ?? []).map((b: any) => (
                      <BusinessCard
                        key={b.id}
                        business={b}
                        isSelected={expandedBusinessId === b.id}
                        onToggle={() => {
                          setExpandedBusinessId(expandedBusinessId === b.id ? null : b.id);
                          setSelectedBusinessId(b.id);
                        }}
                        details={expandedBusinessId === b.id ? businessDetails : null}
                        detailsLoading={expandedBusinessId === b.id && businessDetailsLoading}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Self-Employment tab */}
            {tab === 'self-employment' && (
              <div className="section-gap">
                <p className="text-sm text-slate-600">
                  View self-employment periods and annual summaries. Select a business above (from the Businesses tab) or below, then review period-by-period financials.
                </p>

                {/* Business selector for self-employment */}
                {(businesses?.businesses ?? []).filter((b: any) => b.type === 'self-employment').length > 0 && !selectedBusinessId && (
                  <div className="card p-4">
                    <p className="text-xs text-slate-500 mb-3">Select a self-employment business:</p>
                    <div className="space-y-2">
                      {(businesses?.businesses ?? []).filter((b: any) => b.type === 'self-employment').map((b: any) => (
                        <button key={b.id}
                          className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50 transition-colors"
                          onClick={() => setSelectedBusinessId(b.id)}>
                          <p className="text-sm font-semibold text-slate-900">{b.name}</p>
                          <p className="text-xs text-slate-500">{b.tradingName || 'No trading name'}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Periods */}
                {selectedBusinessId && (
                  <>
                    {/* Annual summary */}
                    {annualLoading ? (
                      <div className="card p-4"><div className="skeleton h-32 rounded-xl" /></div>
                    ) : annual ? (
                      <div className="card p-6">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="font-bold text-slate-900">{`Annual Summary — ${selectedTaxYear}`}</h3>
                          <Badge color="green">{annual.status || 'Complete'}</Badge>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-4">
                          <div>
                            <p className="text-xs text-slate-500 mb-1">Turnover</p>
                            <p className="text-xl font-bold text-slate-900">{fmtMoney(annual.turnover)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 mb-1">Total Expenses</p>
                            <p className="text-xl font-bold text-red-600">{fmtMoney(annual.expenses)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 mb-1">Net Profit</p>
                            <p className={`text-xl font-bold ${Number(annual.netProfit) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {fmtMoney(annual.netProfit)}
                            </p>
                          </div>
                        </div>
                        {annual.incomeTaxPaid && (
                          <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                            <PoundSterling className="w-4 h-4 text-slate-400" />
                            <span className="text-xs text-slate-500">Income Tax Paid:</span>
                            <span className="text-sm font-medium text-slate-900">{fmtMoney(annual.incomeTaxPaid)}</span>
                          </div>
                        )}
                      </div>
                    ) : null}

                    {/* Periods list */}
                    {periodsLoading ? (
                      <div className="space-y-3">
                        {[...Array(3)].map((_, i) => (
                          <div key={i} className="card p-4"><div className="skeleton h-20 rounded-xl" /></div>
                        ))}
                      </div>
                    ) : (periods?.periods ?? []).length === 0 ? (
                      <EmptyState
                        icon={<Clock className="w-6 h-6" />}
                        title="No periods found"
                        description="Self-assessment periods for this business will appear here."
                      />
                    ) : (
                      <div className="space-y-3">
                        <p className="text-xs text-slate-500 font-medium">Periods</p>
                        {(periods?.periods ?? []).map((p: any, i: number) => (
                          <div key={i} className="card p-4">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-semibold text-slate-900 text-sm">
                                    {fmtDate(p.startDate)} → {fmtDate(p.endDate)}
                                  </p>
                                  <Badge color={p.submitted ? 'green' : 'amber'}>{p.submitted ? 'Submitted' : 'In Progress'}</Badge>
                                </div>
                                <div className="flex items-center gap-4 mt-1">
                                  <span className="text-xs text-slate-500">
                                    Turnover: <span className="font-medium text-slate-700">{fmtMoney(p.turnover)}</span>
                                  </span>
                                  <span className="text-xs text-slate-500">
                                    Expenses: <span className="font-medium text-red-600">{fmtMoney(p.expenses)}</span>
                                  </span>
                                  <span className="text-xs text-slate-500">
                                    Net Profit: <span className={`font-medium ${Number(p.netProfit) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                      {fmtMoney(p.netProfit)}
                                    </span>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Calculations tab */}
            {tab === 'calculations' && (
              <div className="section-gap">
                <p className="text-sm text-slate-600">
                  View SA calculations for the selected tax year. You can trigger a new calculation if HMRC has the necessary data, and view the breakdown of income, allowances, and tax due.
                </p>

                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">
                    Calculations for tax year {selectedTaxYear}
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Calculator className="w-3.5 h-3.5" />}
                    onClick={() => triggerCalculation.mutate()}
                    loading={triggerCalculation.isPending}
                    disabled={!hmrcStatus?.connected}
                  >
                    Trigger Calculation
                  </Button>
                </div>

                {calculationsLoading ? (
                  <div className="space-y-3">
                    {[...Array(2)].map((_, i) => (
                      <div key={i} className="card p-4"><div className="skeleton h-20 rounded-xl" /></div>
                    ))}
                  </div>
                ) : (calculations?.calculations ?? []).length === 0 ? (
                  <EmptyState
                    icon={<Calculator className="w-6 h-6" />}
                    title="No calculations"
                    description="No SA calculations have been run for this tax year. Trigger a calculation above."
                  />
                ) : (
                  <div className="space-y-3">
                    {(calculations?.calculations ?? []).map((c: any) => (
                      <div key={c.id} className="card p-4 hover:shadow-md transition-all">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-slate-900 text-sm">Calculation {c.id}</p>
                              <Badge color={c.status === 'complete' ? 'green' : c.status === 'error' ? 'red' : 'amber'}>
                                {c.status}
                              </Badge>
                              {c.type && <Badge color="slate">{c.type}</Badge>}
                            </div>
                            <div className="flex items-center gap-4 mt-1">
                              <span className="text-xs text-slate-500">
                                Total Income: <span className="font-medium text-slate-700">{fmtMoney(c.totalIncome)}</span>
                              </span>
                              <span className="text-xs text-slate-500">
                                Tax Due: <span className="font-medium text-red-600">{fmtMoney(c.taxDue)}</span>
                              </span>
                              {c.totalReliefClaimed != null && (
                                <span className="text-xs text-slate-500">
                                  Relief: <span className="font-medium text-green-600">{fmtMoney(c.totalReliefClaimed)}</span>
                                </span>
                              )}
                            </div>
                          </div>
                          <Button variant="secondary" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}
                            onClick={() => setCalcDetailId(c.id)}>
                            View Details
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Income Sources tab */}
            {tab === 'income' && (
              <div className="section-gap">
                <p className="text-sm text-slate-600">
                  View all income sources reported to HMRC: employment income, self-employment income, and property income.
                </p>

                <div className="flex gap-1">
                  {[
                    { key: 'employment', label: 'Employment' },
                    { key: 'self-employment', label: 'Self-Employment' },
                    { key: 'property', label: 'Property' },
                  ].map((t) => (
                    <button key={t.key} onClick={() => setIncomeTab(t.key as any)}
                      className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                        incomeTab === t.key
                          ? 'bg-teal-50 text-teal-700 border border-teal-200'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}>
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Employment income */}
                {incomeTab === 'employment' && (
                  employmentIncomeLoading ? (
                    <div className="space-y-3">
                      {[...Array(2)].map((_, i) => (
                        <div key={i} className="card p-4"><div className="skeleton h-24 rounded-xl" /></div>
                      ))}
                    </div>
                  ) : (employmentIncome?.employments ?? []).length === 0 ? (
                    <EmptyState
                      icon={<Briefcase className="w-6 h-6" />}
                      title="No employment income"
                      description="No employment income sources are reported for this NINO."
                    />
                  ) : (
                    <div className="space-y-3">
                      {(employmentIncome?.employments ?? []).map((e: any, i: number) => (
                        <div key={i} className="card p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold text-slate-900 text-sm">{e.employerName || e.name || 'Employment'}</p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {e.employerRef && <span className="font-mono">Ref: {e.employerRef}</span>}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-slate-900">{fmtMoney(e.grossPay)}</p>
                              <p className="text-xs text-slate-400">Gross Pay</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-3 pt-3 border-t border-slate-50">
                            {e.taxPaid != null && (
                              <div>
                                <p className="text-xs text-slate-500">Tax Paid</p>
                                <p className="text-sm font-medium text-red-600">{fmtMoney(e.taxPaid)}</p>
                              </div>
                            )}
                            {e.nicPaid != null && (
                              <div>
                                <p className="text-xs text-slate-500">NIC Paid</p>
                                <p className="text-sm font-medium text-red-600">{fmtMoney(e.nicPaid)}</p>
                              </div>
                            )}
                            {e.taxablePay != null && (
                              <div>
                                <p className="text-xs text-slate-500">Taxable Pay</p>
                                <p className="text-sm font-medium text-slate-900">{fmtMoney(e.taxablePay)}</p>
                              </div>
                            )}
                            {e.startDate && (
                              <div>
                                <p className="text-xs text-slate-500">Started</p>
                                <p className="text-sm font-medium text-slate-900">{fmtDate(e.startDate)}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                )}

                {/* Self-Employment income */}
                {incomeTab === 'self-employment' && (
                  selfEmploymentIncomeLoading ? (
                    <div className="space-y-3">
                      {[...Array(2)].map((_, i) => (
                        <div key={i} className="card p-4"><div className="skeleton h-24 rounded-xl" /></div>
                      ))}
                    </div>
                  ) : (selfEmploymentIncome?.selfEmployments ?? []).length === 0 ? (
                    <EmptyState
                      icon={<Briefcase className="w-6 h-6" />}
                      title="No self-employment income"
                      description="No self-employment income sources are reported for this NINO."
                    />
                  ) : (
                    <div className="space-y-3">
                      {(selfEmploymentIncome?.selfEmployments ?? []).map((se: any, i: number) => (
                        <div key={i} className="card p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold text-slate-900 text-sm">{se.businessName || se.name || 'Self-Employment'}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                {se.status && <Badge color={se.status === 'active' ? 'green' : 'slate'}>{se.status}</Badge>}
                                {se.tradingName && <span className="text-xs text-slate-500">({se.tradingName})</span>}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-slate-900">{fmtMoney(se.income)}</p>
                              <p className="text-xs text-slate-400">Income</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-3 pt-3 border-t border-slate-50">
                            {se.turnover != null && (
                              <div>
                                <p className="text-xs text-slate-500">Turnover</p>
                                <p className="text-sm font-medium text-slate-900">{fmtMoney(se.turnover)}</p>
                              </div>
                            )}
                            {se.expenses != null && (
                              <div>
                                <p className="text-xs text-slate-500">Expenses</p>
                                <p className="text-sm font-medium text-red-600">{fmtMoney(se.expenses)}</p>
                              </div>
                            )}
                            {se.netProfit != null && (
                              <div>
                                <p className="text-xs text-slate-500">Net Profit</p>
                            <p className={`text-sm font-medium ${Number(se.netProfit) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                  {fmtMoney(se.netProfit)}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                )}

                {/* Property income */}
                {incomeTab === 'property' && (
                  propertyIncomeLoading ? (
                    <div className="space-y-3">
                      {[...Array(2)].map((_, i) => (
                        <div key={i} className="card p-4"><div className="skeleton h-24 rounded-xl" /></div>
                      ))}
                    </div>
                  ) : (propertyIncome?.properties ?? []).length === 0 ? (
                    <EmptyState
                      icon={<Building2 className="w-6 h-6" />}
                      title="No property income"
                      description="No property income sources are reported for this NINO."
                    />
                  ) : (
                    <div className="space-y-3">
                      {(propertyIncome?.properties ?? []).map((prop: any, i: number) => (
                        <div key={i} className="card p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-slate-900 text-sm">{prop.type || 'UK Property'}</p>
                                {prop.count && <Badge color="slate">{prop.count} properties</Badge>}
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {prop.address || 'Address not provided'}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-slate-900">{fmtMoney(prop.income)}</p>
                              <p className="text-xs text-slate-400">Income</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-3 pt-3 border-t border-slate-50">
                            {prop.rentalIncome != null && (
                              <div>
                                <p className="text-xs text-slate-500">Rental Income</p>
                                <p className="text-sm font-medium text-slate-900">{fmtMoney(prop.rentalIncome)}</p>
                              </div>
                            )}
                            {prop.expenses != null && (
                              <div>
                                <p className="text-xs text-slate-500">Expenses</p>
                                <p className="text-sm font-medium text-red-600">{fmtMoney(prop.expenses)}</p>
                              </div>
                            )}
                            {prop.netProfit != null && (
                              <div>
                                <p className="text-xs text-slate-500">Net Profit</p>
                            <p className={`text-sm font-medium ${Number(prop.netProfit) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                  {fmtMoney(prop.netProfit)}
                                </p>
                              </div>
                            )}
                            {prop.allowableDeductions != null && (
                              <div>
                                <p className="text-xs text-slate-500">Allowable Deductions</p>
                                <p className="text-sm font-medium text-slate-900">{fmtMoney(prop.allowableDeductions)}</p>
                              </div>
                            )}
                            {prop.piaBenefits != null && (
                              <div>
                                <p className="text-xs text-slate-500">Private Use Adjustments</p>
                                <p className="text-sm font-medium text-slate-900">{fmtMoney(prop.piaBenefits)}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Calculation detail modal */}
      <Modal
        open={!!calcDetailId}
        onClose={() => setCalcDetailId(null)}
        title={calcDetail ? `Calculation ${calcDetail.id}` : 'Calculation details'}
        description={calcDetail ? `Tax Year: ${selectedTaxYear} … Status: ${calcDetail.status}` : `Loading…`}
      >
        {calcDetailLoading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : calcDetail ? (
          <div>
            <div className="mb-4 flex items-center gap-2 flex-wrap">
              <Badge color={calcDetail.status === 'complete' ? 'green' : calcDetail.status === 'error' ? 'red' : 'amber'}>
                {calcDetail.status}
              </Badge>
              {calcDetail.type && <Badge color="slate">{calcDetail.type}</Badge>}
            </div>
            <div>
              <DetailRow label="Calculation ID" value={calcDetail.id} mono />
              <DetailRow label="Tax Year" value={selectedTaxYear} />
              {calcDetail.totalIncome != null && <DetailRow label="Total Income" value={fmtMoney(calcDetail.totalIncome)} mono />}
              {calcDetail.totalAllowableExpenses != null && <DetailRow label="Allowable Expenses" value={fmtMoney(calcDetail.totalAllowableExpenses)} mono />}
              {calcDetail.totalReliefClaimed != null && <DetailRow label="Relief Claimed" value={fmtMoney(calcDetail.totalReliefClaimed)} mono />}
              {calcDetail.totalAdvanceTaxPaid != null && <DetailRow label="Advance Tax Paid" value={fmtMoney(calcDetail.totalAdvanceTaxPaid)} mono />}
              {calcDetail.totalTaxableIncome != null && <DetailRow label="Taxable Income" value={fmtMoney(calcDetail.totalTaxableIncome)} mono />}
              {calcDetail.incomeTax != null && <DetailRow label="Income Tax" value={fmtMoney(calcDetail.incomeTax)} mono />}
              {calcDetail.nic != null && <DetailRow label="National Insurance" value={fmtMoney(calcDetail.nic)} mono />}
              {calcDetail.taxDue != null && <DetailRow label="Tax Due" value={fmtMoney(calcDetail.taxDue)} mono />}
              {calcDetail.refund != null && <DetailRow label="Refund Due" value={fmtMoney(calcDetail.refund)} mono />}
              {calcDetail.paymentOnAccount != null && <DetailRow label="Payment on Account" value={fmtMoney(calcDetail.paymentOnAccount)} mono />}
              {calcDetail.submittedAt && <DetailRow label="Submitted" value={fmtDate(calcDetail.submittedAt)} />}
              {calcDetail.calculatedAt && <DetailRow label="Calculated" value={fmtDate(calcDetail.calculatedAt)} />}
            </div>
          </div>
        ) : (
          <EmptyState icon={<Calculator className="w-6 h-6" />} title="Not found" description="This calculation could not be loaded" />
        )}
      </Modal>
    </DashboardShell>
  );
}