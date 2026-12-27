'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Plus, Banknote, Building2, User, Calendar, ExternalLink, ArrowRightLeft, CheckCircle2, Clock } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import {
  protectDeposit,
  listDepositProtections,
  getDepositProtection,
  releaseDeposit,
  getDepositProtectionStats,
  markDepositForBankTransfer,
} from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

const STATUS_CONFIG: Record<string, { color: 'green' | 'blue' | 'red' | 'amber' | 'slate'; label: string }> = {
  awaiting_payment: { color: 'amber', label: 'Awaiting Payment' },
  awaiting_bank_transfer: { color: 'blue', label: 'Awaiting Bank Transfer' },
  protected: { color: 'green', label: 'Protected' },
  released: { color: 'slate', label: 'Released' },
  disputed: { color: 'red', label: 'Disputed' },
};

const SCHEME_LABELS: Record<string, string> = {
  dps: 'DPS (Deposit Protection Service)',
  tds: 'TDS (Tenancy Deposit Scheme)',
  mydeposits: 'MyDeposits',
};

export default function DepositProtectionPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [protectOpen, setProtectOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState<string | null>(null);
  const [bankTransferOpen, setBankTransferOpen] = useState<any | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [protectForm, setProtectForm] = useState<any>({ scheme: 'dps' });
  const [releaseAmount, setReleaseAmount] = useState('');
  const [allocationRef, setAllocationRef] = useState('');

  const user = useAuthStore(s => s.user);
  const isAgency = user ? ['agent', 'property_manager', 'admin', 'super_admin'].includes(user.role) : false;

  const { data, isLoading, error } = useQuery({
    queryKey: ['deposit-protections', page, statusFilter],
    queryFn: () => listDepositProtections({ page, limit: 20, status: statusFilter || undefined }),
    staleTime: 15_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['deposit-protection-stats'],
    queryFn: getDepositProtectionStats,
    enabled: isAgency,
    staleTime: 60_000,
  });

  const { data: detail } = useQuery({
    queryKey: ['deposit-protection-detail', detailId],
    queryFn: () => getDepositProtection(detailId!),
    enabled: !!detailId,
  });

  const items: any[] = data?.results ?? [];

  const protectMut = useMutation({
    mutationFn: () => protectDeposit(protectForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['deposit-protections'] });
      qc.invalidateQueries({ queryKey: ['deposit-protection-stats'] });
      setProtectOpen(false);
      setProtectForm({ scheme: 'dps' });
      toast.success('Deposit registration initiated successfully');
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to protect deposit'),
  });

  const releaseMut = useMutation({
    mutationFn: () => releaseDeposit(releaseOpen!, releaseAmount ? { amount: Number(releaseAmount) } : undefined),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['deposit-protections'] });
      qc.invalidateQueries({ queryKey: ['deposit-protection-stats'] });
      setReleaseOpen(null);
      setReleaseAmount('');
      toast.success('Deposit released');
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to release deposit'),
  });

  const bankTransferMut = useMutation({
    mutationFn: () =>
      markDepositForBankTransfer(bankTransferOpen.id, {
        allocationReference: allocationRef || undefined,
      }),
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ['deposit-protections'] });
      qc.invalidateQueries({ queryKey: ['deposit-protection-stats'] });
      if (detailId) qc.invalidateQueries({ queryKey: ['deposit-protection-detail', detailId] });
      setBankTransferOpen(null);
      setAllocationRef('');
      toast.success(
        `Marked for Bank Transfer! Payment Reference: ${res.paymentReference || 'Generated'}`,
        { duration: 6000 }
      );
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to mark for bank transfer'),
  });

  if (error) {
    return (
      <DashboardShell>
        <div className="p-20 text-center">
          <p className="text-red-500 font-medium">Failed to load data</p>
          <p className="text-sm text-slate-500 mt-1">{(error as any)?.message || 'Please try again'}</p>
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title="Deposit Protection" subtitle="Manage government-approved tenancy deposit protection and DPS transfers">
      <div className="page-container section-gap">
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <StatCard label="Total Protections" value={stats.total ?? 0} icon={<ShieldCheck className="w-4 h-4" />} />
            <StatCard label="Protected" value={stats.protected ?? 0} icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />} />
            <StatCard label="Released" value={stats.released ?? 0} icon={<Banknote className="w-4 h-4" />} />
            <StatCard label="Disputed" value={stats.disputed ?? 0} icon={<ShieldCheck className="w-4 h-4 text-rose-500" />} />
            <StatCard label="Total Amount" value={`£${Number(stats.total_protected_amount ?? 0).toLocaleString()}`} icon={<Banknote className="w-4 h-4" />} />
          </div>
        )}

        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'awaiting_payment', label: 'Awaiting Payment' },
                { value: 'awaiting_bank_transfer', label: 'Awaiting Bank Transfer' },
                { value: 'protected', label: 'Protected' },
                { value: 'released', label: 'Released' },
                { value: 'disputed', label: 'Disputed' },
              ]}
            />
          </div>
          {isAgency && (
            <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setProtectForm({ scheme: 'dps' }); setProtectOpen(true); }}>
              Protect Deposit
            </Button>
          )}
        </div>

        {isLoading ? (
          <Spinner />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="w-6 h-6" />}
            title="No deposit protections"
            description="Protect a tenancy deposit to ensure compliance with UK custodial schemes (DPS, TDS, MyDeposits)."
          />
        ) : (
          <div className="space-y-3">
            {items.map((d: any) => {
              const statusCfg = STATUS_CONFIG[d.status] || { color: 'slate', label: d.status };
              return (
                <div key={d.id} className="card flex items-center justify-between p-4 flex-wrap gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center flex-shrink-0">
                      <User className="w-5 h-5 text-teal-600" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900">{d.tenant_name || d.tenantName || 'Tenant'}</span>
                        <Badge color={statusCfg.color}>{statusCfg.label}</Badge>
                        {d.depositReference && (
                          <span className="text-xs font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                            DPS #{d.depositReference}
                          </span>
                        )}
                        {d.paymentReference && (
                          <span className="text-xs font-mono bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200">
                            PayRef: {d.paymentReference}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        <Building2 className="w-3 h-3 inline mr-1 text-slate-400" />
                        {d.property_address || d.propertyAddress || [d.addressLine1, d.city, d.postcode].filter(Boolean).join(', ') || 'Property N/A'}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        <Banknote className="w-3 h-3 inline mr-1 text-slate-400" />
                        £{Number(d.amount ?? d.depositAmount ?? 0).toLocaleString()} &middot;{' '}
                        {SCHEME_LABELS[d.scheme] || d.scheme?.toUpperCase()} &middot;{' '}
                        <Calendar className="w-3 h-3 inline mr-1 text-slate-400" />
                        {new Date(d.protected_at || d.protectedAt || d.created_at || d.createdAt).toLocaleDateString('en-GB')}
                      </div>
                    </div>
                  </div>

                  {isAgency && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button variant="secondary" size="sm" onClick={() => setDetailId(d.id)}>
                        View
                      </Button>

                      {d.status === 'awaiting_payment' && d.scheme === 'dps' && (
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                          onClick={() => {
                            setBankTransferOpen(d);
                            setAllocationRef(`NR-${d.tenancyId?.slice(0, 8) || 'BATCH'}`.toUpperCase());
                          }}
                        >
                          Mark for Bank Transfer
                        </Button>
                      )}

                      {d.status === 'protected' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setReleaseOpen(d.id);
                            setReleaseAmount('');
                          }}
                        >
                          Release
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {data && data.total > 20 && (
          <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />
        )}
      </div>

      {/* Protect Modal */}
      <Modal open={protectOpen} onClose={() => setProtectOpen(false)} title="Protect a Tenancy Deposit" size="md">
        <div className="space-y-4">
          <Input
            label="Tenancy ID"
            value={protectForm.tenancyId || ''}
            onChange={e => setProtectForm({ ...protectForm, tenancyId: e.target.value })}
            placeholder="UUID of active tenancy"
            required
          />
          <Select
            label="Government Scheme"
            value={protectForm.scheme || 'dps'}
            onChange={e => setProtectForm({ ...protectForm, scheme: e.target.value })}
            options={[
              { value: 'dps', label: 'Deposit Protection Service (DPS Custodial)' },
              { value: 'tds', label: 'Tenancy Deposit Scheme (TDS)' },
              { value: 'mydeposits', label: 'MyDeposits' },
            ]}
          />
          <Alert variant="info">
            When protecting via DPS, the tenancy details, property address, and primary tenant will be submitted to the DPS External API automatically.
          </Alert>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setProtectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => protectMut.mutate()}
              loading={protectMut.isPending}
              disabled={!protectForm.tenancyId}
            >
              Protect
            </Button>
          </div>
        </div>
      </Modal>

      {/* Mark for Bank Transfer Modal */}
      <Modal
        open={!!bankTransferOpen}
        onClose={() => setBankTransferOpen(null)}
        title="Mark Deposit for DPS Bank Transfer"
        size="md"
      >
        {bankTransferOpen && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Registering this deposit for bank transfer will notify DPS and generate a unique payment reference for your agency&apos;s bulk transfer.
            </p>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs space-y-1">
              <div><span className="font-semibold text-slate-700">DPS Deposit ID:</span> {bankTransferOpen.depositReference || 'Pending'}</div>
              <div><span className="font-semibold text-slate-700">Amount:</span> £{Number(bankTransferOpen.amount || 0).toLocaleString()}</div>
              <div><span className="font-semibold text-slate-700">Property:</span> {bankTransferOpen.property_address || [bankTransferOpen.addressLine1, bankTransferOpen.city].filter(Boolean).join(', ') || 'N/A'}</div>
            </div>
            <Input
              label="Allocation Reference (Max 18 chars)"
              value={allocationRef}
              onChange={e => setAllocationRef(e.target.value.toUpperCase().slice(0, 18))}
              placeholder="e.g. BATCH-2026-03"
              hint="Your internal reference to match bank statements against DPS batch"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setBankTransferOpen(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => bankTransferMut.mutate()}
                loading={bankTransferMut.isPending}
              >
                Confirm Bank Transfer Request
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Release Modal */}
      <Modal open={!!releaseOpen} onClose={() => setReleaseOpen(null)} title="Release Deposit" size="sm">
        <div className="space-y-4">
          <Input
            label="Release Amount (optional)"
            type="number"
            value={releaseAmount}
            onChange={e => setReleaseAmount(e.target.value)}
            placeholder="Leave blank for full amount"
          />
          <Alert variant="warning">
            Releasing a deposit is irreversible. Ensure all agreed deductions or full repayment terms are agreed with the tenant before confirming.
          </Alert>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setReleaseOpen(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => releaseMut.mutate()}
              loading={releaseMut.isPending}
            >
              Release
            </Button>
          </div>
        </div>
      </Modal>

      {/* Details Modal */}
      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Deposit Protection Details" size="md">
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="col-span-2">
                <span className="text-xs text-slate-500 block">Tenant</span>
                <span className="font-medium text-slate-900">{detail.tenant_name || detail.tenantName || 'N/A'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-xs text-slate-500 block">Property</span>
                <span className="text-slate-800">{detail.property_address || detail.propertyAddress || [detail.addressLine1, detail.city, detail.postcode].filter(Boolean).join(', ') || 'N/A'}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Deposit Amount</span>
                <span className="font-semibold text-slate-900">£{Number(detail.amount ?? detail.depositAmount ?? 0).toLocaleString()}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Scheme</span>
                <span className="text-slate-800">{SCHEME_LABELS[detail.scheme] || detail.scheme?.toUpperCase() || 'N/A'}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Status</span>
                <div className="mt-0.5">
                  <Badge color={(STATUS_CONFIG[detail.status] || { color: 'slate' }).color}>
                    {(STATUS_CONFIG[detail.status] || { label: detail.status }).label}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Registered Date</span>
                <span className="text-slate-800">{new Date(detail.protected_at || detail.protectedAt || detail.created_at || detail.createdAt).toLocaleDateString('en-GB')}</span>
              </div>

              {detail.depositReference && (
                <div className="col-span-2 bg-slate-50 p-2.5 rounded border border-slate-200">
                  <span className="text-xs text-slate-500 block font-mono">DPS Deposit ID</span>
                  <span className="text-sm font-mono font-bold text-slate-900">{detail.depositReference}</span>
                </div>
              )}

              {detail.paymentReference && (
                <div className="col-span-2 bg-blue-50 p-2.5 rounded border border-blue-200">
                  <span className="text-xs text-blue-700 block font-semibold">DPS Bank Transfer Payment Reference</span>
                  <span className="text-base font-mono font-bold text-blue-900">{detail.paymentReference}</span>
                  <p className="text-xs text-blue-600 mt-1">
                    Include this reference in your bank payment reference field when transferring funds to DPS.
                  </p>
                </div>
              )}

              {detail.certificateUrl && (
                <div className="col-span-2">
                  <span className="text-xs text-slate-500 block">Certificate</span>
                  <a
                    href={detail.certificateUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-teal-600 inline-flex items-center gap-1 hover:underline"
                  >
                    View Official Certificate <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              {detail.status === 'awaiting_payment' && detail.scheme === 'dps' && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setBankTransferOpen(detail);
                    setAllocationRef(`NR-${detail.tenancyId?.slice(0, 8) || 'BATCH'}`.toUpperCase());
                  }}
                >
                  Mark for Bank Transfer
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setDetailId(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
