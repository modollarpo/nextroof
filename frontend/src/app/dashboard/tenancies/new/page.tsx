'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Alert, Spinner } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { ChevronLeft, ChevronRight, Check, User, Home, FileText } from 'lucide-react';

function StepBar({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex items-center gap-2 mb-8">
      {Array.from({ length: total }, (_, i) => {
        const s = i + 1;
        return (
          <div key={s} className="flex items-center gap-2 flex-1">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-all ${
              s < step ? 'bg-teal-500 text-white' : s === step ? 'bg-navy text-white ring-2 ring-offset-2 ring-teal-400' : 'bg-slate-100 text-slate-500'
            }`}>
              {s < step ? <Check className="w-4 h-4" /> : s}
            </div>
            {s < total && <div className={`flex-1 h-0.5 rounded-full transition-all ${s < step ? 'bg-teal-500' : 'bg-slate-200'}`} />}
          </div>
        );
      })}
    </div>
  );
}

const DEPOSIT_SCHEMES = ['DPS', 'MyDeposits', 'TDS', 'Custodial Deposit', 'Landlord Held'];
const CURRENCIES = ['GBP','NGN','GHS','KES','ZAR','USD'];

export default function NewTenancyPage() {
  const router = useRouter();
  const [step, setStep]   = useState(1);
  const [error, setError] = useState('');

  // Step 1
  const [propertyId, setPropertyId]     = useState('');
  const [tenantEmail, setTenantEmail]   = useState('');
  const [tenantFound, setTenantFound]   = useState<any>(null);
  const [tenantLoading, setTenantLoading] = useState(false);

  // Step 2
  const [startDate, setStartDate]         = useState('');
  const [endDate, setEndDate]             = useState('');
  const [rentAmount, setRent]             = useState('');
  const [currency, setCurrency]           = useState('GBP');
  const [paymentFreq, setPaymentFreq]     = useState('monthly');
  const [depositAmount, setDeposit]       = useState('');
  const [depositScheme, setDepositScheme] = useState('DPS');
  const [breakClause, setBreakClause]     = useState(false);
  const [noticePeriod, setNoticePeriod]   = useState('60');

  // Step 3
  const [template, setTemplate] = useState<any>(null);

  async function lookupTenant() {
    if (!tenantEmail.trim()) return;
    setTenantLoading(true);
    setTenantFound(null);
    try {
      const r = await api.get(`/users?email=${encodeURIComponent(tenantEmail)}`) as any;
      const user = r.data?.results?.[0] ?? r.data;
      if (user?.id) setTenantFound(user);
      else toast.error('No user found with that email');
    } catch { toast.error('Failed to find user'); }
    finally { setTenantLoading(false); }
  }

  async function loadTemplate() {
    try {
      const r = await api.get('/contracts/templates?type=ast&region=GB') as any;
      setTemplate(r.data?.results?.[0] ?? null);
    } catch { setTemplate(null); }
  }

  const mutation = useMutation({
    mutationFn: () => api.post('/tenancies', {
      propertyId, tenantId: tenantFound?.id,
      startDate, endDate, rentAmount: Number(rentAmount), currency,
      paymentFrequency: paymentFreq,
      depositAmount: depositAmount ? Number(depositAmount) : undefined,
      depositScheme, breakClause, noticePeriodDays: Number(noticePeriod),
    }),
    onSuccess: (data: any) => {
      toast.success('Tenancy created!');
      router.push(`/dashboard/tenancies/${data.data?.id ?? ''}`);
    },
    onError: (e: any) => setError(e.response?.data?.message ?? 'Failed to create tenancy'),
  });

  function next() {
    setError('');
    if (step === 2) loadTemplate();
    setStep(s => Math.min(s + 1, 3));
  }

  return (
    <DashboardShell title="New Tenancy" subtitle="Create a tenancy agreement">
      <div className="page-container max-w-2xl">
        <StepBar step={step} total={3} />
        {error && <Alert variant="error">{error}</Alert>}

        {/* Step 1 */}
        {step === 1 && (
          <div className="space-y-5 animate-fade-in">
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-1">Select Property & Tenant</h2>
              <p className="text-sm text-slate-500">Choose the property and find the tenant.</p>
            </div>

            <div>
              <label className="label" htmlFor="prop-id">Property ID</label>
              <input id="prop-id" type="text" className="input" placeholder="Property ID from your listings"
                value={propertyId} onChange={e => setPropertyId(e.target.value)} />
              <p className="input-hint">Visit <a href="/dashboard/properties" className="text-teal-600 hover:underline">Properties</a> to copy the ID</p>
            </div>

            <div>
              <label className="label" htmlFor="tenant-email">Tenant Email</label>
              <div className="flex gap-2">
                <input id="tenant-email" type="email" className="input flex-1" placeholder="tenant@example.com" autoComplete="email"
                  value={tenantEmail} onChange={e => setTenantEmail(e.target.value)} />
                <button onClick={lookupTenant} disabled={tenantLoading || !tenantEmail.trim()} className="btn-primary btn-sm flex-shrink-0">
                  {tenantLoading ? <Spinner size="sm" /> : 'Find'}
                </button>
              </div>
            </div>

            {tenantFound && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-teal-50 border border-teal-200 animate-slide-up">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold flex-shrink-0"
                  style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                  {`${tenantFound.firstName?.[0] ?? ''}${tenantFound.lastName?.[0] ?? ''}`.toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-bold text-teal-900">{tenantFound.firstName} {tenantFound.lastName}</p>
                  <p className="text-xs text-teal-700">{tenantFound.email}</p>
                </div>
                <Check className="w-5 h-5 text-teal-600 ml-auto flex-shrink-0" />
              </div>
            )}

            <button onClick={next} disabled={!propertyId || !tenantFound} className="btn-teal btn-lg w-full gap-2">
              Next: Tenancy Terms <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="space-y-5 animate-fade-in">
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-1">Tenancy Terms</h2>
              <p className="text-sm text-slate-500">Set the dates, rent, and deposit details.</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="start">Start Date *</label>
                <input id="start" type="date" className="input" value={startDate} onChange={e => setStartDate(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="end">End Date *</label>
                <input id="end" type="date" className="input" value={endDate} onChange={e => setEndDate(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label" htmlFor="curr">Currency</label>
                <select id="curr" className="select" value={currency} onChange={e => setCurrency(e.target.value)}>
                  {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <label className="label" htmlFor="rent">Monthly Rent *</label>
                <input id="rent" type="number" className="input" min={0} value={rentAmount} onChange={e => setRent(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="label">Payment Frequency</label>
              <div className="grid grid-cols-2 gap-2">
                {[['monthly','Monthly'],['weekly','Weekly']].map(([v, l]) => (
                  <button key={v} onClick={() => setPaymentFreq(v)} aria-pressed={paymentFreq === v}
                    className={`py-2.5 rounded-xl text-sm font-semibold border-2 transition-all ${
                      paymentFreq === v ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600'
                    }`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="deposit">Deposit Amount</label>
                <input id="deposit" type="number" className="input" min={0} value={depositAmount} onChange={e => setDeposit(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="scheme">Deposit Scheme</label>
                <select id="scheme" className="select" value={depositScheme} onChange={e => setDepositScheme(e.target.value)}>
                  {DEPOSIT_SCHEMES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Break Clause</p>
                  <p className="text-xs text-slate-500">Allow early termination with notice</p>
                </div>
                <button onClick={() => setBreakClause(v => !v)} aria-pressed={breakClause}
                  className={`w-12 h-6 rounded-full transition-all relative flex-shrink-0 ${breakClause ? 'bg-teal-500' : 'bg-slate-200'}`}>
                  <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${breakClause ? 'left-6' : 'left-0.5'}`} />
                </button>
              </div>
              {breakClause && (
                <div>
                  <label className="label" htmlFor="notice">Notice Period (days)</label>
                  <input id="notice" type="number" className="input" min={30} max={365} value={noticePeriod}
                    onChange={e => setNoticePeriod(e.target.value)} />
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button onClick={() => setStep(1)} className="btn btn-secondary btn-lg flex-shrink-0 gap-1">
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <button onClick={next} disabled={!startDate || !endDate || !rentAmount}
                className="btn-teal btn-lg flex-1 gap-2">
                Next: Review & Sign <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <div className="space-y-5 animate-fade-in">
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-1">Review & Create</h2>
              <p className="text-sm text-slate-500">Confirm the details before creating the tenancy.</p>
            </div>

            <div className="card p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide">Summary</h3>
              {[
                { label: 'Property',   value: propertyId },
                { label: 'Tenant',     value: `${tenantFound?.firstName} ${tenantFound?.lastName} (${tenantFound?.email})` },
                { label: 'Period',     value: `${startDate} → ${endDate}` },
                { label: 'Rent',       value: `${currency} ${Number(rentAmount).toLocaleString()} / ${paymentFreq}` },
                { label: 'Deposit',    value: depositAmount ? `${currency} ${Number(depositAmount).toLocaleString()} via ${depositScheme}` : 'None' },
                { label: 'Break clause', value: breakClause ? `Yes (${noticePeriod} days notice)` : 'No' },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between text-sm">
                  <span className="text-slate-500 font-medium">{label}</span>
                  <span className="text-slate-900 font-semibold text-right ml-4">{value}</span>
                </div>
              ))}
            </div>

            {template && (
              <div className="card p-4 flex items-center gap-3">
                <FileText className="w-5 h-5 text-teal-600 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-900">{template.name ?? 'Assured Shorthold Tenancy'}</p>
                  <p className="text-xs text-slate-500">Standard AST template · England & Wales</p>
                </div>
                <span className="badge badge-green">Included</span>
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={() => setStep(2)} className="btn btn-secondary btn-lg flex-shrink-0 gap-1">
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <button onClick={() => mutation.mutate()} disabled={mutation.isPending}
                className="btn-teal btn-lg flex-1 gap-2">
                {mutation.isPending ? <Spinner size="sm" /> : <Check className="w-5 h-5" />}
                Create Tenancy
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
