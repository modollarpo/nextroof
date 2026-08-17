'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Alert, Spinner } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import {
  FileText, Users, AlignLeft, Shield, ChevronRight, ChevronLeft,
  Check, Plus, X, Link2, Sparkles,
} from 'lucide-react';

// ── Step bar ───────────────────────────────────────────────────
const STEPS = [
  { icon: FileText, label: 'Type & Region' },
  { icon: Users,    label: 'Parties'       },
  { icon: AlignLeft,label: 'Terms'         },
  { icon: Shield,   label: 'Blockchain'    },
];

function StepBar({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-0 mb-8">
      {STEPS.map((s, i) => {
        const done    = i < step;
        const current = i === step;
        return (
          <div key={i} className="flex items-center flex-1 last:flex-none">
            <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
              current ? 'text-white' : done ? 'text-teal-600' : 'text-slate-400'
            }`}
              style={current ? { background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' } : {}}>
              {done ? <Check className="w-4 h-4 flex-shrink-0" /> : <s.icon className="w-4 h-4 flex-shrink-0" />}
              <span className="hidden sm:inline">{s.label}</span>
              <span className="text-xs ml-1 opacity-60">{i + 1}/{STEPS.length}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mx-1 rounded-full ${done ? 'bg-teal-400' : 'bg-slate-200'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

const CONTRACT_TYPES = [
  { value: 'ast',           label: 'Assured Shorthold Tenancy (AST)',  desc: 'Standard UK residential tenancy', regions: ['GB'] },
  { value: 'lease',         label: 'Lease Agreement',                   desc: 'Long-term property lease',        regions: ['GB','US','NG','GH','KE','ZA'] },
  { value: 'sale',          label: 'Sale Agreement',                    desc: 'Property purchase contract',       regions: ['GB','US','NG','GH','KE','ZA'] },
  { value: 'hmo_license',   label: 'HMO Licence Agreement',            desc: 'Houses in multiple occupation',   regions: ['GB'] },
  { value: 'commercial',    label: 'Commercial Lease',                  desc: 'Office or retail space',          regions: ['GB','US','NG','GH','KE','ZA'] },
  { value: 'management',    label: 'Property Management Agreement',    desc: 'Agent management mandate',        regions: ['GB','NG','GH','KE','ZA'] },
  { value: 'ng_tenancy',    label: 'Nigerian Tenancy Agreement',       desc: 'Lagos/FCT regulated tenancy',     regions: ['NG'] },
  { value: 'za_lease',      label: 'South African Lease (CPA)',        desc: 'Consumer Protection Act compliant', regions: ['ZA'] },
];

const REGIONS = [
  { code: 'GB', name: 'GB United Kingdom' },
  { code: 'NG', name: 'NG Nigeria' },
  { code: 'GH', name: 'GH Ghana' },
  { code: 'KE', name: 'KE Kenya' },
  { code: 'ZA', name: 'ZA South Africa' },
  { code: 'US', name: 'US United States' },
];

const CURRENCIES: Record<string, string> = {
  GB: 'GBP', NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', US: 'USD',
};
const CURRENCY_SYMBOLS: Record<string, string> = {
  GBP: '£', NGN: '₦', GHS: '₵', KES: 'KSh', ZAR: 'R', USD: '$',
};

interface Party {
  role: string; firstName: string; lastName: string; email: string; phone: string;
}

interface ContractForm {
  contractType: string; regionCode: string;
  tenancyId: string; propertyAddress: string;
  parties: Party[];
  startDate: string; endDate: string;
  rentAmount: string; rentCurrency: string; paymentFrequency: string;
  depositAmount: string; depositScheme: string;
  noticePeriodDays: string; breakClauseMonths: string;
  specialClauses: string;
  mintOnChain: boolean; networkName: string;
}

const NEW_PARTY = (): Party => ({ role: 'tenant', firstName: '', lastName: '', email: '', phone: '' });

const INITIAL: ContractForm = {
  contractType: 'ast', regionCode: 'GB',
  tenancyId: '', propertyAddress: '',
  parties: [{ ...NEW_PARTY(), role: 'landlord' }, { ...NEW_PARTY(), role: 'tenant' }],
  startDate: '', endDate: '', rentAmount: '', rentCurrency: 'GBP',
  paymentFrequency: 'monthly', depositAmount: '', depositScheme: 'TDS',
  noticePeriodDays: '60', breakClauseMonths: '',
  specialClauses: '',
  mintOnChain: true, networkName: 'polygon',
};

export default function NewContractPage() {
  const router = useRouter();
  const [step,    setStep]    = useState(0);
  const [form,    setForm]    = useState<ContractForm>(INITIAL);
  const [error,   setError]   = useState('');
  const [success, setSuccess] = useState(false);
  const [newId,   setNewId]   = useState('');

  const set = (k: keyof ContractForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));

  const setParty = (i: number, k: keyof Party) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(p => {
      const parties = [...p.parties];
      parties[i] = { ...parties[i], [k]: e.target.value };
      return { ...p, parties };
    });
  };

  const addParty    = () => setForm(p => ({ ...p, parties: [...p.parties, NEW_PARTY()] }));
  const removeParty = (i: number) => setForm(p => ({ ...p, parties: p.parties.filter((_, j) => j !== i) }));

  const availableTypes = CONTRACT_TYPES.filter(t => t.regions.includes(form.regionCode));
  const currency       = CURRENCIES[form.regionCode] ?? 'GBP';
  const symbol         = CURRENCY_SYMBOLS[currency] ?? '£';

  const { mutate, isPending } = useMutation({
    mutationFn: () => (api as any).post('/contracts', {
      type: form.contractType,
      regionCode: form.regionCode,
      tenancyId: form.tenancyId || undefined,
      parties: form.parties.map(p => ({
        role: p.role,
        name: `${p.firstName} ${p.lastName}`.trim(),
        email: p.email,
        phone: p.phone,
        signatureRequired: true,
      })),
      variables: {
        propertyAddress: form.propertyAddress,
        startDate: form.startDate,
        endDate: form.endDate,
        rentAmount: Number(form.rentAmount) || 0,
        rentCurrency: currency,
        paymentFrequency: form.paymentFrequency,
        depositAmount: form.depositAmount ? Number(form.depositAmount) : undefined,
        depositScheme: form.depositScheme || undefined,
        noticePeriodDays: Number(form.noticePeriodDays) || 60,
        breakClauseMonths: form.breakClauseMonths ? Number(form.breakClauseMonths) : undefined,
        specialClauses: form.specialClauses || undefined,
        mintOnChain: form.mintOnChain,
        networkName: form.networkName,
      },
    }),
    onSuccess: (r: any) => {
      setNewId(r.data?.id ?? '');
      setSuccess(true);
      toast.success('Contract created and queued for signing');
      setTimeout(() => router.push(`/dashboard/contracts/${r.data?.id ?? ''}`), 1500);
    },
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Failed to create contract'),
  });

  function validateStep(): string {
    if (step === 0 && !form.contractType) return 'Select a contract type';
    if (step === 1) {
      for (const p of form.parties) {
        if (!p.firstName.trim() || !p.lastName.trim()) return 'All parties need a name';
        if (!p.email.trim()) return 'All parties need an email';
      }
    }
    if (step === 2) {
      if (!form.startDate) return 'Start date is required';
      if (!form.endDate)   return 'End date is required';
      if (form.contractType !== 'sale' && !form.rentAmount) return 'Rent/payment amount is required';
    }
    return '';
  }

  function next() {
    const err = validateStep();
    if (err) { setError(err); return; }
    setError('');
    if (step < 3) setStep(s => s + 1);
    else mutate();
  }

  const selectedType = CONTRACT_TYPES.find(t => t.value === form.contractType);

  return (
    <DashboardShell title="New Contract" subtitle="Contracts">
      <div className="page-container max-w-2xl">
        <StepBar step={step} />

        {error && <Alert variant="error">{error}</Alert>}

        {success ? (
          <div className="card p-12 text-center animate-fade-in">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 text-white"
              style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
              <Link2 className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Contract Created!</h2>
            <p className="text-slate-500 text-sm mb-1">Signature requests sent to all parties.</p>
            {form.mintOnChain && <p className="text-xs text-teal-600">Queued for blockchain minting on {form.networkName}…</p>}
          </div>
        ) : (

        <div className="card p-6 space-y-5">

          {/* ── STEP 0: Type & Region ───────────────────────── */}
          {step === 0 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-0.5">Contract Type & Region</h2>
                <p className="text-sm text-slate-500">Select the jurisdiction and contract template.</p>
              </div>

              <div>
                <label className="label">Jurisdiction</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {REGIONS.map(r => (
                    <button key={r.code} type="button"
                      onClick={() => setForm(p => ({ ...p, regionCode: r.code, rentCurrency: CURRENCIES[r.code] ?? 'GBP' }))}
                      className={`px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all text-left ${
                        form.regionCode === r.code
                          ? 'border-[rgb(var(--nr-teal))] bg-teal-50 text-teal-700'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}>
                      {r.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Contract type</label>
                <div className="space-y-2">
                  {availableTypes.map(t => (
                    <button key={t.value} type="button"
                      onClick={() => setForm(p => ({ ...p, contractType: t.value }))}
                      className={`w-full flex items-start gap-3 p-3.5 rounded-xl border-2 text-left transition-all ${
                        form.contractType === t.value
                          ? 'border-[rgb(var(--nr-teal))] bg-teal-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}>
                      <FileText className={`w-5 h-5 mt-0.5 flex-shrink-0 ${form.contractType === t.value ? 'text-teal-600' : 'text-slate-400'}`} />
                      <div>
                        <p className={`text-sm font-semibold ${form.contractType === t.value ? 'text-teal-800' : 'text-slate-900'}`}>{t.label}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{t.desc}</p>
                      </div>
                      {form.contractType === t.value && <Check className="w-4 h-4 text-teal-600 ml-auto flex-shrink-0 mt-0.5" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Property address</label>
                <input className="input" value={form.propertyAddress} onChange={set('propertyAddress')}
                  placeholder="123 Harbour View, Lagos Island, Lagos" />
                <p className="input-hint">Or start typing to link to an existing property</p>
              </div>
            </div>
          )}

          {/* ── STEP 1: Parties ─────────────────────────────── */}
          {step === 1 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-0.5">Contracting Parties</h2>
                <p className="text-sm text-slate-500">Add everyone who needs to sign this contract.</p>
              </div>

              {form.parties.map((party, i) => (
                <div key={i} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Party {i + 1}</span>
                    {i >= 2 && (
                      <button onClick={() => removeParty(i)} className="p-1 text-slate-400 hover:text-red-500 transition-colors">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="label">Role</label>
                      <select className="select" value={party.role} onChange={setParty(i, 'role')}>
                        <option value="landlord">Landlord</option>
                        <option value="tenant">Tenant</option>
                        <option value="guarantor">Guarantor</option>
                        <option value="agent">Agent</option>
                        <option value="buyer">Buyer</option>
                        <option value="seller">Seller</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">First name</label>
                      <input className="input" value={party.firstName} onChange={setParty(i, 'firstName')} placeholder="Ada" />
                    </div>
                    <div>
                      <label className="label">Last name</label>
                      <input className="input" value={party.lastName} onChange={setParty(i, 'lastName')} placeholder="Okafor" />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label">Email <span className="text-red-500">*</span></label>
                      <input type="email" className="input" value={party.email} onChange={setParty(i, 'email')} placeholder="ada@example.com" />
                      <p className="input-hint">Signature request will be sent here</p>
                    </div>
                    <div>
                      <label className="label">Phone</label>
                      <input type="tel" className="input" value={party.phone} onChange={setParty(i, 'phone')} placeholder="+44 7700 000000" />
                    </div>
                  </div>
                </div>
              ))}

              <button type="button" onClick={addParty}
                className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-xl py-3 text-sm text-slate-500 hover:border-teal-400 hover:text-teal-600 transition-colors">
                <Plus className="w-4 h-4" /> Add another party
              </button>
            </div>
          )}

          {/* ── STEP 2: Terms ────────────────────────────────── */}
          {step === 2 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-0.5">Contract Terms</h2>
                <p className="text-sm text-slate-500">Define the key financial and legal terms.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Start date <span className="text-red-500">*</span></label>
                  <input type="date" className="input" value={form.startDate} onChange={set('startDate')} />
                </div>
                <div>
                  <label className="label">End date <span className="text-red-500">*</span></label>
                  <input type="date" className="input" value={form.endDate} onChange={set('endDate')}
                    min={form.startDate} />
                </div>
              </div>

              {form.contractType !== 'sale' && (
                <>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="label">{form.contractType === 'commercial' ? 'Rent' : 'Rent'} amount ({symbol}) <span className="text-red-500">*</span></label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-medium">{symbol}</span>
                        <input type="number" min={0} className="input pl-7" value={form.rentAmount} onChange={set('rentAmount')} placeholder="0" />
                      </div>
                    </div>
                    <div>
                      <label className="label">Payment frequency</label>
                      <select className="select" value={form.paymentFrequency} onChange={set('paymentFrequency')}>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="annually">Annually</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="label">Deposit amount ({symbol})</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-medium">{symbol}</span>
                        <input type="number" min={0} className="input pl-7" value={form.depositAmount} onChange={set('depositAmount')} placeholder="0" />
                      </div>
                    </div>
                    <div>
                      <label className="label">Deposit scheme</label>
                      <select className="select" value={form.depositScheme} onChange={set('depositScheme')}>
                        <option value="TDS">TDS (UK)</option>
                        <option value="DPS">DPS (UK)</option>
                        <option value="mydeposits">mydeposits (UK)</option>
                        <option value="none">Not applicable</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Notice period (days)</label>
                  <input type="number" min={0} className="input" value={form.noticePeriodDays} onChange={set('noticePeriodDays')} placeholder="60" />
                </div>
                <div>
                  <label className="label">Break clause (months)</label>
                  <input type="number" min={0} className="input" value={form.breakClauseMonths} onChange={set('breakClauseMonths')} placeholder="Leave blank if none" />
                </div>
              </div>

              <div>
                <label className="label">Special clauses / additional terms</label>
                <textarea className="textarea" rows={4} value={form.specialClauses} onChange={set('specialClauses')}
                  placeholder="No pets allowed. Tenant responsible for council tax. Landlord will replace boiler within 30 days of sign-off…" />
                <p className="input-hint">These will be appended to the standard template</p>
              </div>
            </div>
          )}

          {/* ── STEP 3: Blockchain ───────────────────────────── */}
          {step === 3 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-0.5">Blockchain & Review</h2>
                <p className="text-sm text-slate-500">Optionally mint this contract as an NFT for immutable proof.</p>
              </div>

              {/* On-chain toggle */}
              <div className={`rounded-2xl border-2 p-4 transition-all ${form.mintOnChain ? 'border-teal-400 bg-teal-50' : 'border-slate-200'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex gap-3">
                    <Link2 className={`w-5 h-5 mt-0.5 flex-shrink-0 ${form.mintOnChain ? 'text-teal-600' : 'text-slate-400'}`} />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Mint on blockchain</p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        Creates an ERC-721 NFT of this contract on Polygon. Immutable proof of execution, timestamped and tamper-proof. IPFS content hash stored.
                      </p>
                    </div>
                  </div>
                  <button type="button"
                    onClick={() => setForm(p => ({ ...p, mintOnChain: !p.mintOnChain }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${form.mintOnChain ? 'bg-teal-500' : 'bg-slate-300'}`}>
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${form.mintOnChain ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>

                {form.mintOnChain && (
                  <div className="mt-4 pt-4 border-t border-teal-200">
                    <label className="label">Network</label>
                    <select className="select" value={form.networkName} onChange={set('networkName')}>
                      <option value="polygon">Polygon Mainnet</option>
                      <option value="amoy">Polygon Amoy (Testnet)</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Kiki review */}
              <div className="flex gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <Sparkles className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-700 mb-1">Kiki AI Review</p>
                  <div className="text-xs text-amber-700 space-y-1">
                    {form.depositAmount && Number(form.depositAmount) > Number(form.rentAmount) * 5
                      ? <p>⚠️ Deposit exceeds 5 weeks&apos; rent — may not comply with Tenant Fees Act 2019 (UK).</p>
                      : <p>✓ Deposit amount looks compliant.</p>}
                    {!form.breakClauseMonths
                      ? <p>ℹ️ No break clause set — both parties are locked in until the end date.</p>
                      : <p>✓ Break clause at {form.breakClauseMonths} months detected.</p>}
                    {form.parties.length < 2
                      ? <p>⚠️ Need at least 2 signing parties.</p>
                      : <p>✓ {form.parties.length} signing parties added.</p>}
                  </div>
                </div>
              </div>

              {/* Final summary */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Contract Summary</p>
                <div className="space-y-2 text-sm">
                  {[
                    ['Type',        selectedType?.label],
                    ['Region',      REGIONS.find(r => r.code === form.regionCode)?.name],
                    ['Property',    form.propertyAddress || '—'],
                    ['Parties',     `${form.parties.length} signatories`],
                    ['Duration',    form.startDate && form.endDate ? `${form.startDate} → ${form.endDate}` : '—'],
                    ['Rent',        form.rentAmount ? `${symbol}${Number(form.rentAmount).toLocaleString()} / ${form.paymentFrequency}` : '—'],
                    ['Deposit',     form.depositAmount ? `${symbol}${Number(form.depositAmount).toLocaleString()}` : '—'],
                    ['On-chain',    form.mintOnChain ? `Yes — ${form.networkName}` : 'No'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span className="text-slate-500">{k}</span>
                      <span className="font-medium text-slate-900 text-right max-w-[60%]">{v ?? '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Navigation ──────────────────────────────────── */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button type="button"
              onClick={() => { setError(''); setStep(s => Math.max(0, s - 1)); }}
              className={`btn btn-secondary gap-2 ${step === 0 ? 'invisible' : ''}`}>
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            <button type="button" onClick={next} disabled={isPending}
              className="btn btn-primary gap-2">
              {isPending ? <Spinner size="sm" /> : step < 3 ? (
                <><span>Continue</span><ChevronRight className="w-4 h-4" /></>
              ) : (
                <><Check className="w-4 h-4" /><span>Create Contract</span></>
              )}
            </button>
          </div>
        </div>
        )}
      </div>
    </DashboardShell>
  );
}
