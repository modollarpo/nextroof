'use client';

// ============================================================
// src/app/dashboard/wallet/page.tsx
// ============================================================
import { useQuery } from '@tanstack/react-query';
import { CreditCard, ArrowUpRight, ArrowDownLeft, PlusCircle } from 'lucide-react';
import { getMyWallet, getTransactions } from '@/lib/api/index';
import { DashboardShell } from '@/components/layout/Sidebar';


function TxRow({ tx }: { tx: any }) {
  const isCredit = tx.type === 'topup' || tx.type === 'transfer_in' || tx.type === 'rent_payment';
  return (
    <tr>
      <td>
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isCredit ? 'bg-green-50' : 'bg-red-50'}`}>
            {isCredit ? <ArrowDownLeft className="w-4 h-4 text-green-600" /> : <ArrowUpRight className="w-4 h-4 text-red-500" />}
          </div>
          <div>
            <p className="text-sm font-medium text-slate-900">{tx.description}</p>
            <p className="text-xs text-slate-500">{new Date(tx.createdAt).toLocaleDateString('en-GB')}</p>
          </div>
        </div>
      </td>
      <td className={`text-sm font-semibold tabular-nums ${isCredit ? 'text-green-700' : 'text-slate-900'}`}>
        {isCredit ? '+' : '-'}{tx.currency} {Number(tx.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
      </td>
      <td>
        <span className={`badge ${tx.status === 'completed' ? 'badge-green' : tx.status === 'failed' ? 'badge-red' : 'badge-amber'}`}>
          {tx.status}
        </span>
      </td>
    </tr>
  );
}

export default function WalletPage() {
  const { data: wallet, isLoading: walletLoading } = useQuery({ queryKey: ['wallet'], queryFn: getMyWallet });
  const { data: txData, isLoading: txLoading } = useQuery({
    queryKey: ['transactions', wallet?.id],
    queryFn: () => getTransactions(wallet!.id),
    enabled: !!wallet?.id,
  });

  return (
    <DashboardShell title="Wallet">
      <div className="page-container space-y-6">
        {/* Balance card */}
        <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 text-white p-6 shadow-lg">
          <p className="text-blue-200 text-sm mb-1">Available Balance</p>
          {walletLoading ? (
            <div className="h-10 w-40 bg-white/20 rounded-lg animate-pulse" />
          ) : (
            <p className="text-4xl font-bold tabular-nums">
              {wallet?.currency} {Number(wallet?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </p>
          )}
          {wallet?.pending > 0 && (
            <p className="text-blue-200 text-sm mt-2">
              + {wallet.currency} {Number(wallet.pending).toLocaleString(undefined, { minimumFractionDigits: 2 })} pending
            </p>
          )}
          <div className="flex gap-3 mt-5">
            <button className="flex items-center gap-2 bg-white text-blue-700 rounded-xl px-4 py-2 text-sm font-semibold hover:bg-blue-50 transition-colors">
              <PlusCircle className="w-4 h-4" /> Add funds
            </button>
            <button className="flex items-center gap-2 bg-white/15 text-white rounded-xl px-4 py-2 text-sm font-semibold hover:bg-white/25 transition-colors">
              <ArrowUpRight className="w-4 h-4" /> Send
            </button>
          </div>
        </div>

        {/* Transactions */}
        <div className="card">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2>Recent Transactions</h2>
          </div>
          <div className="table-container border-0">
            <table className="table">
              <thead><tr><th>Transaction</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {txLoading ? (
                  [...Array(5)].map((_, i) => (
                    <tr key={i}><td colSpan={3}><div className="skeleton h-10 rounded mx-2 my-1" /></td></tr>
                  ))
                ) : txData?.results?.length ? (
                  txData.results.map((tx: any) => <TxRow key={tx.id} tx={tx} />)
                ) : (
                  <tr><td colSpan={3} className="text-center text-slate-400 py-10">No transactions yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

