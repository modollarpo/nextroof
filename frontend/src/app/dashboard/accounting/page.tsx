'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calculator, Plus, FileText, AlertCircle, TrendingDown, TrendingUp,
  Eye,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Modal, Input, Select, QueryBoundary, CardSkeleton, TableSkeleton } from '@/components/ui/index';
import { getClientLedgers, getInvoices, getAgedDebtor, getAccountingStats, createInvoice } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function AccountingPage() {
  const [tab, setTab] = useState<'ledgers' | 'invoices' | 'aged'>('ledgers');
  const [createOpen, setCreateOpen] = useState(false);
  const [clientName, setClientName] = useState('');
  const [invDescription, setInvDescription] = useState('');
  const [amount, setAmount] = useState('');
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
                          <Button variant="ghost" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>View</Button>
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
                          <td className="font-medium text-[rgb(var(--text-primary))]">{row.clientName}</td>
                          <td className="text-right">£{row.current.toLocaleString()}</td>
                          <td className="text-right">£{row.days30.toLocaleString()}</td>
                          <td className="text-right">£{row.days60.toLocaleString()}</td>
                          <td className="text-right text-[rgb(var(--danger))] font-medium">£{row.days90.toLocaleString()}</td>
                          <td className="text-right font-bold">£{row.total.toLocaleString()}</td>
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
            <Input label="Client" placeholder="Client name or ID" value={clientName} onChange={(e) => setClientName(e.target.value)} />
            <Input label="Description" placeholder="Invoice description" value={invDescription} onChange={(e) => setInvDescription(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Amount (£)" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} />
              <Input label="Due Date" type="date" />
            </div>
            <Select label="Type" options={[
              { value: 'management', label: 'Management Fee' },
              { value: 'letting', label: 'Letting Fee' },
              { value: 'sales', label: 'Sales Commission' },
              { value: 'other', label: 'Other' },
            ]} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => {
                const data = { clientName, amount: parseFloat(amount), description: invDescription };
                createInvoice(data).then(() => { toast.success('Invoice created'); setCreateOpen(false); }).catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
              }}>Create</Button>
            </div>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
