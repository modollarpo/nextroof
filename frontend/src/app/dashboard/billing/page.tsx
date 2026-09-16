'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Receipt, Check, Zap, Shield, Sparkles,
  Building2, TrendingUp, Calculator, Loader2,
  AlertCircle, CheckCircle, ArrowUpRight,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Spinner } from '@/components/ui/index';
import {
  getCurrentBilling, getRegionalPlans, getAllBillingRegions,
  changePlan, getBillingQuote, getCommissionCalc,
} from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

const PLAN_ICONS: Record<string, any> = {
  starter:      Building2,
  growth:       TrendingUp,
  professional: Zap,
  enterprise:   Shield,
};

const PLAN_COLORS: Record<string, string> = {
  starter:      'from-slate-500 to-slate-600',
  growth:       'from-teal-500 to-teal-600',
  professional: 'from-blue-500 to-blue-700',
  enterprise:   'from-purple-600 to-purple-800',
};

const REGION_FLAGS: Record<string, string> = {
  GB: 'GB', NG: 'NG', GH: 'GH', KE: 'KE', ZA: 'ZA', AE: 'AE',
};

export default function BillingPage() {
  const user = useAuthStore(s => s.user);
  const qc   = useQueryClient();

  const [region,    setRegion]    = useState('GB');
  const [billing,   setBilling]   = useState<'monthly' | 'annual'>('monthly');
  const [units,     setUnits]     = useState(10);
  const [calcType,  setCalcType]  = useState('lettingFee');
  const [calcAmt,   setCalcAmt]   = useState(24000);
  const [upgrading, setUpgrading] = useState<string | null>(null);

  // ── Fetch current billing ─────────────────────────────────
  const { data: current } = useQuery({
    queryKey: ['billing-current'],
    queryFn:  getCurrentBilling,
    staleTime: 60_000,
  });

  // ── Fetch regions ────────────────────────────────────────
  const { data: regions } = useQuery({
    queryKey: ['billing-regions'],
    queryFn:  getAllBillingRegions,
    staleTime: 3600_000,
  });

  // ── Fetch plans for selected region ───────────────────────
  const { data: plansData, isLoading: plansLoading } = useQuery({
    queryKey: ['billing-plans', region],
    queryFn:  () => getRegionalPlans(region),
    staleTime: 3600_000,
  });

  // ── Commission calculator ──────────────────────────────────
  const { data: commCalc, isLoading: calcLoading } = useQuery({
    queryKey: ['comm-calc', region, calcType, calcAmt],
    queryFn:  () => getCommissionCalc(region, calcType, calcAmt),
    staleTime: 60_000,
    enabled:  calcAmt > 0,
  });

  // ── Change plan mutation ──────────────────────────────────
  const { mutate: doChangePlan } = useMutation({
    mutationFn: (plan: string) => changePlan({ plan, billing, region }),
    onMutate: (plan) => setUpgrading(plan),
    onSuccess: (_, plan) => {
      toast.success(`Plan updated to ${plan}`);
      qc.invalidateQueries({ queryKey: ['billing-current'] });
      setUpgrading(null);
    },
    onError: () => { toast.error('Failed to update plan'); setUpgrading(null); },
  });

  const sym = plansData?.symbol ?? '£';
  const plans = plansData?.plans ? Object.entries(plansData.plans) : [];
  const currentPlanKey = current?.plan ?? 'starter';

  const COMM_TYPES = [
    { value: 'lettingFee',      label: 'Letting fee' },
    { value: 'managementFee',   label: 'Management fee' },
    { value: 'salesCommission', label: 'Sales commission' },
    { value: 'tenantPlacement', label: 'Tenant placement' },
  ];

  return (
    <DashboardShell title="Billing & Plan" subtitle="Manage your subscription, plan, and commission structures">
      <div className="page-container max-w-5xl space-y-8">

        {/* ── Current plan banner ────────────────────────────── */}
        {current && (
          <div className="card p-5 bg-gradient-to-br from-slate-900 to-slate-800 text-white border-0 rounded-2xl">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
                  <Receipt className="w-6 h-6 text-teal-400" />
                </div>
                <div>
                  <p className="text-white/60 text-xs font-medium uppercase tracking-wider">Current Plan</p>
                  <p className="text-white font-bold text-xl capitalize mt-0.5">{current.plan} Plan</p>
                  <p className="text-white/50 text-xs mt-0.5">
                    {current.billing === 'annual' ? 'Billed annually' : 'Billed monthly'} ·{' '}
                    {current.currency} {(current.price ?? 0).toLocaleString()} /
                    {current.billing === 'annual' ? 'yr' : 'mo'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge color="green">Active</Badge>
                <div className="text-right">
                  <p className="text-white/60 text-xs">Region</p>
                  <p className="text-white font-semibold text-sm">
                    {REGION_FLAGS[current.region] ?? ''} {current.region}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Region + billing toggle ───────────────────────── */}
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="label">Region</label>
            <select
              className="select w-44"
              value={region}
              onChange={e => setRegion(e.target.value)}>
              {(regions ?? []).map((r: any) => (
                <option key={r.code} value={r.code}>
                  {REGION_FLAGS[r.code]} {r.code} — {r.currency}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Billing cycle</label>
            <div className="flex bg-slate-100 rounded-xl p-1 gap-1">
              {(['monthly', 'annual'] as const).map(b => (
                <button key={b} onClick={() => setBilling(b)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all capitalize ${billing === b ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                  {b}
                  {b === 'annual' && <span className="ml-1.5 text-[10px] font-bold text-teal-600 bg-teal-50 px-1.5 py-0.5 rounded-full">-20%</span>}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Portfolio size (units)</label>
            <input
              type="number" min={1} max={10000}
              className="input w-28"
              value={units}
              onChange={e => setUnits(Math.max(1, parseInt(e.target.value) || 1))}
            />
          </div>
        </div>

        {/* ── Plan cards ────────────────────────────────────── */}
        {plansLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-80 rounded-2xl" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map(([key, plan]: [string, any]) => {
              const isCurrent  = key === currentPlanKey;
              const PlanIcon   = PLAN_ICONS[key] ?? Building2;
              const gradient   = PLAN_COLORS[key];
              const price      = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice;
              const isCustom   = price === null;
              const isUpgrading = upgrading === key;

              return (
                <div key={key} className={`card rounded-2xl flex flex-col overflow-hidden transition-all ${isCurrent ? 'ring-2 ring-teal-500 shadow-lg' : 'hover:shadow-md'}`}>

                  {/* Card header */}
                  <div className={`p-5 bg-gradient-to-br ${gradient} text-white`}>
                    {isCurrent && (
                      <span className="inline-block text-[10px] font-bold bg-white/20 text-white px-2 py-0.5 rounded-full mb-2">
                        CURRENT PLAN
                      </span>
                    )}
                    <div className="flex items-center gap-2 mb-3">
                      <PlanIcon className="w-5 h-5 text-white/80" />
                      <h3 className="font-bold text-base">{plan.name}</h3>
                    </div>
                    <div className="mb-1">
                      {isCustom ? (
                        <p className="text-2xl font-bold">Custom</p>
                      ) : (
                        <p className="text-2xl font-bold">
                          {sym}{price?.toLocaleString()}
                          <span className="text-sm font-normal text-white/70 ml-1">
                            /{billing === 'annual' ? 'yr' : 'mo'}
                          </span>
                        </p>
                      )}
                    </div>
                    <p className="text-white/60 text-xs">
                      {plan.unitLimit === -1 ? 'Unlimited units' : `Up to ${plan.unitLimit} units`}
                      {' · '}
                      {plan.userLimit === -1 ? 'Unlimited users' : `${plan.userLimit} users`}
                    </p>
                  </div>

                  {/* Features */}
                  <div className="flex-1 p-4 space-y-2">
                    {(plan.features ?? []).map((f: string) => (
                      <div key={f} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-teal-500 flex-shrink-0 mt-0.5" />
                        <span className="text-xs text-slate-600">{f}</span>
                      </div>
                    ))}
                    {plan.aiFeatures && (
                      <div className="flex items-center gap-2 pt-1">
                        <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                        <span className="text-xs text-purple-600 font-medium">Kiki AI included</span>
                      </div>
                    )}
                  </div>

                  {/* CTA */}
                  <div className="p-4 pt-0">
                    {isCurrent ? (
                      <div className="flex items-center justify-center gap-1.5 py-2 text-sm text-teal-600 font-medium">
                        <CheckCircle className="w-4 h-4" />
                        Active Plan
                      </div>
                    ) : isCustom ? (
                      <Link href="/contact" className="btn-secondary w-full text-sm gap-2">
                        <ArrowUpRight className="w-4 h-4" /> Contact Sales
                      </Link>
                    ) : (
                      <button
                        onClick={() => doChangePlan(key)}
                        disabled={!!upgrading}
                        className="btn-primary w-full text-sm gap-2">
                        {isUpgrading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                        {isUpgrading ? 'Updating…' : 'Select Plan'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Commission Calculator ──────────────────────────── */}
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center">
              <Calculator className="w-4.5 h-4.5 text-teal-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Commission Calculator</h3>
              <p className="text-xs text-slate-500">Market-rate commission structures for {REGION_FLAGS[region]} {region}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
            <div>
              <label className="label">Commission type</label>
              <select className="select w-full" value={calcType} onChange={e => setCalcType(e.target.value)}>
                {COMM_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Base amount ({sym})</label>
              <input type="number" min={0} className="input w-full"
                value={calcAmt} onChange={e => setCalcAmt(parseFloat(e.target.value) || 0)} />
            </div>
            <div className="flex items-end">
              {calcLoading ? (
                <div className="skeleton h-10 w-full rounded-xl" />
              ) : commCalc ? (
                <div className="w-full bg-teal-50 rounded-xl p-3 border border-teal-100">
                  {commCalc.min && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Range</span>
                      <span className="font-bold text-teal-700">
                        {sym}{commCalc.min.amount?.toLocaleString()} – {sym}{commCalc.max?.amount?.toLocaleString()}
                      </span>
                    </div>
                  )}
                  {commCalc.recommended && (
                    <div className="flex justify-between text-sm mt-1">
                      <span className="text-slate-500">Recommended</span>
                      <span className="font-bold text-slate-900">
                        {commCalc.recommended.rate} · {sym}{commCalc.recommended.amount?.toLocaleString()}
                      </span>
                    </div>
                  )}
                  {commCalc.fixed && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Fixed fee range</span>
                      <span className="font-bold text-teal-700">
                        {sym}{Number(commCalc.fixed.min ?? 0).toLocaleString()} – {sym}{Number(commCalc.fixed.max ?? 0).toLocaleString()}
                      </span>
                    </div>
                  )}
                  {commCalc.amount && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">{commCalc.months} month(s)</span>
                      <span className="font-bold text-slate-900">{sym}{commCalc.amount?.toLocaleString()}</span>
                    </div>
                  )}
                  {commCalc.notes && (
                    <p className="text-[10px] text-slate-500 mt-1">{commCalc.notes}</p>
                  )}
                </div>
              ) : null}
            </div>
          </div>
          {commCalc?.notes && (
            <div className="flex items-start gap-2 text-xs text-slate-500 bg-amber-50 border border-amber-100 rounded-xl p-3">
              <AlertCircle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
              {commCalc.notes}
            </div>
          )}
        </div>

        {/* ── Transaction fee summary ──────────────────────── */}
        {plansData?.commission && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-4">
              {REGION_FLAGS[region]} Platform Transaction Fees — {region}
            </h3>
            <div className="overflow-x-auto">
              <table className="table w-full">
                <thead>
                  <tr>
                    <th>Fee type</th>
                    <th>Rate / Amount</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {plansData.plans?.starter && Object.entries(
                    (plansData as any).transactionFees ?? {}
                  ).map(([key, fee]: [string, any]) => (
                    <tr key={key}>
                      <td className="capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</td>
                      <td className="font-mono text-sm font-medium text-slate-700">
                        {fee.fixed ? `${sym}${fee.fixed}` : `${(fee.rate * 100).toFixed(2)}% (cap ${sym}${fee.cap})`}
                      </td>
                      <td className="text-slate-500 text-xs">{fee.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </DashboardShell>
  );
}
