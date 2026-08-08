'use client';
import { useState, useMemo } from 'react';
import { PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { DEFAULT_CURRENCY } from '@/lib/currency';

interface MortgageCalcProps {
  compact?: boolean;
  defaultPrice?: number;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: DEFAULT_CURRENCY, maximumFractionDigits: 0 }).format(n);
}

function Slider({ label, min, max, step, value, onChange, format }: {
  label: string; min: number; max: number; step: number; value: number;
  onChange: (v: number) => void; format: (v: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex justify-between mb-1.5">
        <label className="label mb-0">{label}</label>
        <span className="text-sm font-bold text-teal-700">{format(value)}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        aria-label={label}
        className="w-full h-2 rounded-full appearance-none cursor-pointer"
        style={{
          background: `linear-gradient(to right, #0E7490 0%, #0E7490 ${pct}%, #e2e8f0 ${pct}%, #e2e8f0 100%)`,
        }}
      />
    </div>
  );
}

export function MortgageCalculator({ compact = false, defaultPrice = 350000 }: MortgageCalcProps) {
  const [price,    setPrice]    = useState(defaultPrice);
  const [deposit,  setDeposit]  = useState(Math.round(defaultPrice * 0.1));
  const [term,     setTerm]     = useState(25);
  const [rate,     setRate]     = useState(4.5);
  const [type,     setType]     = useState<'repayment' | 'interest-only'>('repayment');

  const { monthly, totalRepayable, totalInterest, ltv, amortData } = useMemo(() => {
    const principal = price - deposit;
    const monthlyRate = rate / 100 / 12;
    const n = term * 12;
    let monthly = 0;
    if (type === 'repayment') {
      if (monthlyRate === 0) {
        monthly = principal / n;
      } else {
        monthly = principal * (monthlyRate * Math.pow(1 + monthlyRate, n)) / (Math.pow(1 + monthlyRate, n) - 1);
      }
    } else {
      monthly = principal * monthlyRate;
    }
    const totalRepayable = type === 'repayment' ? monthly * n : monthly * n + principal;
    const totalInterest  = totalRepayable - principal;
    const ltv = (principal / price) * 100;

    // Amortisation by year
    const amortData: { year: number; balance: number }[] = [];
    let balance = principal;
    for (let y = 0; y <= term; y++) {
      amortData.push({ year: y, balance: Math.round(Math.max(balance, 0)) });
      for (let m = 0; m < 12; m++) {
        if (type === 'repayment') {
          const interest = balance * monthlyRate;
          balance -= (monthly - interest);
        }
      }
    }

    return { monthly, totalRepayable, totalInterest, ltv, amortData };
  }, [price, deposit, term, rate, type]);

  const pieData = [
    { name: 'Principal', value: price - deposit, color: '#0F2942' },
    { name: 'Interest',  value: Math.round(totalInterest), color: '#14B8A6' },
  ];

  return (
    <div className={`card ${compact ? 'p-4' : 'p-6 sm:p-8'}`}>
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Inputs */}
        <div className="space-y-6">
          <Slider label="Property Price" min={50000} max={2000000} step={5000}
            value={price} onChange={v => { setPrice(v); if (deposit > v * 0.95) setDeposit(Math.round(v * 0.1)); }}
            format={formatCurrency} />

          <Slider label={`Deposit (${Math.round((deposit/price)*100)}%)`} min={Math.round(price * 0.05)} max={Math.round(price * 0.5)} step={5000}
            value={deposit} onChange={setDeposit} format={formatCurrency} />

          <Slider label={`Mortgage Term (${term} years)`} min={5} max={35} step={1}
            value={term} onChange={setTerm} format={v => `${v}yr`} />

          <div>
            <label className="label" htmlFor="mortgage-rate">Interest Rate</label>
            <div className="flex items-center gap-2">
              <input id="mortgage-rate" type="number" className="input w-28 text-center font-bold text-lg" step={0.1} min={0.5} max={15}
                value={rate} onChange={e => setRate(Number(e.target.value))} />
              <span className="text-slate-500 font-medium">% per annum</span>
            </div>
          </div>

          <div>
            <label className="label">Repayment Type</label>
            <div className="grid grid-cols-2 gap-2">
              {(['repayment','interest-only'] as const).map(t => (
                <button key={t} onClick={() => setType(t)} aria-pressed={type === t}
                  className={`py-2.5 rounded-xl text-sm font-semibold border-2 transition-all capitalize ${
                    type === t ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="space-y-4">
          {/* Monthly payment hero */}
          <div className="rounded-2xl p-5 text-center" style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
            <p className="text-white/70 text-sm mb-1">Monthly payment</p>
            <p className="text-4xl font-bold text-white tabular-nums font-mono">{formatCurrency(monthly)}</p>
            <p className="text-white/50 text-xs mt-1">per month for {term} years</p>
          </div>

          {/* Key stats grid */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Total repayable', value: formatCurrency(totalRepayable) },
              { label: 'Total interest', value: formatCurrency(totalInterest) },
              { label: 'LTV', value: `${Math.round(ltv)}%` },
              { label: 'Loan amount', value: formatCurrency(price - deposit) },
            ].map(({ label, value }) => (
              <div key={label} className="stat-card">
                <p className="stat-value text-base">{value}</p>
                <p className="stat-label text-xs">{label}</p>
              </div>
            ))}
          </div>

          {/* Pie chart */}
          <div className="card p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Principal vs Interest</p>
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius="55%" outerRadius="80%" dataKey="value" strokeWidth={0}>
                      {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {pieData.map(({ name, value, color }) => (
                  <div key={name} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} aria-hidden="true" />
                    <div>
                      <p className="text-xs text-slate-500">{name}</p>
                      <p className="text-sm font-bold text-slate-900 tabular-nums">{formatCurrency(value)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Amortisation chart */}
          {!compact && (
            <div className="card p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Remaining balance over time</p>
              <div className="h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={amortData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#0E7490" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#0E7490" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                    <YAxis hide />
                    <Tooltip
                      formatter={(v: number) => formatCurrency(v)}
                      labelFormatter={(l: number) => `Year ${l}`}
                      contentStyle={{ fontSize: 12, border: 'none', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                    <Area type="monotone" dataKey="balance" stroke="#0E7490" strokeWidth={2} fill="url(#balGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
