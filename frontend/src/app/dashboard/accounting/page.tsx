'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calculator, Plus, FileText, AlertCircle, TrendingDown, TrendingUp,
  Eye,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Modal, Input, Select, QueryBoundary, CardSkeleton, TableSkeleton } from '@/components/ui/index';
import { getClientLedgers, getLedgerEntries, getInvoices, getAgedDebtor, getAccountingStats, createInvoice } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function AccountingPage() {
  const [tab, setTab] = useState<'ledgers' | 'invoices' | 'aged'>('ledgers');
  const [createOpen, setCreateOpen] = useState(false);
  const [ledgerClientId, setLedgerClientId] = useState('');
  const [invDescription, setInvDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [invType, setInvType] = useState('management');
  const [viewLedger, setViewLedger] = useState<any>(null);
  const qc = useQueryClient();

  const statsQuery = useQuery({
    queryKey: ['accounting-stats'],
    queryFn: getAccountingStats,
    staleTime: 60_000,
  });

  const ledgersQuery = useQuery({
    queryKey: ['client-ledgers'],
    queryFn: () => getClientLedgers({ limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'ledgers',
  });

  const invoicesQuery = useQuery({
    queryKey: ['client-invoices'],
    queryFn: () => getInvoices({ limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'invoices',
  });

  const agedDebtorQuery = useQuery({
    queryKey: ['aged-debtor'],
    queryFn: getAgedDebtor,
    staleTime: 60_000,
    enabled: tab === 'aged',
  });

  const modalLedgersQuery = useQuery({
    queryKey: ['client-ledgers-modal'],
    queryFn: () => getClientLedgers({ limit: 200 }),
    staleTime: 30_000,
    enabled: createOpen,
  });

  const entriesQuery = useQuery({
    queryKey: ['ledger-entries', viewLedger?.id],
    queryFn: () => getLedgerEntries(viewLedger.id, { limit: 100 }),
    enabled: !!viewLedger,
  });

  return (
    <DashboardShell title="Client Accounting" subtitle="Ledgers, invoices, and aged debtor tracking">
      <div className="page-container section-gap">

        {/* Stats */}
        <div className="stat-grid">
          <QueryBoundary
            query={statsQuery}
            loadingFallback={<CardSkeleton count={4} />}
          >
            {(stats: any) => (
              <>
                <div className="card p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                      <Calculator className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="stat-value">{stats?.totalLedgers ?? 0}</p>
                      <p className="stat-label">Ledgers</p>
                    </div>
                  </div>
                </div>
                <div className="card p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <p className="stat-value">£{(stats?.totalIncome ?? 0).toLocaleString()}</p>
                      <p className="stat-label">Income (MTD)</p>
                    </div>
                  </div>
                </div>
                <div className="card p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                      <TrendingDown className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                      <p className="stat-value">£{(stats?.totalExpenses ?? 0).toLocaleString()}</p>
                      <p className="stat-label">Expenses (MTD)</p>
                    </div>
                  </div>
                </div>
                <div className="card p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                      <AlertCircle className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                      <p className="stat-value">£{(stats?.totalOwed ?? 0).toLocaleString()}</p>
                      <p className="stat-label">Outstanding</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </QueryBoundary>
        </div>

        <div className="flex justify-end">
          <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>
            New Invoice
          </Button>
        </div>

        <Tabs
          tabs={[
            { key: 'ledgers', label: 'Client Ledgers' },
            { key: 'invoices', label: 'Invoices' },
            { key: 'aged', label: 'Aged Debtor' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Ledgers tab */}
        {tab === 'ledgers' && (
          <div className="section-gap">
            <QueryBoundary
              query={ledgersQuery}
              loadingFallback={<CardSkeleton count={3} />}
              isEmpty={(data: any) => !data?.ledgers?.length}
              emptyFallback={
                <EmptyState icon={<Calculator className="w-6 h-6" />} title="No ledgers" description="Client ledgers are created automatically when tenancies are set up" />
              }
            >
              {(data: any) => (
                <div className="space-y-3">
                  {(data.ledgers).map((ledger: any) => (
                    <div key={ledger.id} className="card p-4 hover:shadow-md transition-all">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-[rgb(var(--text-primary))] text-sm">{ledger.clientName}</p>
                          <p className="text-xs text-[rgb(var(--text-secondary))] mt-1">{ledger.propertyAddress}</p>
                        </div>
                        <div className="flex items-center gap-4 shrink-0">
                          <div className="text-right">
                            <p className="text-xs text-[rgb(var(--text-secondary))]">Balance</p>
                            <p className={`text-sm font-bold ${ledger.balance >= 0 ? 'text-[rgb(var(--success))]' : 'text-[rgb(var(--danger))]'}`}>
                              £{Math.abs(ledger.balance).toLocaleString()}
                            </p>
                          </div>
                          <Button variant="ghost" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />} onClick={() => setViewLedger(ledger)}>View</Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </QueryBoundary>
          </div>
        )}

        {/* Invoices tab */}
        {tab === 'invoices' && (
          <div className="section-gap">
            <QueryBoundary
              query={invoicesQuery}
              loadingFallback={<CardSkeleton count={3} />}
              isEmpty={(data: any) => !data?.invoices?.length}
              emptyFallback={
                <EmptyState icon={<FileText className="w-6 h-6" />} title="No invoices" description="Create invoices for management fees, lettings, and services" />
              }
            >
              {(data: any) => (
                <div className="space-y-3">
                  {(data.invoices).map((inv: any) => (
                    <div key={inv.id} className="card p-4 hover:shadow-md transition-all">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-[rgb(var(--text-primary))] text-sm">{inv.invoiceNumber}</p>
                            <Badge color={inv.status === 'paid' ? 'green' : inv.status === 'overdue' ? 'red' : 'amber'}>{inv.status}</Badge>
                          </div>
                          <p className="text-xs text-[rgb(var(--text-secondary))] mt-1">{inv.clientName} · {inv.description}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-[rgb(var(--text-primary))]">£{inv.amount.toLocaleString()}</p>
                          <p className="text-xs text-[rgb(var(--text-faint))]">{inv.dueDate}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </QueryBoundary>
          </div>
        )}

        {/* Aged debtor tab */}
        {tab === 'aged' && (
          <div className="card p-6">
            <h3 className="font-bold text-[rgb(var(--text-primary))] mb-4">Aged Debtor Report</h3>
            <QueryBoundary
              query={agedDebtorQuery}
              loadingFallback={<TableSkeleton rows={3} cols={6} />}
              isEmpty={(data: any) => !data?.rows?.length}
              emptyFallback={
                <EmptyState title="No aged debtors" description="All clients are fully paid up" />
              }
            >
              {(data: any) => (
                <div className="overflow-x-auto table-scroll-mobile">
                  <table className="table w-full">
                    <thead>
                      <tr>
                        <th>Client</th>
                        <th className="text-right">Current</th>
                        <th className="text-right">30 Days</th>
                        <th className="text-right">60 Days</th>
                        <th className="text-right">90+ Days</th>
                        <th className="text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.rows).map((row: any) => (
                        <tr key={row.clientId}>
                          <td className="font-medium text-[rgb(var(--text-primary))]">{row.clientName ?? row.clientId}</td>
                          <td className="text-right">£{Number(row.current ?? 0).toLocaleString()}</td>
                          <td className="text-right">£{Number(row.days30 ?? 0).toLocaleString()}</td>
                          <td className="text-right">£{Number(row.days60 ?? 0).toLocaleString()}</td>
                          <td className="text-right text-[rgb(var(--danger))] font-medium">£{Number(row.days90 ?? 0).toLocaleString()}</td>
                          <td className="text-right font-bold">£{Number(row.total ?? 0).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </QueryBoundary>
          </div>
        )}

        {/* Create invoice modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Invoice" size="md">
          <div className="space-y-4">
            <Select
              label="Client"
              placeholder="Select client"
              value={ledgerClientId}
              onChange={(e) => setLedgerClientId(e.target.value)}
              options={(modalLedgersQuery.data?.ledgers ?? []).map((l: any) => ({ value: l.clientId, label: l.clientName }))}
            />
            <Input label="Description" placeholder="Invoice description" value={invDescription} onChange={(e) => setInvDescription(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Amount (£)" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} />
              <Input label="Due Date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <Select label="Type" value={invType} onChange={(e) => setInvType(e.target.value)} options={[
              { value: 'management', label: 'Management Fee' },
              { value: 'letting', label: 'Letting Fee' },
              { value: 'sales', label: 'Sales Commission' },
              { value: 'other', label: 'Other' },
            ]} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => {
                const amt = parseFloat(amount);
                if (!ledgerClientId) return toast.error('Select a client');
                if (!amt || amt <= 0) return toast.error('Enter a valid amount');
                const ledger = (modalLedgersQuery.data?.ledgers ?? []).find((l: any) => l.clientId === ledgerClientId);
                const vatRate = 0.2;
                const data = {
                  agencyId: ledger?.agencyId || '',
                  clientId: ledgerClientId,
                  propertyId: ledger?.propertyId || undefined,
                  tenancyId: ledger?.tenancyId || undefined,
                  lineItems: [{ description: invDescription || `${invType} fee`, quantity: 1, unitPrice: amt, amount: amt }],
                  subtotal: amt,
                  vatAmount: +(amt * vatRate).toFixed(2),
                  vatRate,
                  total: +(amt * (1 + vatRate)).toFixed(2),
                  currency: ledger?.currency || 'GBP',
                  dueAt: dueDate || undefined,
                  notes: `${invType} fee`,
                };
                createInvoice(data).then(() => { toast.success('Invoice created'); setCreateOpen(false); qc.invalidateQueries({ queryKey: ['client-invoices'] }); qc.invalidateQueries({ queryKey: ['client-ledgers'] }); qc.invalidateQueries({ queryKey: ['accounting-stats'] }); }).catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
              }}>Create</Button>
            </div>
          </div>
        </Modal>

        {/* Ledger entries modal */}
        <Modal open={!!viewLedger} onClose={() => setViewLedger(null)} title={viewLedger?.clientName || 'Ledger'} size="lg">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-[rgb(var(--text-secondary))]">{viewLedger?.propertyAddress}</p>
                <p className={`text-lg font-bold ${Number(viewLedger?.balance) >= 0 ? 'text-[rgb(var(--success))]' : 'text-[rgb(var(--danger))]'}`}>
                  £{Math.abs(Number(viewLedger?.balance) ?? 0).toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[rgb(var(--text-secondary))]">Available</p>
                <p className="font-semibold">£{Math.abs(Number(viewLedger?.availableBalance) ?? 0).toLocaleString()}</p>
              </div>
            </div>
            <QueryBoundary
              query={entriesQuery}
              loadingFallback={<TableSkeleton rows={4} cols={4} />}
              isEmpty={(data: any) => !data?.entries?.length}
              emptyFallback={<EmptyState title="No transactions" description="No ledger entries recorded for this client" />}
            >
              {(data: any) => (
                <div className="overflow-x-auto table-scroll-mobile">
                  <table className="table w-full">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Category</th>
                        <th>Description</th>
                        <th className="text-right">Amount</th>
                        <th className="text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.entries).map((e: any) => (
                        <tr key={e.id}>
                          <td className="text-xs">{new Date(e.createdAt).toLocaleDateString()}</td>
                          <td className="capitalize">{e.type}</td>
                          <td className="text-xs text-[rgb(var(--text-secondary))]">{e.category}</td>
                          <td className="text-xs text-[rgb(var(--text-secondary))]">{e.description || e.reference || '—'}</td>
                          <td className={`text-right ${e.type === 'credit' ? 'text-[rgb(var(--success))]' : 'text-[rgb(var(--danger))]'}`}>£{Math.abs(Number(e.amount)).toLocaleString()}</td>
                          <td className="text-right">£{Number(e.balanceAfter).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </QueryBoundary>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
