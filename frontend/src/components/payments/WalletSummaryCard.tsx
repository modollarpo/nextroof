'use client';
import { ArrowDownLeft, ArrowUpRight, Send } from 'lucide-react';

interface WalletSummaryCardProps {
  wallet: {
    id: string;
    balance: number;
    currency: string;
    pendingIn?: number;
    pendingOut?: number;
  };
  onTopUp?: () => void;
  onSend?: () => void;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  GBP: '£', NGN: '₦', GHS: '₵', KES: 'KSh', ZAR: 'R', USD: '$',
};

export function WalletSummaryCard({ wallet, onTopUp, onSend }: WalletSummaryCardProps) {
  const sym = CURRENCY_SYMBOLS[wallet.currency] ?? wallet.currency;

  return (
    <div className="card-gradient p-5 text-white">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs text-white/60 font-medium mb-1">Available balance</p>
          <p className="text-3xl font-bold tabular-nums font-mono leading-none">
            {sym}{Number(wallet.balance).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <span className="inline-flex mt-2 text-xs font-semibold px-2 py-0.5 bg-white/15 rounded-full">
            {wallet.currency}
          </span>
        </div>
        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
          <svg className="w-5 h-5 text-white/80" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
          </svg>
        </div>
      </div>

      {(wallet.pendingIn !== undefined || wallet.pendingOut !== undefined) && (
        <div className="grid grid-cols-2 gap-3 mb-4">
          {wallet.pendingIn !== undefined && (
            <div className="bg-white/10 rounded-xl px-3 py-2">
              <div className="flex items-center gap-1 mb-0.5">
                <ArrowDownLeft className="w-3 h-3 text-emerald-300" />
                <span className="text-xs text-white/60">Pending in</span>
              </div>
              <p className="text-sm font-bold tabular-nums">{sym}{Number(wallet.pendingIn).toLocaleString()}</p>
            </div>
          )}
          {wallet.pendingOut !== undefined && (
            <div className="bg-white/10 rounded-xl px-3 py-2">
              <div className="flex items-center gap-1 mb-0.5">
                <ArrowUpRight className="w-3 h-3 text-red-300" />
                <span className="text-xs text-white/60">Pending out</span>
              </div>
              <p className="text-sm font-bold tabular-nums">{sym}{Number(wallet.pendingOut).toLocaleString()}</p>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2">
        {onTopUp && (
          <button onClick={onTopUp}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white/15 hover:bg-white/25 rounded-xl text-sm font-semibold text-white transition-colors">
            <ArrowDownLeft className="w-4 h-4" />Top up
          </button>
        )}
        {onSend && (
          <button onClick={onSend}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white/15 hover:bg-white/25 rounded-xl text-sm font-semibold text-white transition-colors">
            <Send className="w-4 h-4" />Send
          </button>
        )}
      </div>
    </div>
  );
}
