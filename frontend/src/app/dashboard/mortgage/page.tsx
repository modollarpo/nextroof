'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calculator, Building, CheckCircle, Clock, AlertCircle, ChevronRight, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';

import { Badge, Spinner } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { formatCurrency, getUserCurrency, CURRENCY_SYMBOLS } from '@/lib/currency';
import { useAuthStore } from '@/stores/auth.store';

export default function MortgagePage() {
  const user = useAuthStore(s => s.user);
  const userCurrency = getUserCurrency(user?.regionCode, user?.preferences);
  const [tab, setTab] = useState<'affordability' | 'products' | 'dip'>('affordability');
  const [form, setForm] = useState({ annualIncome: 60000, otherIncome: 0, monthlyOutgoings: 800, depositAmount: 50000, propertyValue: 300000, termYears: 25 });
  const [affordResult, setAffordResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [dipForm, setDipForm] = useState({ lenderId: '', propertyValue: 300000, depositAmount: 50000, annualIncome: 60000, termYears: 25 });
  const [dipResult, setDipResult] = useState<any>(null);
  const [selectedLender, setSelectedLender] = useState<string>('');
  const [useVerifiedIncome, setUseVerifiedIncome] = useState(false);
  const [dipVerified, setDipVerified] = useState(false);

  const { data: verifiedPp, isLoading: ppLoading } = useQuery({
    queryKey: ['affordability-passport'],
    queryFn: async () => {
      try { const r = await (api as any).get('/open-banking/passport'); return r.data; }
      catch { return null; }
    },
    staleTime: 60_000,
  });
  const verifiedPassport: any = verifiedPp && verifiedPp.status === 'complete' ? verifiedPp : null;

  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ['mortgage-products', form.propertyValue, form.depositAmount],
    queryFn: () => api.get(`/mortgage/products?propertyValue=${form.propertyValue}&depositAmount=${form.depositAmount}&termYears=${form.termYears}`).then(r => r.data),
    staleTime: 3600_000,
    enabled: tab === 'products' && form.propertyValue > 0 && form.depositAmount > 0,
  });
  const mortgageProducts: any[] = Array.isArray(products) ? products : [];

  const runAffordability = async () => {
    setLoading(true);
    try {
      const payload = useVerifiedIncome
        ? { propertyValue: form.propertyValue, depositAmount: form.depositAmount, termYears: form.termYears, useVerifiedIncome: 'verified' }
        : form;
      const r = await api.post('/mortgage/affordability', payload);
      setAffordResult(r.data);
    } catch { toast.error('Calculation failed'); }
    finally { setLoading(false); }
  };

  const submitDip = async () => {
    if (!dipForm.lenderId) { toast.error('Select a lender'); return; }
    setLoading(true);
    try {
      const r = await api.post('/mortgage/dip', { ...dipForm, useVerifiedIncome: dipVerified });
      setDipResult(r.data);
      toast.success(dipVerified ? 'DIP submitted with verified income' : 'DIP submitted successfully');
    } catch { toast.error('DIP submission failed'); }
    finally { setLoading(false); }
  };

  const ltv = form.propertyValue > 0 ? ((form.propertyValue - form.depositAmount) / form.propertyValue * 100).toFixed(1) : '0';

  return (
    <DashboardShell title="Mortgage in a Box" subtitle="Affordability, product comparison and Decision in Principle">
      <div className="page-container max-w-5xl space-y-6">

        {/* Tabs */}
        <div className="tabs-scroll">
          {([['affordability','Affordability'],['products','Compare Products'],['dip','Apply for DIP']] as const).map(([k,l]) => (
            <button key={k} onClick={() => setTab(k)} className={tab === k ? 'tab-scroll-active' : 'tab-scroll'}>{l}</button>
          ))}
        </div>

        {/* Affordability */}
        {tab === 'affordability' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5 space-y-4">
              <h3 className="font-bold text-slate-900 mb-2">Your details</h3>
              {[
                { key:'annualIncome',    label:`Annual income (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`,      min:0 },
                { key:'otherIncome',     label:`Other income (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'}/yr)`,    min:0 },
                { key:'monthlyOutgoings',label:`Monthly outgoings (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`,  min:0 },
                { key:'propertyValue',   label:`Property value (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`,     min:0 },
                { key:'depositAmount',   label:`Deposit (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`,            min:0 },
                { key:'termYears',       label:'Mortgage term (years)',  min:5, max:40 },
              ].map(({ key, label, min, max }) => (
                <div key={key}>
                  <label className="label">{label}</label>
                  <input type="number" min={min} max={max} className="input w-full"
                    value={(form as any)[key]}
                    onChange={e => setForm(f => ({ ...f, [key]: parseFloat(e.target.value) || 0 }))} />
                </div>
              ))}
              {useVerifiedIncome ? (
                <div className="bg-teal-50 rounded-xl p-3 border border-teal-100">
                  <div className="flex items-center gap-2 text-teal-800">
                    <ShieldCheck className="w-4 h-4" />
                    <span className="text-sm font-bold">Verified Open Banking income</span>
                  </div>
                  <p className="text-xs text-teal-700 mt-1">
                    Using your affordability passport · Net £{verifiedPassport?.netMonthlyIncome?.toLocaleString() ?? '—'}/mo
                    · Code {verifiedPassport?.passportCode ?? '—'}
                  </p>
                </div>
              ) : (
                <div className="bg-slate-50 rounded-xl p-3 text-sm text-slate-600">
                  LTV: <strong>{ltv}%</strong> · Loan needed: <strong>{formatCurrency(Math.max(0, form.propertyValue - form.depositAmount), userCurrency)}</strong>
                </div>
              )}

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer hover:border-teal-300">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Use verified income</p>
                    <p className="text-xs text-slate-500">From your Open Banking passport ({ppLoading ? 'loading…' : verifiedPassport ? 'available' : 'connect bank on the Open Banking page'})</p>
                  </div>
                </div>
                <input type="checkbox" checked={useVerifiedIncome} disabled={!verifiedPassport || ppLoading}
                  onChange={e => setUseVerifiedIncome(e.target.checked)} className="w-4 h-4 accent-teal-600" />
              </label>
              <button onClick={runAffordability} disabled={loading} className="btn-teal w-full">
                {loading ? 'Calculating…' : useVerifiedIncome ? 'Check with Verified Income' : 'Check Affordability'}
              </button>
            </div>

            {affordResult ? (
              <div className="card p-5 space-y-3">
                <div className="flex items-center gap-3 mb-2">
                  {affordResult.isAffordable
                    ? <CheckCircle className="w-7 h-7 text-green-500" />
                    : <AlertCircle className="w-7 h-7 text-amber-500" />}
                  <div>
                    <p className="font-bold text-lg text-slate-900">{affordResult.verdict}</p>
                    <p className="text-xs text-slate-500">Based on standard lender criteria</p>
                    {affordResult.incomeSource === 'open-banking' && (
                      <span className="inline-flex items-center gap-1 mt-1 text-xs font-semibold text-teal-700 bg-teal-50 rounded-full px-2 py-0.5">
                        <ShieldCheck className="w-3 h-3" /> Verified income · Passport {affordResult.verifiedIncome?.passportCode}
                      </span>
                    )}
                  </div>
                </div>
                {[
['Max loan (4x income)',   formatCurrency(affordResult.maxLoan4x ?? 0, userCurrency)],
                   ['Max loan (4.5x income)', formatCurrency(affordResult.maxLoan4_5x ?? 0, userCurrency)],
                   ['Loan needed',            formatCurrency(affordResult.loanNeeded ?? 0, userCurrency)],
                   ['Monthly stress payment', formatCurrency(affordResult.monthlyStressPayment ?? 0, userCurrency)],
                   ['Disposable income/mo',   formatCurrency(affordResult.disposableMonthly ?? 0, userCurrency)],
                ].map(([k, v]) => (
                  <div key={k as string} className="flex justify-between py-2 border-b border-slate-100 last:border-0">
                    <span className="text-sm text-slate-500">{k}</span>
                    <span className="text-sm font-bold text-slate-900">{v}</span>
                  </div>
                ))}
                <button onClick={() => setTab('products')} className="btn-secondary w-full mt-2 gap-2">
                  Compare Products <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="card p-5 flex items-center justify-center text-center text-slate-500 min-h-[300px]">
                <div><Calculator className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="font-semibold text-slate-600">Results will appear here</p></div>
              </div>
            )}
          </div>
        )}

        {/* Products */}
        {tab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4">
              {[['propertyValue','Property value'],['depositAmount','Deposit'],['termYears','Term (yrs)']].map(([k,l]) => (
                <div key={k}>
                  <label className="label">{l}</label>
                  <input type="number" className="input w-36"
                    value={(form as any)[k]}
                    onChange={e => setForm(f => ({ ...f, [k]: parseFloat(e.target.value) || 0 }))} />
                </div>
              ))}
            </div>
            {productsLoading ? (
              <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-20 rounded-2xl" />)}</div>
            ) : mortgageProducts.length === 0 ? (
              <p className="text-slate-500 text-sm">Enter property and deposit values to see products.</p>
            ) : (
              <div className="space-y-3">
                {mortgageProducts.map((p: any) => (
                  <div key={p.lenderId}
                    onClick={() => { setSelectedLender(p.lenderId); setDipForm(f => ({ ...f, lenderId: p.lenderId })); }}
                    className={`card p-4 cursor-pointer transition-all ${selectedLender === p.lenderId ? 'ring-2 ring-teal-500' : 'hover:shadow-md'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-slate-900">{p.lenderName}</p>
                        <p className="text-sm text-slate-600">{p.productName}</p>
                        <p className="text-xs text-slate-500 mt-1">{p.representative}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-teal-700">{formatCurrency(p.monthlyPayment ?? 0, userCurrency)}<span className="text-sm font-normal text-slate-500">/mo</span></p>
                        <p className="text-xs text-slate-500">{p.rate}% {p.rateType}</p>
                        <p className="text-xs text-slate-500">Fee: {formatCurrency(p.arrangementFee ?? 0, userCurrency)}</p>
                      </div>
                    </div>
                  </div>
                ))}
                {selectedLender && (
                  <button onClick={() => setTab('dip')} className="btn-teal w-full gap-2">
                    Apply for DIP with selected lender <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* DIP */}
        {tab === 'dip' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5 space-y-4">
              <h3 className="font-bold text-slate-900">Decision in Principle</h3>
              <p className="text-sm text-slate-500">A DIP is a soft credit check that gives you an indicative lending decision. It does not affect your credit score.</p>
              {[
                { key:'propertyValue', label:`Property value (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})` },
                { key:'depositAmount', label:`Deposit (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`        },
                { key:'annualIncome',  label:`Annual income (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`  },
                { key:'termYears',     label:'Term (years)'       },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label className="label">{label}</label>
                  <input type="number" className="input w-full"
                    value={(dipForm as any)[key]}
                    onChange={e => setDipForm(f => ({ ...f, [key]: parseFloat(e.target.value) || 0 }))} />
                </div>
              ))}
<div>
                  <label className="label">Lender</label>
                  <select className="select w-full" value={dipForm.lenderId} onChange={e => setDipForm(f => ({ ...f, lenderId: e.target.value }))}>
                    <option value="">Select lender…</option>
                    {mortgageProducts.map((p: any) => <option key={p.lenderId} value={p.lenderId}>{p.lenderName} — {p.productName}</option>)}
                  </select>
                </div>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer hover:border-teal-300">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-teal-600" />
                    <div>
                      <p className="text-sm font-semibold text-slate-800">Verify income with Open Banking</p>
                      <p className="text-xs text-slate-500">DIP uses your passport&apos;s net income ({verifiedPassport ? `£${verifiedPassport.netMonthlyIncome?.toLocaleString()}/mo` : 'connect bank first'})</p>
                    </div>
                  </div>
                  <input type="checkbox" checked={dipVerified} disabled={!verifiedPassport || ppLoading}
                    onChange={e => setDipVerified(e.target.checked)} className="w-4 h-4 accent-teal-600" />
                </label>
                <button onClick={submitDip} disabled={loading || !dipForm.lenderId} className="btn-teal w-full">
                  {loading ? 'Submitting…' : dipVerified ? 'Submit DIP with Verified Income' : 'Submit DIP Application'}
                </button>
            </div>
            {dipResult ? (
              <div className="card p-5">
                <div className="flex items-center gap-3 mb-4">
                  <Clock className="w-7 h-7 text-teal-500" />
                  <div>
                    <p className="font-bold text-slate-900">DIP Submitted</p>
                    <p className="text-xs text-slate-500">Reference: {dipResult.dipId}</p>
                  </div>
                </div>
                <div className="bg-teal-50 rounded-xl p-4 border border-teal-100">
                  <p className="text-sm text-teal-800">{dipResult.message}</p>
                  {dipResult.incomeSource === 'open-banking' && (
                    <span className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-teal-700 bg-white rounded-full px-2 py-0.5">
                      <ShieldCheck className="w-3 h-3" /> Income verified via Open Banking
                    </span>
                  )}
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-slate-500">Status</span><Badge color="blue">Submitted</Badge></div>
                  <div className="flex justify-between text-sm"><span className="text-slate-500">Expected decision</span><span className="font-semibold">Within 24 hours</span></div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
