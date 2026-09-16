'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Shield, Link2, CheckCircle, AlertTriangle, Download, Share2,
  TrendingUp, CreditCard, Banknote, ArrowRight, Lock, RefreshCw,
  Building, Sparkles, Clock, Check,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';

import { Alert, Spinner } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

// ── Types ──────────────────────────────────────────────────────
interface IncomeCategory {
  source:   string;
  monthly:  number;
  currency: string;
  verified: boolean;
}

interface AffordabilityReport {
  id:              string;
  status:          'pending' | 'analysing' | 'complete' | 'error';
  generatedAt:     string;
  expiresAt:       string;
  bankName:        string;
  accountLast4:    string;
  monthsAnalysed:  number;
  monthlyIncome:   number;
  netMonthlyIncome:number;
  monthlyOutgoings:number;
  disposable:      number;
  affordableRent:  number;
  affordableMortgage: number;
  creditUtilisation:  number;
  incomeCategories:   IncomeCategory[];
  passportCode:    string;
  pdfUrl?:         string;
  currency:        string;
}

const PROVIDERS = [
  { id: 'truelayer', name: 'TrueLayer', desc: 'UK, EU banks via FCA-regulated Open Banking', flag: 'GB', regions: ['GB', 'EU'] },
  { id: 'plaid',     name: 'Plaid',     desc: 'US banks and credit unions',                  flag: 'US', regions: ['US'] },
  { id: 'mono',      name: 'Mono',      desc: 'Nigerian banks via CBN Open Banking',          flag: 'NG', regions: ['NG'] },
  { id: 'stitch',    name: 'Stitch',    desc: 'South African banks',                          flag: 'ZA', regions: ['ZA'] },
];

function MetricCard({ label, value, sub, icon: Icon, highlight }: any) {
  return (
    <div className={`stat-card ${highlight ? 'border-2 border-teal-300 bg-teal-50/30' : ''}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className={`stat-value ${highlight ? 'text-teal-700' : ''}`}>{value}</p>
          <p className="stat-label">{label}</p>
          {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
        </div>
        <div className={`p-2 rounded-xl ${highlight ? 'bg-teal-100' : 'bg-slate-100'}`}>
          <Icon className={`w-4 h-4 ${highlight ? 'text-teal-600' : 'text-slate-500'}`} />
        </div>
      </div>
    </div>
  );
}

function IncomeBar({ category, max }: { category: IncomeCategory; max: number }) {
  const pct = max > 0 ? (category.monthly / max) * 100 : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-medium text-slate-700 capitalize">{category.source.replace(/_/g, ' ')}</span>
          <div className="flex items-center gap-1.5">
            {category.verified && <CheckCircle className="w-3 h-3 text-green-500" />}
            <span className="text-xs font-semibold text-slate-900">
              {category.currency}{category.monthly.toLocaleString()}/mo
            </span>
          </div>
        </div>
        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700"
            style={{ width: `${pct}%`, background: 'linear-gradient(90deg, rgb(var(--nr-teal)), rgb(var(--nr-teal-light)))' }} />
        </div>
      </div>
    </div>
  );
}

export default function OpenBankingPage() {
  const [connecting,    setConnecting]    = useState(false);
  const [selectedProv,  setSelectedProv]  = useState<string | null>(null);
  const [showPassport,  setShowPassport]  = useState(false);

  const { data: report, isLoading, refetch } = useQuery<AffordabilityReport | null>({
    queryKey: ['affordability-passport'],
    queryFn: async () => {
      try {
        const r = await (api as any).get('/open-banking/passport');
        return r.data;
      } catch (e: any) {
        if (e?.response?.status === 404) return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });

  const connectMut = useMutation({
    mutationFn: async (provider: string) => {
      const r = await (api as any).post('/open-banking/connect', { provider });
      return r.data;
    },
    onSuccess: (d: any) => {
      if (d?.authUrl) {
        window.location.href = d.authUrl;
      } else {
        toast.success('Bank connected! Analysing your finances…');
        setConnecting(false);
        refetch();
      }
    },
    onError: () => { toast.error('Failed to connect bank'); setConnecting(false); },
  });

  const refreshMut = useMutation({
    mutationFn: () => (api as any).post('/open-banking/refresh'),
    onSuccess: () => { toast.success('Passport refreshed!'); refetch(); },
    onError:   () => toast.error('Failed to refresh'),
  });

  const shareMut = useMutation({
    mutationFn: (recipientEmail: string) => (api as any).post('/open-banking/share', { recipientEmail }),
    onSuccess: () => toast.success('Passport shared securely'),
    onError:   () => toast.error('Failed to share'),
  });

  const sym    = report?.currency === 'NGN' ? '₦' : report?.currency === 'GHS' ? '₵' : report?.currency === 'ZAR' ? 'R' : '£';
  const fmt    = (n: number) => `${sym}${n.toLocaleString()}`;
  const expiry = report?.expiresAt ? new Date(report.expiresAt) : null;
  const expired = expiry ? expiry < new Date() : false;
  const daysLeft = expiry ? Math.max(0, Math.ceil((expiry.getTime() - Date.now()) / 86400000)) : 0;

  return (
    <DashboardShell title="Open Banking Passport" subtitle="Finances">
      <div className="page-container space-y-6 max-w-4xl">

        {/* Header explainer */}
        <div className="card-gradient p-5 text-white">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold mb-1">Affordability Passport</h2>
              <p className="text-white/80 text-sm leading-relaxed">
                Connect your bank account via FCA-regulated Open Banking to generate a cryptographically-signed affordability certificate.
                Share it with landlords or agents instead of payslips — verified in seconds, no documents needed.
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                {['FCA regulated', 'Read-only access', '90-day certificate', 'No credit check'].map(t => (
                  <span key={t} className="text-xs bg-white/15 px-2.5 py-1 rounded-full">{t}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Spinner size="lg" />
          </div>
        ) : !report ? (
          /* ── No passport — connect flow ─────────────────── */
          <div className="space-y-5">
            {!connecting ? (
              <div className="card p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-teal-50 flex items-center justify-center mx-auto mb-4">
                  <Link2 className="w-8 h-8 text-teal-600" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Connect Your Bank</h3>
                <p className="text-sm text-slate-500 mb-6 max-w-sm mx-auto">
                  We&apos;ll analyse 3–6 months of transactions using secure Open Banking APIs. Your credentials are never shared with NextRoof.
                </p>
                <button onClick={() => setConnecting(true)} className="btn btn-primary gap-2">
                  <Building className="w-4 h-4" /> Connect Bank Account
                </button>
                <p className="text-xs text-slate-500 mt-3 flex items-center justify-center gap-1">
                  <Lock className="w-3 h-3" /> 256-bit TLS encryption · Read-only access · GDPR compliant
                </p>
              </div>
            ) : (
              <div className="space-y-4 animate-fade-in">
                <div className="card p-5">
                  <h3 className="text-base font-semibold text-slate-900 mb-1">Select your bank provider</h3>
                  <p className="text-sm text-slate-500 mb-4">Choose the provider that covers your bank</p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {PROVIDERS.map(p => (
                      <button key={p.id}
                        onClick={() => setSelectedProv(p.id)}
                        className={`text-left p-4 rounded-2xl border-2 transition-all ${
                          selectedProv === p.id ? 'border-[rgb(var(--nr-teal))] bg-teal-50' : 'border-slate-200 hover:border-slate-300'
                        }`}>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">{p.flag}</span>
                          <span className="text-sm font-bold text-slate-900">{p.name}</span>
                          {selectedProv === p.id && <Check className="w-4 h-4 text-teal-600 ml-auto" />}
                        </div>
                        <p className="text-xs text-slate-500 leading-snug">{p.desc}</p>
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-3 mt-5 pt-4 border-t border-slate-100">
                    <button onClick={() => setConnecting(false)} className="btn btn-secondary flex-1">
                      Cancel
                    </button>
                    <button
                      onClick={() => selectedProv && connectMut.mutate(selectedProv)}
                      disabled={!selectedProv || connectMut.isPending}
                      className="btn btn-primary flex-1 gap-2">
                      {connectMut.isPending ? <Spinner size="sm" /> : <ArrowRight className="w-4 h-4" />}
                      Connect with {selectedProv ? PROVIDERS.find(p => p.id === selectedProv)?.name : '…'}
                    </button>
                  </div>
                </div>

                {/* Trust signals */}
                <div className="grid sm:grid-cols-3 gap-3">
                  {[
                    { icon: Lock,       title: 'Read-only',          desc: 'We can never move or access your money' },
                    { icon: Shield,     title: 'FCA Regulated',      desc: 'Providers are FCA-authorised PISPs/AISPs' },
                    { icon: Clock,      title: '90-day certificate', desc: 'Passport expires and must be re-issued' },
                  ].map(({ icon: Icon, title, desc }) => (
                    <div key={title} className="card p-4 flex gap-3">
                      <div className="w-8 h-8 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                        <Icon className="w-4 h-4 text-teal-600" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

        ) : (
          /* ── Passport exists ────────────────────────────── */
          <div className="space-y-5 animate-fade-in">
            {/* Status banner */}
            {expired ? (
              <Alert variant="warning">
                Your passport expired on {expiry?.toLocaleDateString('en-GB')}. Reconnect your bank to renew it.
              </Alert>
            ) : (
              <div className="flex items-center justify-between p-4 rounded-2xl bg-green-50 border border-green-200">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="text-sm font-bold text-green-800">Passport Valid</p>
                    <p className="text-xs text-green-700">Expires in {daysLeft} days · Code: <span className="font-mono font-bold">{report.passportCode}</span></p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => refreshMut.mutate()} disabled={refreshMut.isPending}
                    className="btn btn-secondary btn-sm gap-1.5">
                    {refreshMut.isPending ? <Spinner size="sm" /> : <RefreshCw className="w-3.5 h-3.5" />} Refresh
                  </button>
                  {report.pdfUrl && (
                    <a href={report.pdfUrl} download className="btn btn-secondary btn-sm gap-1.5">
                      <Download className="w-3.5 h-3.5" /> PDF
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Analysing banner */}
            {report.status === 'analysing' && (
              <Alert variant="info">
                <div className="flex items-center gap-2">
                  <Spinner size="sm" />
                  Analysing your transactions — this takes 30–60 seconds…
                </div>
              </Alert>
            )}

            {/* Kiki insight */}
            <div className="flex gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <Sparkles className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-amber-700 mb-1">Kiki AI Analysis</p>
                <p className="text-xs text-amber-700 leading-relaxed">
                  Based on {report.monthsAnalysed} months of data, your disposable income supports a maximum rent of {fmt(report.affordableRent)}/month.
                  {report.creditUtilisation < 30
                    ? ' Your credit utilisation is healthy — strong rental application.'
                    : ' Consider reducing credit card balances to strengthen your application.'}
                </p>
              </div>
            </div>

            {/* Key metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard label="Net Monthly Income" value={fmt(report.netMonthlyIncome)} icon={TrendingUp} sub={`Gross: ${fmt(report.monthlyIncome)}`} />
              <MetricCard label="Monthly Outgoings"  value={fmt(report.monthlyOutgoings)} icon={CreditCard}  sub="Bills + subscriptions" />
              <MetricCard label="Max Affordable Rent" value={fmt(report.affordableRent)}  icon={Banknote}   highlight sub="35% of net income" />
              <MetricCard label="Credit Utilisation"  value={`${report.creditUtilisation}%`} icon={CreditCard} sub={report.creditUtilisation < 30 ? 'Healthy ✓' : 'Review advised'} />
            </div>

            {/* Income breakdown */}
            <div className="card p-5">
              <h3 className="section-title mb-4">Income Breakdown</h3>
              <div className="space-y-3">
                {(report.incomeCategories ?? []).map(cat => (
                  <IncomeBar key={cat.source} category={cat}
                    max={Math.max(...(report.incomeCategories ?? []).map(c => c.monthly))} />
                ))}
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
                <CheckCircle className="w-3.5 h-3.5 text-green-500" />
                Analysed {report.monthsAnalysed} months from {report.bankName} (••••{report.accountLast4})
              </div>
            </div>

            {/* Share passport */}
            <div className="card p-5">
              <h3 className="section-title mb-1">Share Passport</h3>
              <p className="text-sm text-slate-500 mb-4">
                Send a secure, read-only link to a landlord or agent. They&apos;ll see your affordability score without any sensitive financial data.
              </p>
              <SharePassportForm onShare={email => shareMut.mutate(email)} sharing={shareMut.isPending} />
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

function SharePassportForm({ onShare, sharing }: { onShare: (email: string) => void; sharing: boolean }) {
  const [email, setEmail] = useState('');
  return (
    <div className="flex gap-2">
      <input
        type="email"
        className="input flex-1"
        value={email}
        onChange={e => setEmail(e.target.value)}
        placeholder="agent@example.com"
        onKeyDown={e => { if (e.key === 'Enter' && email) { onShare(email); setEmail(''); } }}
      />
      <button
        onClick={() => { if (email) { onShare(email); setEmail(''); } }}
        disabled={!email || sharing}
        className="btn btn-primary gap-2">
        {sharing ? <Spinner size="sm" /> : <Share2 className="w-4 h-4" />}
        Share
      </button>
    </div>
  );
}
