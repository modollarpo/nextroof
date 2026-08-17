'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Home, Globe, Building, MapPin, Calendar, TrendingUp, TrendingDown,
  CheckCircle, AlertTriangle, Link, Unlink, Eye, ChevronRight,
  BarChart3, PoundSterling, FileText, ArrowLeft,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal } from '@/components/ui/index';
import { FieldHelp, InlineHint, SectionGuide } from '@/components/ui/HelperText';
import {
  getHmrcAuthUrl, getHmrcConnectionStatus, disconnectHmrc,
  getHmrcBusinesses, getHmrcUkPropertyPeriods, getHmrcUkPropertyAnnual,
  getHmrcForeignPropertyBusinesses, getHmrcPropertyIncome,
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
              Connect to HMRC to view your property income data and submit updates.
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

function NetProfitCalc({ turnover, otherIncome, premisesCosts, travelCosts, professionalFees, otherCosts }: {
  turnover: any;
  otherIncome: any;
  premisesCosts: any;
  travelCosts: any;
  professionalFees: any;
  otherCosts: any;
}) {
  const income = Number(turnover || 0) + Number(otherIncome || 0);
  const expenses = Number(premisesCosts || 0) + Number(travelCosts || 0) + Number(professionalFees || 0) + Number(otherCosts || 0);
  const net = income - expenses;

  return (
    <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-600">Net Profit / Loss</span>
        <span className={`text-lg font-bold ${net >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          {fmtMoney(net)}
        </span>
      </div>
    </div>
  );
}

export default function PropertyIncomePage() {
  const [nino, setNino] = useState('');
  const [tab, setTab] = useState<'uk' | 'foreign' | 'overview'>('uk');
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<any>(null);
  const [annualTaxYear, setAnnualTaxYear] = useState<string | null>(null);
  const qc = useQueryClient();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('hmrcConnected') === 'true') {
      toast.success('Successfully connected to HMRC');
      qc.invalidateQueries({ queryKey: ['hmrc-status'] });
      window.history.replaceState({}, '', '/dashboard/mtd/property');
    }
    if (params.get('hmrc_error')) {
      toast.error(`HMRC connection failed: ${params.get('hmrc_error')}`);
      window.history.replaceState({}, '', '/dashboard/mtd/property');
    }
  }, [qc]);

  const { data: hmrcStatus, isLoading: hmrcLoading } = useQuery({
    queryKey: ['hmrc-status'],
    queryFn: getHmrcConnectionStatus,
    staleTime: 60_000,
  });

  const { data: businesses, isLoading: businessesLoading } = useQuery({
    queryKey: ['hmrc-businesses', nino],
    queryFn: () => getHmrcBusinesses(nino),
    enabled: !!nino && hmrcStatus?.connected,
    staleTime: 60_000,
  });

  const propertyBusinesses = (businesses?.businesses ?? []).filter(
    (b: any) => b.type === 'property' || b.businessType === 'property'
  );

  const { data: ukPeriods, isLoading: ukPeriodsLoading } = useQuery({
    queryKey: ['hmrc-uk-property-periods', nino, selectedBusinessId],
    queryFn: () => getHmrcUkPropertyPeriods(nino, selectedBusinessId!),
    enabled: !!nino && !!selectedBusinessId && hmrcStatus?.connected && tab === 'uk',
    staleTime: 30_000,
  });

  const { data: annualData, isLoading: annualLoading } = useQuery({
    queryKey: ['hmrc-uk-property-annual', nino, selectedBusinessId, annualTaxYear],
    queryFn: () => getHmrcUkPropertyAnnual(nino, selectedBusinessId!, annualTaxYear!),
    enabled: !!nino && !!selectedBusinessId && !!annualTaxYear && hmrcStatus?.connected,
    staleTime: 60_000,
  });

  const { data: foreignBusinesses, isLoading: foreignLoading } = useQuery({
    queryKey: ['hmrc-foreign-property-businesses', nino],
    queryFn: () => getHmrcForeignPropertyBusinesses(nino),
    enabled: !!nino && hmrcStatus?.connected && tab === 'foreign',
    staleTime: 60_000,
  });

  const { data: propertyIncome, isLoading: propertyIncomeLoading } = useQuery({
    queryKey: ['hmrc-property-income', nino],
    queryFn: () => getHmrcPropertyIncome(nino),
    enabled: !!nino && hmrcStatus?.connected && tab === 'overview',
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

  return (
    <DashboardShell title="Property Income" subtitle="HMRC — UK and foreign property income details">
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
        <div className="card p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
              <FileText className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">National Insurance Number</p>
              <p className="text-xs text-slate-500">Required to query HMRC for property income data</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="text"
              placeholder="QQ 12 34 56 C"
              value={nino}
              onChange={(e) => setNino(e.target.value.toUpperCase())}
              className="flex-1 max-w-xs px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono
                focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500
                placeholder:text-slate-300"
              maxLength={12}
            />
            <Button
              variant="primary"
              size="sm"
              onClick={() => { qc.invalidateQueries({ queryKey: ['hmrc-businesses'] }); }}
              disabled={!nino || !hmrcStatus?.connected}
            >
              Load Properties
            </Button>
          </div>
          <InlineHint text="Your NINO is used to query HMRC directly. It is never stored on our servers." type="info" />
        </div>

        {/* Property Stats Summary */}
        {nino && hmrcStatus?.connected && (
          <div className="stat-grid">
            {businessesLoading || foreignLoading || propertyIncomeLoading ? (
              [...Array(3)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)
            ) : (
              <>
                <div className="card p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                      <Home className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="stat-value">{propertyBusinesses.length}</p>
                      <p className="stat-label">UK Properties</p>
                    </div>
                  </div>
                </div>
                <div className="card p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                      <Globe className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="stat-value">{foreignBusinesses?.businesses?.length ?? 0}</p>
                      <p className="stat-label">Foreign Properties</p>
                    </div>
                  </div>
                </div>
                <div className="card p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <p className="stat-value">
                        {fmtMoney(
                          (propertyIncome?.totalUkPropertyIncome ?? 0) +
                          (propertyIncome?.totalForeignPropertyIncome ?? 0)
                        )}
                      </p>
                      <p className="stat-label">Total Property Income</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Tabs */}
        <Tabs
          tabs={[
            { key: 'uk', label: 'UK Property', count: propertyBusinesses.length },
            { key: 'foreign', label: 'Foreign Property', count: foreignBusinesses?.businesses?.length },
            { key: 'overview', label: 'Property Income' },
          ]}
          active={tab}
          onChange={(k) => { setTab(k as any); setSelectedBusinessId(null); setSelectedPeriod(null); }}
        />

        {/* ── UK Property Tab ── */}
        {tab === 'uk' && (
          <div className="section-gap">
            {!nino ? (
              <EmptyState
                icon={<Home className="w-6 h-6" />}
                title="Enter your NINO"
                description="Enter your National Insurance Number above to view UK property businesses"
              />
            ) : !hmrcStatus?.connected ? (
              <EmptyState
                icon={<Link className="w-6 h-6" />}
                title="Connect to HMRC"
                description="Connect to HMRC to view UK property data"
                action={<Button variant="primary" size="sm" onClick={() => connectHmrc.mutate()}>Connect</Button>}
              />
            ) : businessesLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : propertyBusinesses.length === 0 ? (
              <EmptyState
                icon={<Home className="w-6 h-6" />}
                title="No UK property businesses found"
                description="No UK property businesses were returned from HMRC for this NINO"
              />
            ) : selectedBusinessId ? (
              <div>
                <button
                  onClick={() => { setSelectedBusinessId(null); setSelectedPeriod(null); }}
                  className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-teal-600 transition-colors mb-4"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to UK properties
                </button>

                {/* Business Header */}
                {(() => {
                  const biz = propertyBusinesses.find((b: any) => b.id === selectedBusinessId);
                  return biz ? (
                    <div className="card p-4 mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                          <Home className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 text-sm">{biz.tradingName || biz.name || 'UK Property'}</p>
                          <p className="text-xs text-slate-500 font-mono">{biz.id}</p>
                          {biz.address && (
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3" />
                              {biz.address}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : null;
                })()}

                {/* Annual Summary Toggle */}
                <div className="flex items-center gap-2 mb-4">
                  <Button
                    variant={annualTaxYear ? 'primary' : 'secondary'}
                    size="sm"
                    leftIcon={<BarChart3 className="w-3.5 h-3.5" />}
                    onClick={() => setAnnualTaxYear(annualTaxYear ? null : '2024-25')}
                  >
                    {annualTaxYear ? 'Hide Annual Summary' : 'View Annual Summary'}
                  </Button>
                  {annualTaxYear && (
                    <select
                      value={annualTaxYear}
                      onChange={(e) => setAnnualTaxYear(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      <option value="2024-25">2024-25</option>
                      <option value="2023-24">2023-24</option>
                      <option value="2022-23">2022-23</option>
                    </select>
                  )}
                </div>

                {/* Annual Summary Card */}
                {annualTaxYear && (
                  <div className="card p-5 mb-4">
                    <h3 className="font-bold text-slate-900 mb-3 text-sm">
                      Annual Summary — {annualTaxYear}
                    </h3>
                    {annualLoading ? (
                      <div className="flex justify-center py-6"><Spinner /></div>
                    ) : annualData ? (
                      <div>
                        <DetailRow label="Tax Year" value={annualData.taxYear ?? annualTaxYear} />
                        <DetailRow label="Total Turnover" value={fmtMoney(annualData.totalTurnover ?? annualData.turnover)} />
                        <DetailRow label="Total Property Income" value={fmtMoney(annualData.totalPropertyIncome)} />
                        <DetailRow label="Total Expenses" value={fmtMoney(annualData.totalExpenses)} />
                        <DetailRow label="Net Profit / Loss" value={fmtMoney(annualData.netProfit ?? annualData.netProfitOrLoss)} mono />
                        <DetailRow label="Allowable Expenses" value={fmtMoney(annualData.allowableExpenses)} />
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 py-4 text-center">No annual data available for {annualTaxYear}</p>
                    )}
                  </div>
                )}

                {/* Periodic Summaries */}
                {ukPeriodsLoading ? (
                  <div className="flex justify-center py-8"><Spinner /></div>
                ) : (ukPeriods?.periods ?? []).length === 0 ? (
                  <EmptyState
                    icon={<Calendar className="w-6 h-6" />}
                    title="No periods found"
                    description="No periodic summaries available for this property business"
                  />
                ) : (
                  <div className="space-y-3">
                    {(ukPeriods?.periods ?? []).map((p: any, i: number) => (
                      <div
                        key={i}
                        className="card p-4 hover:shadow-md transition-all cursor-pointer"
                        onClick={() => setSelectedPeriod(selectedPeriod === p ? null : p)}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-slate-900 text-sm">
                                {fmtDate(p.periodStart)} → {fmtDate(p.periodEnd)}
                              </p>
                              {p.status && (
                                <Badge color={
                                  p.status === 'received' ? 'green' :
                                  p.status === 'accepted' ? 'green' :
                                  p.status === 'rejected' ? 'red' : 'amber'
                                }>
                                  {p.status}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-4 mt-1.5 text-xs text-slate-500">
                              <span className="flex items-center gap-1">
                                <TrendingUp className="w-3 h-3 text-green-500" />
                                Turnover: {fmtMoney(p.turnover ?? p.income?.turnover)}
                              </span>
                              <span className="flex items-center gap-1">
                                <TrendingDown className="w-3 h-3 text-red-500" />
                                Expenses: {fmtMoney(
                                  (Number(p.premisesCosts ?? 0) + Number(p.travelCosts ?? 0) +
                                   Number(p.professionalFees ?? 0) + Number(p.otherCosts ?? 0))
                                )}
                              </span>
                            </div>
                          </div>
                          <ChevronRight className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${selectedPeriod === p ? 'rotate-90' : ''}`} />
                        </div>

                        {/* Expanded Detail */}
                        {selectedPeriod === p && (
                          <div className="mt-4 pt-4 border-t border-slate-100">
                            <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Income</h4>
                            <DetailRow label="Turnover" value={fmtMoney(p.turnover ?? p.income?.turnover)} />
                            <DetailRow label="Other Property Income" value={fmtMoney(p.otherPropertyIncome ?? p.income?.otherPropertyIncome)} />

                            <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider mt-4 mb-2">Expenses</h4>
                            <DetailRow label="Premises Costs" value={fmtMoney(p.premisesCosts ?? p.expenses?.premisesCosts)} />
                            <DetailRow label="Travel Costs" value={fmtMoney(p.travelCosts ?? p.expenses?.travelCosts)} />
                            <DetailRow label="Professional Fees" value={fmtMoney(p.professionalFees ?? p.expenses?.professionalFees)} />
                            <DetailRow label="Other Costs" value={fmtMoney(p.otherCosts ?? p.expenses?.otherCosts)} />

                            <NetProfitCalc
                              turnover={p.turnover ?? p.income?.turnover}
                              otherIncome={p.otherPropertyIncome ?? p.income?.otherPropertyIncome}
                              premisesCosts={p.premisesCosts ?? p.expenses?.premisesCosts}
                              travelCosts={p.travelCosts ?? p.expenses?.travelCosts}
                              professionalFees={p.professionalFees ?? p.expenses?.professionalFees}
                              otherCosts={p.otherCosts ?? p.expenses?.otherCosts}
                            />

                            <div className="mt-3 flex items-center gap-2 flex-wrap">
                              {p.status && (
                                <Badge color={
                                  p.status === 'received' ? 'green' :
                                  p.status === 'accepted' ? 'green' :
                                  p.status === 'rejected' ? 'red' : 'amber'
                                }>
                                  {p.status}
                                </Badge>
                              )}
                              {p.hmrcStatus && (
                                <Badge color={p.hmrcStatus === 'accepted' ? 'green' : p.hmrcStatus === 'rejected' ? 'red' : 'slate'}>
                                  HMRC: {p.hmrcStatus}
                                </Badge>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {propertyBusinesses.map((biz: any) => (
                  <div
                    key={biz.id}
                    className="card p-4 hover:shadow-md transition-all cursor-pointer"
                    onClick={() => setSelectedBusinessId(biz.id)}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                        <Home className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-900 text-sm">{biz.tradingName || biz.name || 'UK Property'}</p>
                        <p className="text-xs text-slate-500 font-mono">{biz.id}</p>
                        {biz.address && (
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            {biz.address}
                          </p>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Foreign Property Tab ── */}
        {tab === 'foreign' && (
          <div className="section-gap">
            {!nino ? (
              <EmptyState
                icon={<Globe className="w-6 h-6" />}
                title="Enter your NINO"
                description="Enter your National Insurance Number above to view foreign property businesses"
              />
            ) : !hmrcStatus?.connected ? (
              <EmptyState
                icon={<Link className="w-6 h-6" />}
                title="Connect to HMRC"
                description="Connect to HMRC to view foreign property data"
                action={<Button variant="primary" size="sm" onClick={() => connectHmrc.mutate()}>Connect</Button>}
              />
            ) : foreignLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : (foreignBusinesses?.businesses ?? []).length === 0 ? (
              <EmptyState
                icon={<Globe className="w-6 h-6" />}
                title="No foreign properties found"
                description="No foreign property businesses were returned from HMRC for this NINO"
              />
            ) : (
              <div className="space-y-3">
                {(foreignBusinesses?.businesses ?? []).map((biz: any) => (
                  <div key={biz.id ?? biz.businessId} className="card p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                        <Globe className="w-5 h-5 text-purple-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">
                            {biz.tradingName || biz.name || 'Foreign Property'}
                          </p>
                          {biz.countryCode && (
                            <Badge color="purple">{biz.countryCode}</Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 font-mono">{biz.id ?? biz.businessId}</p>
                        {biz.propertyAddress && (
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            {biz.propertyAddress}
                          </p>
                        )}
                        {biz.addressLine1 && (
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            {[biz.addressLine1, biz.addressLine2, biz.city, biz.country].filter(Boolean).join(', ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Property Income Overview Tab ── */}
        {tab === 'overview' && (
          <div className="section-gap">
            {!nino ? (
              <EmptyState
                icon={<Building className="w-6 h-6" />}
                title="Enter your NINO"
                description="Enter your National Insurance Number above to view property income overview"
              />
            ) : !hmrcStatus?.connected ? (
              <EmptyState
                icon={<Link className="w-6 h-6" />}
                title="Connect to HMRC"
                description="Connect to HMRC to view property income data"
                action={<Button variant="primary" size="sm" onClick={() => connectHmrc.mutate()}>Connect</Button>}
              />
            ) : propertyIncomeLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : !propertyIncome ? (
              <EmptyState
                icon={<Building className="w-6 h-6" />}
                title="No property income data"
                description="No property income data was returned from HMRC for this NINO"
              />
            ) : (
              <div className="space-y-4">
                {/* Total UK Property Income */}
                <div className="card p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                      <Home className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">UK Property Income</p>
                      <p className="text-xs text-slate-500">Total from all UK property businesses</p>
                    </div>
                  </div>
                  <div className="text-3xl font-bold text-slate-900 mb-3">
                    {fmtMoney(propertyIncome.totalUkPropertyIncome ?? 0)}
                  </div>
                  {(propertyIncome.ukProperties ?? propertyIncome.bySource?.uk ?? []).length > 0 && (
                    <div className="border-t border-slate-100 pt-3">
                      <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Breakdown by Source</p>
                      {(propertyIncome.ukProperties ?? propertyIncome.bySource?.uk ?? []).map((src: any, i: number) => (
                        <DetailRow
                          key={i}
                          label={src.tradingName || src.name || src.businessId || `Property ${i + 1}`}
                          value={fmtMoney(src.income ?? src.amount ?? src.totalIncome)}
                          mono
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Total Foreign Property Income */}
                <div className="card p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                      <Globe className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">Foreign Property Income</p>
                      <p className="text-xs text-slate-500">Total from all foreign property businesses</p>
                    </div>
                  </div>
                  <div className="text-3xl font-bold text-slate-900 mb-3">
                    {fmtMoney(propertyIncome.totalForeignPropertyIncome ?? 0)}
                  </div>
                  {(propertyIncome.foreignProperties ?? propertyIncome.bySource?.foreign ?? []).length > 0 && (
                    <div className="border-t border-slate-100 pt-3">
                      <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Breakdown by Source</p>
                      {(propertyIncome.foreignProperties ?? propertyIncome.bySource?.foreign ?? []).map((src: any, i: number) => (
                        <div key={i} className="flex items-center justify-between gap-4 py-2 border-b border-slate-50 last:border-0">
                          <span className="text-xs text-slate-500 flex items-center gap-1.5">
                            {src.countryCode && <Badge color="purple" className="text-[10px]">{src.countryCode}</Badge>}
                            {src.tradingName || src.name || src.businessId || `Foreign Property ${i + 1}`}
                          </span>
                          <span className="text-sm font-medium text-slate-900 font-mono">
                            {fmtMoney(src.income ?? src.amount ?? src.totalIncome)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Combined Total */}
                <div className="card p-5 bg-teal-50 border-teal-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center">
                        <PoundSterling className="w-5 h-5 text-teal-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-teal-900 text-sm">Total Property Income</p>
                        <p className="text-xs text-teal-700">UK + Foreign combined</p>
                      </div>
                    </div>
                    <div className="text-2xl font-bold text-teal-900">
                      {fmtMoney(
                        (propertyIncome.totalUkPropertyIncome ?? 0) +
                        (propertyIncome.totalForeignPropertyIncome ?? 0)
                      )}
                    </div>
                  </div>
                </div>

                {/* MTD Threshold Info */}
                <SectionGuide
                  title="MTD for Property Income"
                  body="Landlords with gross property income above £50,000 must comply with MTD for Income Tax from April 2026. Those earning £30,000–£50,000 must comply from April 2027. Keep your records up to date to avoid penalties."
                  storageKey="mtd-property-income-guide"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Period Detail Modal */}
      <Modal
        open={!!selectedPeriod}
        onClose={() => setSelectedPeriod(null)}
        title={selectedPeriod ? `${fmtDate(selectedPeriod.periodStart)} → ${fmtDate(selectedPeriod.periodEnd)}` : 'Period Details'}
        description={selectedPeriod ? `UK Property — ${selectedPeriod.status ?? 'No status'}` : 'Loading…'}
      >
        {selectedPeriod && (
          <div>
            <div className="mb-4 flex items-center gap-2 flex-wrap">
              {selectedPeriod.status && (
                <Badge color={
                  selectedPeriod.status === 'received' ? 'green' :
                  selectedPeriod.status === 'accepted' ? 'green' :
                  selectedPeriod.status === 'rejected' ? 'red' : 'amber'
                }>
                  {selectedPeriod.status}
                </Badge>
              )}
              {selectedPeriod.hmrcStatus && (
                <Badge color={selectedPeriod.hmrcStatus === 'accepted' ? 'green' : selectedPeriod.hmrcStatus === 'rejected' ? 'red' : 'slate'}>
                  HMRC: {selectedPeriod.hmrcStatus}
                </Badge>
              )}
            </div>

            <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Income</h4>
            <DetailRow label="Turnover" value={fmtMoney(selectedPeriod.turnover ?? selectedPeriod.income?.turnover)} />
            <DetailRow label="Other Property Income" value={fmtMoney(selectedPeriod.otherPropertyIncome ?? selectedPeriod.income?.otherPropertyIncome)} />

            <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider mt-4 mb-2">Expenses</h4>
            <DetailRow label="Premises Costs" value={fmtMoney(selectedPeriod.premisesCosts ?? selectedPeriod.expenses?.premisesCosts)} />
            <DetailRow label="Travel Costs" value={fmtMoney(selectedPeriod.travelCosts ?? selectedPeriod.expenses?.travelCosts)} />
            <DetailRow label="Professional Fees" value={fmtMoney(selectedPeriod.professionalFees ?? selectedPeriod.expenses?.professionalFees)} />
            <DetailRow label="Other Costs" value={fmtMoney(selectedPeriod.otherCosts ?? selectedPeriod.expenses?.otherCosts)} />

            <NetProfitCalc
              turnover={selectedPeriod.turnover ?? selectedPeriod.income?.turnover}
              otherIncome={selectedPeriod.otherPropertyIncome ?? selectedPeriod.income?.otherPropertyIncome}
              premisesCosts={selectedPeriod.premisesCosts ?? selectedPeriod.expenses?.premisesCosts}
              travelCosts={selectedPeriod.travelCosts ?? selectedPeriod.expenses?.travelCosts}
              professionalFees={selectedPeriod.professionalFees ?? selectedPeriod.expenses?.professionalFees}
              otherCosts={selectedPeriod.otherCosts ?? selectedPeriod.expenses?.otherCosts}
            />

            <div className="mt-4 pt-4 border-t border-slate-100">
              <DetailRow label="Period Start" value={fmtDate(selectedPeriod.periodStart)} />
              <DetailRow label="Period End" value={fmtDate(selectedPeriod.periodEnd)} />
              <DetailRow label="Submitted" value={fmtDate(selectedPeriod.submittedAt)} />
              <DetailRow label="HMRC Processed" value={fmtDate(selectedPeriod.hmrcProcessedAt)} />
              <DetailRow label="Correlation ID" value={selectedPeriod.correlationId ?? '—'} mono />
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
