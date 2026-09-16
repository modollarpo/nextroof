'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Alert, Spinner } from '@/components/ui/index';
import { createLead } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import {
  User, Home, Star, ChevronRight, ChevronLeft, Check,
  Phone, Mail, Building, Globe2, Sparkles,
} from 'lucide-react';

// ── Step indicator ─────────────────────────────────────────────
const STEPS = [
  { icon: User,     label: 'Contact'      },
  { icon: Home,     label: 'Requirements' },
  { icon: Star,     label: 'Qualify'      },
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
              current ? 'text-white'          :
              done    ? 'text-teal-600'       : 'text-slate-500'
            }`}
              style={current ? { background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' } : {}}>
              {done
                ? <Check className="w-4 h-4 flex-shrink-0" />
                : <s.icon className="w-4 h-4 flex-shrink-0" />}
              <span className="hidden sm:inline">{s.label}</span>
              <span className="text-xs ml-1 opacity-60">{i + 1}/{STEPS.length}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mx-1 rounded-full transition-all ${done ? 'bg-teal-400' : 'bg-slate-200'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Intent badge selector ──────────────────────────────────────
const INTENTS = [
  { value: 'buy',   label: 'Buy',         icon: Home,     color: 'blue' },
  { value: 'rent',  label: 'Rent',        icon: Building, color: 'teal' },
  { value: 'sell',  label: 'Sell',        icon: Star,     color: 'amber' },
  { value: 'invest',label: 'Invest',      icon: Globe2,   color: 'purple' },
];

const SOURCE_OPTIONS = ['Website', 'Referral', 'Social Media', 'Walk-in', 'Cold Call', 'Portal', 'Event', 'WhatsApp', 'Other'];
const REGIONS        = ['United Kingdom', 'Nigeria', 'Ghana', 'Kenya', 'South Africa', 'United States'];
const PROPERTY_TYPES = ['Flat / Apartment', 'House', 'Bungalow', 'Maisonette', 'Studio', 'Commercial', 'Land'];
const CURRENCIES     = [{ code: 'GBP', symbol: '£' }, { code: 'NGN', symbol: '₦' }, { code: 'GHS', symbol: '₵' }, { code: 'KES', symbol: 'KSh' }, { code: 'ZAR', symbol: 'R' }, { code: 'USD', symbol: '$' }];

// ── Form state type ────────────────────────────────────────────
interface LeadForm {
  // Step 0 — Contact
  firstName: string; lastName: string; email: string; phone: string;
  preferredContact: string; source: string; notes: string;
  // Step 1 — Requirements
  intent: string; region: string; propertyTypes: string[];
  minBeds: string; maxBeds: string;
  budgetMin: string; budgetMax: string; budgetCurrency: string;
  mustHaves: string; niceToHaves: string;
  timeline: string;
  // Step 2 — Qualify
  score: number; stage: string; agentNotes: string;
  followUpDate: string; followUpMethod: string;
}

const INITIAL: LeadForm = {
  firstName: '', lastName: '', email: '', phone: '',
  preferredContact: 'email', source: 'Website', notes: '',
  intent: 'buy', region: 'United Kingdom', propertyTypes: [],
  minBeds: '', maxBeds: '', budgetMin: '', budgetMax: '', budgetCurrency: 'GBP',
  mustHaves: '', niceToHaves: '', timeline: 'flexible',
  score: 50, stage: 'new', agentNotes: '', followUpDate: '', followUpMethod: 'email',
};

export default function NewLeadPage() {
  const router = useRouter();
  const [step,    setStep]    = useState(0);
  const [form,    setForm]    = useState<LeadForm>(INITIAL);
  const [error,   setError]   = useState('');
  const [success, setSuccess] = useState(false);

  const set = (k: keyof LeadForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));

  const toggleType = (t: string) =>
    setForm(p => ({ ...p, propertyTypes: p.propertyTypes.includes(t) ? p.propertyTypes.filter(x => x !== t) : [...p.propertyTypes, t] }));

  const { mutate, isPending } = useMutation({
    mutationFn: () => createLead({
      client: { firstName: form.firstName, lastName: form.lastName, email: form.email, phone: form.phone },
      intent: form.intent, source: form.source.toLowerCase().replace(/ /g, '_'),
      region: form.region, propertyTypes: form.propertyTypes,
      minBeds: form.minBeds ? Number(form.minBeds) : undefined,
      maxBeds: form.maxBeds ? Number(form.maxBeds) : undefined,
      budget: form.budgetMax ? Number(form.budgetMax) : undefined,
      budgetMin: form.budgetMin ? Number(form.budgetMin) : undefined,
      budgetCurrency: form.budgetCurrency,
      mustHaves: form.mustHaves, niceToHaves: form.niceToHaves,
      timeline: form.timeline, score: form.score, stage: form.stage,
      notes: form.notes, agentNotes: form.agentNotes,
      followUpDate: form.followUpDate || undefined,
      followUpMethod: form.followUpMethod,
      preferredContact: form.preferredContact,
    }),
    onSuccess: () => { setSuccess(true); toast.success('Lead created!'); setTimeout(() => router.push('/dashboard/crm'), 1200); },
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Failed to create lead'),
  });

  function validateStep(): string {
    if (step === 0) {
      if (!form.firstName.trim()) return 'First name is required';
      if (!form.lastName.trim())  return 'Last name is required';
      if (!form.email.trim() && !form.phone.trim()) return 'Provide at least email or phone';
      if (form.email && !/\S+@\S+\.\S+/.test(form.email)) return 'Invalid email address';
    }
    if (step === 1) {
      if (!form.intent) return 'Select an intent';
    }
    return '';
  }

  function next() {
    const err = validateStep();
    if (err) { setError(err); return; }
    setError('');
    if (step < 2) setStep(s => s + 1);
    else mutate();
  }

  const curr = CURRENCIES.find(c => c.code === form.budgetCurrency) ?? CURRENCIES[0];

  return (
    <DashboardShell title="New Lead" subtitle="CRM">
      <div className="page-container max-w-2xl">
        <StepBar step={step} />

        {error && <Alert variant="error">{error}</Alert>}

        {success ? (
          <div className="card p-12 text-center animate-fade-in">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 text-white"
              style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
              <Check className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Lead Created!</h2>
            <p className="text-slate-500 text-sm">Redirecting to the CRM pipeline…</p>
          </div>
        ) : (

        <div className="card p-6 space-y-5">
          {/* ── STEP 0: Contact ───────────────────────────── */}
          {step === 0 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-0.5">Contact Information</h2>
                <p className="text-sm text-slate-500">Who is this lead? Add as much as you know.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">First name <span className="text-red-500">*</span></label>
                  <input className="input" value={form.firstName} onChange={set('firstName')} placeholder="Ada" />
                </div>
                <div>
                  <label className="label">Last name <span className="text-red-500">*</span></label>
                  <input className="input" value={form.lastName} onChange={set('lastName')} placeholder="Okafor" />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input type="email" className="input pl-9" value={form.email} onChange={set('email')} placeholder="ada@example.com" />
                  </div>
                </div>
                <div>
                  <label className="label">Phone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input type="tel" className="input pl-9" value={form.phone} onChange={set('phone')} placeholder="+44 7700 000000" />
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Preferred contact</label>
                  <select className="select" value={form.preferredContact} onChange={set('preferredContact')}>
                    <option value="email">Email</option>
                    <option value="phone">Phone call</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="sms">SMS</option>
                  </select>
                </div>
                <div>
                  <label className="label">Lead source</label>
                  <select className="select" value={form.source} onChange={set('source')}>
                    {SOURCE_OPTIONS.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Initial notes</label>
                <textarea className="textarea" rows={3} value={form.notes} onChange={set('notes')}
                  placeholder="How did the conversation start? Any context…" />
              </div>
            </div>
          )}

          {/* ── STEP 1: Requirements ──────────────────────── */}
          {step === 1 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-0.5">Property Requirements</h2>
                <p className="text-sm text-slate-500">What is this lead looking for?</p>
              </div>

              {/* Intent */}
              <div>
                <label className="label">Intent <span className="text-red-500">*</span></label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {INTENTS.map(({ value, label, icon: Icon }) => (
                    <button key={value} type="button" onClick={() => setForm(p => ({ ...p, intent: value }))}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 text-sm font-medium transition-all ${
                        form.intent === value
                          ? 'border-[rgb(var(--nr-teal))] bg-teal-50 text-teal-700'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}>
                      <Icon className="w-5 h-5" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Region */}
              <div>
                <label className="label">Target region</label>
                <select className="select" value={form.region} onChange={set('region')}>
                  {REGIONS.map(r => <option key={r}>{r}</option>)}
                </select>
              </div>

              {/* Property type */}
              <div>
                <label className="label">Property type(s)</label>
                <div className="flex flex-wrap gap-2">
                  {PROPERTY_TYPES.map(t => (
                    <button key={t} type="button" onClick={() => toggleType(t)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                        form.propertyTypes.includes(t)
                          ? 'border-teal-500 bg-teal-50 text-teal-700'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Beds */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Min bedrooms</label>
                  <input type="number" min={0} max={20} className="input" value={form.minBeds} onChange={set('minBeds')} placeholder="e.g. 2" />
                </div>
                <div>
                  <label className="label">Max bedrooms</label>
                  <input type="number" min={0} max={20} className="input" value={form.maxBeds} onChange={set('maxBeds')} placeholder="e.g. 4" />
                </div>
              </div>

              {/* Budget */}
              <div>
                <label className="label">Budget range</label>
                <div className="flex gap-2">
                  <select className="select w-28 flex-shrink-0" value={form.budgetCurrency} onChange={set('budgetCurrency')}>
                    {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                  <input type="number" className="input flex-1" value={form.budgetMin} onChange={set('budgetMin')} placeholder={`Min (${curr.symbol})`} />
                  <input type="number" className="input flex-1" value={form.budgetMax} onChange={set('budgetMax')} placeholder={`Max (${curr.symbol})`} />
                </div>
              </div>

              {/* Timeline */}
              <div>
                <label className="label">Timeline</label>
                <select className="select" value={form.timeline} onChange={set('timeline')}>
                  <option value="asap">ASAP</option>
                  <option value="1_month">Within 1 month</option>
                  <option value="3_months">1–3 months</option>
                  <option value="6_months">3–6 months</option>
                  <option value="flexible">Flexible</option>
                </select>
              </div>

              {/* Must-haves */}
              <div>
                <label className="label">Must-haves</label>
                <input className="input" value={form.mustHaves} onChange={set('mustHaves')} placeholder="Garden, parking, good schools nearby…" />
              </div>
              <div>
                <label className="label">Nice-to-haves</label>
                <input className="input" value={form.niceToHaves} onChange={set('niceToHaves')} placeholder="Home office, en-suite, south-facing…" />
              </div>
            </div>
          )}

          {/* ── STEP 2: Qualify ───────────────────────────── */}
          {step === 2 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h2 className="text-base font-bold text-slate-900 mb-0.5">Qualify & Assign</h2>
                <p className="text-sm text-slate-500">Score this lead and plan your first follow-up.</p>
              </div>

              {/* Score slider */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label mb-0">Lead score</label>
                  <div className={`text-sm font-bold tabular-nums px-2.5 py-1 rounded-lg ${
                    form.score >= 70 ? 'bg-green-50 text-green-700' :
                    form.score >= 40 ? 'bg-amber-50 text-amber-700' :
                    'bg-slate-100 text-slate-600'
                  }`}>{form.score}/100</div>
                </div>
                <input type="range" min={0} max={100} step={5} value={form.score}
                  onChange={e => setForm(p => ({ ...p, score: Number(e.target.value) }))}
                  className="w-full accent-teal-500" />
                <div className="flex justify-between text-xs text-slate-500 mt-1">
                  <span>Cold</span><span>Warm</span><span>Hot </span>
                </div>
              </div>

              {/* Kiki suggestion */}
              <div className="flex gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <Sparkles className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-700 mb-0.5">Kiki AI Suggestion</p>
                  <p className="text-xs text-amber-700 leading-relaxed">
                    {form.timeline === 'asap' || form.timeline === '1_month'
                      ? 'High urgency timeline detected — bump score to 70+ and follow up within 24 hours.'
                      : form.budgetMax && Number(form.budgetMax) > 500000
                      ? 'High-value budget detected — prioritise this lead and assign to a senior agent.'
                      : 'Set a follow-up within 3 business days to keep this lead warm.'}
                  </p>
                </div>
              </div>

              {/* Pipeline stage */}
              <div>
                <label className="label">Pipeline stage</label>
                <select className="select" value={form.stage} onChange={set('stage')}>
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="qualified">Qualified</option>
                  <option value="proposal">Proposal sent</option>
                  <option value="negotiation">Negotiation</option>
                </select>
              </div>

              {/* Follow-up */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Follow-up date</label>
                  <input type="date" className="input" value={form.followUpDate} onChange={set('followUpDate')}
                    min={new Date().toISOString().slice(0, 10)} />
                </div>
                <div>
                  <label className="label">Follow-up method</label>
                  <select className="select" value={form.followUpMethod} onChange={set('followUpMethod')}>
                    <option value="email">Email</option>
                    <option value="phone">Phone call</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="in_person">In person</option>
                  </select>
                </div>
              </div>

              {/* Agent notes */}
              <div>
                <label className="label">Agent notes (internal)</label>
                <textarea className="textarea" rows={4} value={form.agentNotes} onChange={set('agentNotes')}
                  placeholder="Qualification notes, red flags, context for handoff…" />
                <p className="input-hint">Visible only to agents — not shared with the client</p>
              </div>

              {/* Summary */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Lead Summary</p>
                {[
                  ['Name',    `${form.firstName} ${form.lastName}`],
                  ['Contact', form.email || form.phone],
                  ['Intent',  form.intent],
                  ['Region',  form.region],
                  ['Budget',  form.budgetMax ? `${curr.symbol}${Number(form.budgetMax).toLocaleString()}` : 'Not specified'],
                  ['Timeline', form.timeline.replace(/_/g, ' ')],
                ].map(([k, v]) => v ? (
                  <div key={k} className="flex justify-between">
                    <span className="text-slate-500">{k}</span>
                    <span className="font-medium text-slate-900 capitalize">{v}</span>
                  </div>
                ) : null)}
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
              {isPending ? <Spinner size="sm" /> : step < 2 ? (
                <><span>Continue</span><ChevronRight className="w-4 h-4" /></>
              ) : (
                <><Check className="w-4 h-4" /><span>Create Lead</span></>
              )}
            </button>
          </div>
        </div>
        )}
      </div>
    </DashboardShell>
  );
}
