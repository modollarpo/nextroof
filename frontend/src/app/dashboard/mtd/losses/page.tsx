'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  TrendingDown, AlertTriangle, Plus, Trash2, ArrowRight, RefreshCw,
  CheckCircle, Link, Unlink, Eye,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal } from '@/components/ui/index';
import { FieldHelp, InlineHint, SectionGuide } from '@/components/ui/HelperText';
import {
  getHmrcLosses, getHmrcLossDetails, carryForwardHmrcLoss,
  updateHmrcLossAmount, deleteHmrcLoss,
  getHmrcBroughtForwardLosses, useHmrcBroughtForwardLoss,
  createHmrcLoss, getHmrcConnectionStatus, getHmrcAuthUrl, disconnectHmrc,
} from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const fmtMoney = (v: any) => (v == null ? '—' : `£${Number(v).toLocaleString()}`);
const fmtDate = (v: any) => (v ? String(v).slice(0, 10) : '—');

const LOSS_TYPES = [
  { value: 'self-employment', label: 'Self-Employment' },
  { value: 'uk-property', label: 'UK Property' },
  { value: 'foreign-property', label: 'Foreign Property' },
];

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
              Connect to HMRC to manage tax losses directly from the API.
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

function lossTypeColor(type: string) {
  switch (type) {
    case 'self-employment': return 'blue';
    case 'uk-property': return 'green';
    case 'foreign-property': return 'amber';
    default: return 'slate';
  }
}

function lossStatusLabel(status: string) {
  switch (status) {
    case 'active': return 'green';
    case 'utilised': return 'blue';
    case 'expired': return 'red';
    case 'carried-forward': return 'amber';
    default: return 'slate';
  }
}

export default function MtdLossesPage() {
  const [nino, setNino] = useState('');
  const [ninoInput, setNinoInput] = useState('');
  const [tab, setTab] = useState<'current' | 'brought-forward' | 'carry-forward'>('current');
  const [typeFilter, setTypeFilter] = useState('all');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [updateAmountId, setUpdateAmountId] = useState<string | null>(null);
  const [updateAmountValue, setUpdateAmountValue] = useState('');
  const [useLossId, setUseLossId] = useState<string | null>(null);
  const [useLossTaxYear, setUseLossTaxYear] = useState('');
  const [useLossAmount, setUseLossAmount] = useState('');
  const [carryForwardType, setCarryForwardType] = useState('self-employment');
  const [carryForwardTaxYear, setCarryForwardTaxYear] = useState('');
  const [carryForwardAmount, setCarryForwardAmount] = useState('');
  const [carryForwardDescription, setCarryForwardDescription] = useState('');
  const [createFormType, setCreateFormType] = useState('self-employment');
  const [createFormDescription, setCreateFormDescription] = useState('');
  const [createFormAmount, setCreateFormAmount] = useState('');
  const qc = useQueryClient();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('hmrcConnected') === 'true') {
      toast.success('Successfully connected to HMRC');
      qc.invalidateQueries({ queryKey: ['hmrc-status'] });
      window.history.replaceState({}, '', '/dashboard/mtd/losses');
    }
    if (params.get('hmrc_error')) {
      toast.error(`HMRC connection failed: ${params.get('hmrc_error')}`);
      window.history.replaceState({}, '', '/dashboard/mtd/losses');
    }
  }, [qc]);

  const { data: hmrcStatus, isLoading: hmrcLoading } = useQuery({
    queryKey: ['hmrc-status'],
    queryFn: getHmrcConnectionStatus,
    staleTime: 60_000,
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ['hmrc-loss-detail', detailId],
    queryFn: () => getHmrcLossDetails(nino, detailId as string),
    enabled: !!nino && !!detailId,
    staleTime: 60_000,
  });

  const { data: losses, isLoading: lossesLoading } = useQuery({
    queryKey: ['hmrc-losses', nino, typeFilter],
    queryFn: () => getHmrcLosses(nino, typeFilter === 'all' ? undefined : typeFilter),
    enabled: !!nino && tab === 'current',
    staleTime: 30_000,
  });

  const { data: broughtForward, isLoading: bfLoading } = useQuery({
    queryKey: ['hmrc-brought-forward', nino],
    queryFn: () => getHmrcBroughtForwardLosses(nino),
    enabled: !!nino && tab === 'brought-forward',
    staleTime: 30_000,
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

  const createLoss = useMutation({
    mutationFn: (body: { description: string; amount: number }) =>
      createHmrcLoss(nino, createFormType, body),
    onSuccess: () => {
      toast.success('Loss created successfully');
      setShowCreateForm(false);
      setCreateFormDescription('');
      setCreateFormAmount('');
      qc.invalidateQueries({ queryKey: ['hmrc-losses', nino] });
    },
    onError: () => toast.error('Failed to create loss'),
  });

  const updateAmount = useMutation({
    mutationFn: ({ lossId, amount }: { lossId: string; amount: number }) =>
      updateHmrcLossAmount(nino, lossId, amount),
    onSuccess: () => {
      toast.success('Loss amount updated');
      setUpdateAmountId(null);
      setUpdateAmountValue('');
      qc.invalidateQueries({ queryKey: ['hmrc-losses', nino] });
      qc.invalidateQueries({ queryKey: ['hmrc-loss-detail', detailId] });
    },
    onError: () => toast.error('Failed to update loss amount'),
  });

  const deleteLoss = useMutation({
    mutationFn: (lossId: string) => deleteHmrcLoss(nino, lossId),
    onSuccess: () => {
      toast.success('Loss deleted');
      setDeleteConfirmId(null);
      qc.invalidateQueries({ queryKey: ['hmrc-losses', nino] });
    },
    onError: () => toast.error('Failed to delete loss'),
  });

  const carryForward = useMutation({
    mutationFn: (body: { amount: number; description?: string }) =>
      carryForwardHmrcLoss(nino, carryForwardType, carryForwardTaxYear, body),
    onSuccess: () => {
      toast.success('Loss carried forward successfully');
      setCarryForwardAmount('');
      setCarryForwardDescription('');
      qc.invalidateQueries({ queryKey: ['hmrc-losses', nino] });
      qc.invalidateQueries({ queryKey: ['hmrc-brought-forward', nino] });
    },
    onError: () => toast.error('Failed to carry forward loss'),
  });

  const useBfLoss = useMutation({
    mutationFn: ({ lossId, taxYear, body }: { lossId: string; taxYear: string; body: Record<string, unknown> }) =>
      useHmrcBroughtForwardLoss(nino, lossId, taxYear, body),
    onSuccess: () => {
      toast.success('Brought forward loss applied');
      setUseLossId(null);
      setUseLossTaxYear('');
      setUseLossAmount('');
      qc.invalidateQueries({ queryKey: ['hmrc-brought-forward', nino] });
      qc.invalidateQueries({ queryKey: ['hmrc-losses', nino] });
    },
    onError: () => toast.error('Failed to apply brought forward loss'),
  });

  const allLosses = losses?.losses ?? [];
  const totalLosses = allLosses.reduce((sum: number, l: any) => sum + (Number(l.amount) || 0), 0);
  const seLosses = allLosses.filter((l: any) => l.lossType === 'self-employment')
    .reduce((sum: number, l: any) => sum + (Number(l.amount) || 0), 0);
  const propLosses = allLosses.filter((l: any) => l.lossType === 'uk-property' || l.lossType === 'foreign-property')
    .reduce((sum: number, l: any) => sum + (Number(l.amount) || 0), 0);
  const bfAvailable = (broughtForward?.losses ?? [])
    .reduce((sum: number, l: any) => sum + (Number(l.amount) || 0), 0);

  const handleNinoSubmit = () => {
    const trimmed = ninoInput.trim().toUpperCase();
    if (!trimmed) {
      toast.error('Please enter a valid NINO');
      return;
    }
    setNino(trimmed);
  };

  const handleCreateLoss = () => {
    const amount = Number(createFormAmount);
    if (!createFormType) {
      toast.error('Please select a loss type');
      return;
    }
    if (!amount || amount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    createLoss.mutate({ description: createFormDescription, amount });
  };

  const handleUpdateAmount = (lossId: string) => {
    const amount = Number(updateAmountValue);
    if (!amount || amount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    updateAmount.mutate({ lossId, amount });
  };

  const handleCarryForward = () => {
    const amount = Number(carryForwardAmount);
    if (!carryForwardType) {
      toast.error('Please select a loss type');
      return;
    }
    if (!carryForwardTaxYear) {
      toast.error('Please enter a tax year');
      return;
    }
    if (!amount || amount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    carryForward.mutate({ amount, description: carryForwardDescription || undefined });
  };

  const handleUseLoss = (lossId: string) => {
    if (!useLossTaxYear) {
      toast.error('Please enter a tax year');
      return;
    }
    const body: Record<string, unknown> = {};
    if (useLossAmount) {
      body.amount = Number(useLossAmount);
    }
    useBfLoss.mutate({ lossId, taxYear: useLossTaxYear, body });
  };

  return (
    <DashboardShell title="Tax Losses" subtitle="HMRC — manage current, carried-forward, and brought-forward losses">
      <div className="page-container section-gap">

        {/* NINO Input Card */}
        <div className="card p-6">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">National Insurance Number</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter your NINO to manage HMRC tax losses. Format: AB123456C
              </p>
            </div>
            <FieldHelp text="Your National Insurance Number is required to query HMRC for tax loss records. It is not stored permanently." />
          </div>
          <div className="flex gap-3">
            <input
              type="text"
              value={ninoInput}
              onChange={(e) => setNinoInput(e.target.value)}
              placeholder="e.g. AB123456C"
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 uppercase"
              onKeyDown={(e) => e.key === 'Enter' && handleNinoSubmit()}
            />
            <Button
              variant="primary"
              size="sm"
              leftIcon={<TrendingDown className="w-3.5 h-3.5" />}
              onClick={handleNinoSubmit}
            >
              Look Up Losses
            </Button>
          </div>
          {nino && (
            <InlineHint>
              Active NINO: <span className="font-mono font-semibold">{nino}</span>
            </InlineHint>
          )}
        </div>

        {nino && (
          <>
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

            {/* Summary Stats */}
            <div className="stat-grid">
              {lossesLoading ? (
                [...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)
              ) : (
                <>
                  <div className="card p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                        <TrendingDown className="w-5 h-5 text-red-600" />
                      </div>
                      <div>
                        <p className="stat-value">{fmtMoney(totalLosses)}</p>
                        <p className="stat-label">Total Losses</p>
                      </div>
                    </div>
                  </div>
                  <div className="card p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                        <TrendingDown className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="stat-value">{fmtMoney(seLosses)}</p>
                        <p className="stat-label">Self-Employment Losses</p>
                      </div>
                    </div>
                  </div>
                  <div className="card p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                        <TrendingDown className="w-5 h-5 text-green-600" />
                      </div>
                      <div>
                        <p className="stat-value">{fmtMoney(propLosses)}</p>
                        <p className="stat-label">Property Losses</p>
                      </div>
                    </div>
                  </div>
                  <div className="card p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                        <ArrowRight className="w-5 h-5 text-amber-600" />
                      </div>
                      <div>
                        <p className="stat-value">{fmtMoney(bfAvailable)}</p>
                        <p className="stat-label">Brought Forward Available</p>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Create Loss Button */}
            <div className="flex items-center justify-between">
              <SectionGuide>
                Manage your HMRC tax losses. Create new losses, carry them forward, or utilise brought-forward losses against your income.
              </SectionGuide>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowCreateForm(true)}
              >
                Create New Loss
              </Button>
            </div>

            {/* Tabs */}
            <Tabs
              tabs={[
                { key: 'current', label: 'Current Losses', count: allLosses.length },
                { key: 'brought-forward', label: 'Brought Forward', count: broughtForward?.losses?.length },
                { key: 'carry-forward', label: 'Carry Forward' },
              ]}
              active={tab}
              onChange={(k) => setTab(k as any)}
            />

            {/* Current Losses Tab */}
            {tab === 'current' && (
              <div className="section-gap">
                <div className="flex flex-wrap gap-2">
                  {['all', ...LOSS_TYPES.map(t => t.value)].map(f => (
                    <button key={f} onClick={() => setTypeFilter(f)}
                      className={`px-3 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${
                        typeFilter === f ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}>
                      {f === 'all' ? 'All' : LOSS_TYPES.find(t => t.value === f)?.label ?? f}
                    </button>
                  ))}
                </div>

                {lossesLoading ? (
                  <div className="flex justify-center py-12"><Spinner size="lg" /></div>
                ) : allLosses.length === 0 ? (
                  <EmptyState
                    icon={<TrendingDown className="w-6 h-6" />}
                    title="No losses found"
                    description="Create a new loss or check a different loss type filter"
                  />
                ) : (
                  <div className="space-y-3">
                    {allLosses.map((loss: any) => (
                      <div key={loss.id} className="card p-4 hover:shadow-md transition-all">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-slate-900 text-sm">{fmtMoney(loss.amount)}</p>
                              <Badge color={lossTypeColor(loss.lossType)}>{loss.lossType}</Badge>
                              <Badge color={lossStatusLabel(loss.status)}>{loss.status ?? 'active'}</Badge>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              Tax Year: {loss.taxYear ?? '—'} · Loss ID: <span className="font-mono">{loss.id}</span>
                            </p>
                            {loss.description && (
                              <p className="text-xs text-slate-400 mt-0.5">{loss.description}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<Eye className="w-3.5 h-3.5" />}
                              onClick={() => setDetailId(loss.id)}
                            >
                              View
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                              onClick={() => {
                                setUpdateAmountId(loss.id);
                                setUpdateAmountValue(String(loss.amount ?? ''));
                              }}
                            >
                              Update
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                              onClick={() => setDeleteConfirmId(loss.id)}
                              className="text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </Button>
                          </div>
                        </div>

                        {/* Inline update amount */}
                        {updateAmountId === loss.id && (
                          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-3">
                            <span className="text-xs text-slate-500">New amount (£):</span>
                            <input
                              type="number"
                              value={updateAmountValue}
                              onChange={(e) => setUpdateAmountValue(e.target.value)}
                              className="w-32 px-3 py-1.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                              min="0"
                              step="0.01"
                            />
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleUpdateAmount(loss.id)}
                              loading={updateAmount.isPending}
                            >
                              Save
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => { setUpdateAmountId(null); setUpdateAmountValue(''); }}
                            >
                              Cancel
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Brought Forward Tab */}
            {tab === 'brought-forward' && (
              <div className="section-gap">
                {bfLoading ? (
                  <div className="flex justify-center py-12"><Spinner size="lg" /></div>
                ) : (broughtForward?.losses ?? []).length === 0 ? (
                  <EmptyState
                    icon={<ArrowRight className="w-6 h-6" />}
                    title="No brought forward losses"
                    description="Brought forward losses from previous tax years will appear here"
                  />
                ) : (
                  <div className="space-y-3">
                    {(broughtForward?.losses ?? []).map((loss: any) => (
                      <div key={loss.id} className="card p-4 hover:shadow-md transition-all">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-slate-900 text-sm">{fmtMoney(loss.amount)}</p>
                              <Badge color={lossTypeColor(loss.lossType)}>{loss.lossType}</Badge>
                              <Badge color="amber">Available</Badge>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              Tax Year: {loss.taxYear ?? '—'} · Loss ID: <span className="font-mono">{loss.id}</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              variant="primary"
                              size="sm"
                              leftIcon={<ArrowRight className="w-3.5 h-3.5" />}
                              onClick={() => {
                                setUseLossId(loss.id);
                                setUseLossTaxYear(loss.taxYear ?? '');
                                setUseLossAmount(String(loss.amount ?? ''));
                              }}
                            >
                              Use Loss
                            </Button>
                          </div>
                        </div>

                        {/* Inline use loss form */}
                        {useLossId === loss.id && (
                          <div className="mt-3 pt-3 border-t border-slate-100">
                            <p className="text-xs text-slate-500 mb-2">Apply this brought forward loss against income:</p>
                            <div className="flex items-center gap-3 flex-wrap">
                              <div>
                                <label className="block text-xs text-slate-500 mb-1">Tax Year</label>
                                <input
                                  type="text"
                                  value={useLossTaxYear}
                                  onChange={(e) => setUseLossTaxYear(e.target.value)}
                                  placeholder="e.g. 2025-26"
                                  className="w-32 px-3 py-1.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-slate-500 mb-1">Amount (£)</label>
                                <input
                                  type="number"
                                  value={useLossAmount}
                                  onChange={(e) => setUseLossAmount(e.target.value)}
                                  className="w-32 px-3 py-1.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                                  min="0"
                                  step="0.01"
                                />
                              </div>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleUseLoss(loss.id)}
                                loading={useBfLoss.isPending}
                              >
                                Apply
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => { setUseLossId(null); setUseLossTaxYear(''); setUseLossAmount(''); }}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Carry Forward Tab */}
            {tab === 'carry-forward' && (
              <div className="section-gap">
                <div className="card p-6">
                  <h3 className="font-bold text-slate-900 mb-1">Carry Forward a Loss</h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Carry forward a current loss to be utilised in a future tax year.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1.5">Loss Type</label>
                      <select
                        value={carryForwardType}
                        onChange={(e) => setCarryForwardType(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      >
                        {LOSS_TYPES.map(t => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1.5">Tax Year</label>
                      <input
                        type="text"
                        value={carryForwardTaxYear}
                        onChange={(e) => setCarryForwardTaxYear(e.target.value)}
                        placeholder="e.g. 2025-26"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1.5">Amount (£)</label>
                      <input
                        type="number"
                        value={carryForwardAmount}
                        onChange={(e) => setCarryForwardAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                        min="0"
                        step="0.01"
                      />
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">Description (optional)</label>
                    <input
                      type="text"
                      value={carryForwardDescription}
                      onChange={(e) => setCarryForwardDescription(e.target.value)}
                      placeholder="e.g. Trading loss from consultancy work"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<ArrowRight className="w-3.5 h-3.5" />}
                      onClick={handleCarryForward}
                      loading={carryForward.isPending}
                    >
                      Carry Forward Loss
                    </Button>
                    <InlineHint>
                      This will carry forward the loss amount for the selected tax year, making it available as a brought-forward loss.
                    </InlineHint>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {!nino && (
          <EmptyState
            icon={<TrendingDown className="w-6 h-6" />}
            title="Enter your NINO to get started"
            description="You need to enter your National Insurance Number above to view and manage your HMRC tax losses."
          />
        )}
      </div>

      {/* Create Loss Modal */}
      <Modal
        open={showCreateForm}
        onClose={() => setShowCreateForm(false)}
        title="Create New Loss"
        description="Record a new tax loss to manage through HMRC"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Loss Type</label>
            <select
              value={createFormType}
              onChange={(e) => setCreateFormType(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {LOSS_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Amount (£)</label>
            <input
              type="number"
              value={createFormAmount}
              onChange={(e) => setCreateFormAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              min="0"
              step="0.01"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Description</label>
            <input
              type="text"
              value={createFormDescription}
              onChange={(e) => setCreateFormDescription(e.target.value)}
              placeholder="e.g. Trading loss from Q3 consulting"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={handleCreateLoss}
              loading={createLoss.isPending}
            >
              Create Loss
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setShowCreateForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>

      {/* Loss Detail Modal */}
      <Modal
        open={!!detailId}
        onClose={() => setDetailId(null)}
        title={detail ? `${detail.lossType} — Loss Details` : 'Loss Details'}
        description={detail ? `Tax Year: ${detail.taxYear ?? '—'} · Amount: ${fmtMoney(detail.amount)}` : 'Loading…'}
      >
        {detailLoading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : detail ? (
          <div>
            <div className="mb-4 flex items-center gap-2 flex-wrap">
              <Badge color={lossTypeColor(detail.lossType)}>{detail.lossType}</Badge>
              <Badge color={lossStatusLabel(detail.status)}>{detail.status ?? 'active'}</Badge>
            </div>
            <div>
              <DetailRow label="Loss ID" value={detail.id} mono />
              <DetailRow label="Loss Type" value={detail.lossType ?? '—'} />
              <DetailRow label="Loss Type Description" value={detail.lossTypeDescription ?? '—'} />
              <DetailRow label="Amount" value={fmtMoney(detail.amount)} mono />
              <DetailRow label="Tax Year" value={detail.taxYear ?? '—'} />
              <DetailRow label="Description" value={detail.description ?? '—'} />
              <DetailRow label="Created Date" value={fmtDate(detail.createdAt)} />
              <DetailRow label="Updated Date" value={fmtDate(detail.updatedAt)} />
              <DetailRow label="Status" value={detail.status ?? 'active'} />
              <DetailRow label="HMRC Reference" value={detail.hmrcReference ?? '—'} mono />
            </div>
          </div>
        ) : (
          <EmptyState icon={<TrendingDown className="w-6 h-6" />} title="Not found" description="This loss could not be loaded" />
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        title="Delete Loss"
        description="Are you sure you want to delete this loss? This action cannot be undone."
      >
        <div className="flex items-center gap-3 pt-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            onClick={() => deleteConfirmId && deleteLoss.mutate(deleteConfirmId)}
            loading={deleteLoss.isPending}
            className="bg-red-600 hover:bg-red-700"
          >
            Delete Loss
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDeleteConfirmId(null)}>
            Cancel
          </Button>
        </div>
      </Modal>
    </DashboardShell>
  );
}
