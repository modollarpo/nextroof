'use client';

// ============================================================
// src/app/dashboard/wallet/page.tsx
// ============================================================
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, ArrowUpRight, ArrowDownLeft, PlusCircle, X, Loader2 } from 'lucide-react';
import { getMyWallet, getTransactions, initiateTopup, transfer } from '@/lib/api/index';
import { DashboardShell } from '@/components/layout/Sidebar';
import { CURRENCY_SYMBOLS } from '@/lib/currency';
import { toast } from 'react-hot-toast';

const REGION_PSPS: Record<string, { value: string; label: string }[]> = {
  GB: [
    { value: 'stripe', label: 'Debit / credit card (Stripe)' },
    { value: 'paypal', label: 'PayPal' },
  ],
  NG: [{ value: 'paystack', label: 'Paystack' }],
  GH: [{ value: 'flutterwave', label: 'Flutterwave' }],
  KE: [{ value: 'flutterwave', label: 'Flutterwave' }],
  ZA: [{ value: 'flutterwave', label: 'Flutterwave' }],
  AE: [{ value: 'flutterwave', label: 'Flutterwave' }],
};

function getRegionCode(): string {
  try {
    return (typeof window !== 'undefined' && window.localStorage.getItem('nr:region')) || 'GB';
  } catch {
    return 'GB';
  }
}

function money(symbol: string, amount: number) {
  return `${symbol}${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function TxRow({ tx }: { tx: any }) {
  const isCredit = tx.type === 'topup' || tx.type === 'transfer_in' || tx.type === 'rent_payment';
  const status = tx.status === 'settled' || tx.status === 'completed' ? 'completed' : tx.status;
  const symbol = CURRENCY_SYMBOLS[tx.currency] ?? tx.currency;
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
        {isCredit ? '+' : '-'}{money(symbol, Number(tx.amount))}
      </td>
      <td>
        <span className={`badge ${status === 'completed' ? 'badge-green' : status === 'failed' ? 'badge-red' : 'badge-amber'}`}>
          {status}
        </span>
      </td>
    </tr>
  );
}

export default function WalletPage() {
  const qc = useQueryClient();
  const [topupOpen, setTopupOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [psp, setPsp] = useState('');
  const [send, setSend] = useState({ toWalletId: '', amount: '', description: '' });

  const regionCode = getRegionCode();
  const psps = REGION_PSPS[regionCode] ?? REGION_PSPS.GB;

  const { data: wallet, isLoading: walletLoading } = useQuery({ queryKey: ['wallet'], queryFn: getMyWallet });
  const { data: txData, isLoading: txLoading } = useQuery({
    queryKey: ['transactions', wallet?.id],
    queryFn: () => getTransactions(wallet!.id),
    enabled: !!wallet?.id,
  });

  const addFunds = useMutation({
    mutationFn: () => initiateTopup(wallet!.id, parseFloat(amount), psp, wallet.currency, regionCode),
    onSuccess: (r: any) => {
      setTopupOpen(false);
      setAmount('');
      qc.invalidateQueries({ queryKey: ['wallet'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      if (r?.checkoutUrl) {
        toast.success('Opening secure payment page…');
        window.location.href = r.checkoutUrl;
      } else {
        toast.success(`Top-up initiated — reference ${r?.reference ?? ''}`);
      }
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Could not start top-up'),
  });

  const sendFunds = useMutation({
    mutationFn: () => transfer({
      toWalletId: send.toWalletId.trim(),
      amount: parseFloat(send.amount),
      currency: wallet.currency,
      description: send.description,
    }),
    onSuccess: () => {
      setSendOpen(false);
      setSend({ toWalletId: '', amount: '', description: '' });
      qc.invalidateQueries({ queryKey: ['wallet'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Transfer completed');
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Transfer failed'),
  });

  const symbol = CURRENCY_SYMBOLS[wallet?.currency ?? 'GBP'] ?? wallet?.currency ?? 'GBP';
  const txList = txData?.data ?? txData?.results ?? [];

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
              {money(symbol, Number(wallet?.balance ?? 0))}
            </p>
          )}
          {Number(wallet?.pending ?? 0) > 0 && (
            <p className="text-blue-200 text-sm mt-2">
              + {money(symbol, Number(wallet.pending))} pending
            </p>
          )}
          <div className="flex gap-3 mt-5">
            <button
              onClick={() => { setPsp(psps[0]?.value ?? 'stripe'); setTopupOpen(true); }}
              className="flex items-center gap-2 bg-white text-blue-700 rounded-xl px-4 py-2 text-sm font-semibold hover:bg-blue-50 transition-colors"
            >
              <PlusCircle className="w-4 h-4" /> Add funds
            </button>
            <button
              onClick={() => setSendOpen(true)}
              className="flex items-center gap-2 bg-white/15 text-white rounded-xl px-4 py-2 text-sm font-semibold hover:bg-white/25 transition-colors"
            >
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
                ) : txList.length ? (
                  txList.map((tx: any) => <TxRow key={tx.id} tx={tx} />)
                ) : (
                  <tr><td colSpan={3} className="text-center text-slate-500 py-10">No transactions yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── Add funds modal ── */}
      {topupOpen && wallet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setTopupOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 max-w-md w-full" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-900">Add funds</h2>
              <button onClick={() => setTopupOpen(false)} className="text-slate-500 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Amount ({wallet.currency})</label>
                <input type="number" min="1" step="0.01" value={amount} onChange={e => setAmount(e.target.value)}
                  placeholder="0.00" className="input w-full font-mono" autoFocus />
              </div>
              <div>
                <label className="label">Payment method</label>
                <select value={psp} onChange={e => setPsp(e.target.value)} className="select w-full">
                  {psps.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
              <button
                onClick={() => {
                  const amt = parseFloat(amount);
                  if (!amt || amt <= 0) return toast.error('Enter a valid amount');
                  addFunds.mutate();
                }}
                disabled={addFunds.isPending}
                className="btn-teal w-full gap-2"
              >
                {addFunds.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {addFunds.isPending ? 'Starting…' : 'Continue to payment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Send modal ── */}
      {sendOpen && wallet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSendOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 max-w-md w-full" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-900">Send funds</h2>
              <button onClick={() => setSendOpen(false)} className="text-slate-500 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Recipient wallet ID</label>
                <input value={send.toWalletId} onChange={e => setSend(s => ({ ...s, toWalletId: e.target.value }))}
                  placeholder="00000000-0000-0000-0000-000000000000" className="input w-full font-mono text-sm" />
              </div>
              <div>
                <label className="label">Amount ({wallet.currency})</label>
                <input type="number" min="0.01" step="0.01" value={send.amount} onChange={e => setSend(s => ({ ...s, amount: e.target.value }))}
                  placeholder="0.00" className="input w-full font-mono" />
              </div>
              <div>
                <label className="label">Description (optional)</label>
                <input value={send.description} onChange={e => setSend(s => ({ ...s, description: e.target.value }))}
                  placeholder="e.g. Rent for May" className="input w-full" />
              </div>
              <button
                onClick={() => {
                  const amt = parseFloat(send.amount);
                  if (!send.toWalletId.trim()) return toast.error('Enter the recipient wallet ID');
                  if (!amt || amt <= 0) return toast.error('Enter a valid amount');
                  if (amt > Number(wallet.balance)) return toast.error('Insufficient wallet balance');
                  sendFunds.mutate();
                }}
                disabled={sendFunds.isPending}
                className="btn-teal w-full gap-2"
              >
                {sendFunds.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUpRight className="w-4 h-4" />}
                {sendFunds.isPending ? 'Sending…' : 'Send'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
