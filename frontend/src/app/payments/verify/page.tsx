'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle, Clock, Wallet, ArrowLeft } from 'lucide-react';

function PaymentVerifyContent() {
  const params = useSearchParams();
  const reference = params.get('reference') ?? '';
  const status = params.get('status') ?? '';

  const state =
    status === 'success' ? { title: 'Payment successful', desc: 'Your wallet top-up has been received. Funds are being credited and will appear in your balance shortly.' }
    : status === 'cancelled' ? { title: 'Payment cancelled', desc: 'The payment was cancelled and no money has been taken. You can try again whenever you are ready.' }
    : { title: 'Payment processing', desc: 'We are confirming your payment. Funds will be credited to your wallet as soon as the provider confirms it.' };

  const Icon = status === 'success' ? CheckCircle2 : status === 'cancelled' ? XCircle : Clock;
  const tone = status === 'success' ? 'bg-green-50 text-green-600' : status === 'cancelled' ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600';

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex w-12 h-12 rounded-2xl bg-blue-100 items-center justify-center mb-4">
            <Wallet className="w-6 h-6 text-blue-600" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Wallet Top-Up</h1>
          <p className="text-slate-500 text-sm mt-2">NextRoof Payments</p>
        </div>
        <div className="card p-8 text-center">
          <div className={`inline-flex w-14 h-14 rounded-full ${tone} items-center justify-center mb-4`}>
            <Icon className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 mb-1">{state.title}</h2>
          <p className="text-sm text-slate-500 mb-5">{state.desc}</p>
          {reference && (
            <div className="mb-5 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">Reference</p>
              <p className="text-sm font-mono text-slate-900 mt-0.5">{reference}</p>
            </div>
          )}
          <div className="flex flex-col gap-2.5">
            <Link href="/dashboard/wallet" className="btn-primary w-full gap-2">
              <Wallet className="w-4 h-4" /> Back to Wallet
            </Link>
            <Link href="/dashboard/wallet" className="btn-secondary w-full gap-2">
              <ArrowLeft className="w-4 h-4" /> View transactions
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentVerifyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-100 flex items-center justify-center"><span className="spinner w-6 h-6" /></div>}>
      <PaymentVerifyContent />
    </Suspense>
  );
}
