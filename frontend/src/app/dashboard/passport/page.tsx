'use client';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Shield, CheckCircle, Share2, Download, TrendingUp,
  AlertCircle, Clock, CreditCard, Building2, Star,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { api } from '@/lib/api/index';
import { SectionGuide, FieldHelp } from '@/components/ui/HelperText';
import { toast } from 'react-hot-toast';

export default function PassportPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['tenant-passport'],
    queryFn: () => api.get('/tenancies/passport/mine').then(r => r.data),
    staleTime: 60_000,
  });
  const passport = data;

  const download = useMutation({
    mutationFn: () => api.get('/tenancies/passport/pdf', { responseType: 'blob' }),
    onSuccess: (r) => {
      const url = URL.createObjectURL(new Blob([r.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'nextroof-tenant-passport.pdf'; a.click();
      URL.revokeObjectURL(url);
    },
    onError: () => toast.error('Download failed'),
  });

  const share = useMutation({
    mutationFn: (email: string) => api.post('/tenancies/passport/share', { agentEmail: email }),
    onSuccess: () => toast.success('Passport shared successfully. They can view it for 72 hours.'),
    onError: () => toast.error('Failed to share passport'),
  });

  const scoreGrade = (s: number) =>
    s >= 90 ? { label: 'Excellent', color: 'text-green-400', bg: 'bg-green-500/20' } :
    s >= 75 ? { label: 'Good',      color: 'text-teal-400',  bg: 'bg-teal-500/20' } :
    s >= 60 ? { label: 'Fair',      color: 'text-amber-400', bg: 'bg-amber-500/20' } :
              { label: 'Building',  color: 'text-slate-400', bg: 'bg-slate-500/20' };

  const grade = scoreGrade(passport?.score ?? 0);

  const checks = [
    {
      label: 'Identity verified',
      done: passport?.identityVerified,
      help: 'Verified via Onfido photo ID check. Required for Excellent rating.',
      icon: Shield,
    },
    {
      label: 'Open banking linked',
      done: passport?.openBankingLinked,
      help: 'Affordability check via TrueLayer. Shows income without sharing login credentials.',
      icon: Building2,
    },
    {
      label: 'On-time payment rate',
      done: (passport?.onTimePaymentRate ?? 0) >= 95,
      value: passport?.onTimePaymentRate ? `${passport.onTimePaymentRate}%` : '—',
      help: 'Percentage of rent payments made on or before the due date on nextroof.',
      icon: CreditCard,
    },
    {
      label: 'Tenancy length',
      done: (passport?.totalMonthsRented ?? 0) >= 12,
      value: passport?.totalMonthsRented ? `${passport.totalMonthsRented} months` : '—',
      help: 'Longer tenancy history demonstrates reliability to landlords.',
      icon: Clock,
    },
  ];

  const improvements = [
    !passport?.identityVerified     && 'Complete identity verification (+10 pts)',
    !passport?.openBankingLinked    && 'Link open banking affordability check (+8 pts)',
    (passport?.onTimePaymentRate ?? 0) < 95 && 'Maintain 12+ months of on-time payments (+15 pts)',
    (passport?.totalMonthsRented   ?? 0) < 12 && 'Build tenancy history — 12+ months (+7 pts)',
  ].filter(Boolean) as string[];

  return (
    <DashboardShell title="Tenant Passport" subtitle="Your portable rental credit history">
      <div className="page-container max-w-2xl">
        <SectionGuide
          title="What is a Tenant Passport?"
          body="Your Tenant Passport is a verified record of your rental payment history, identity, and affordability. Share it with any landlord or agent on nextroof to reduce referencing from weeks to hours. Your score is automatically calculated from your payment history."
          storageKey="tenant-passport"
        />

        {isLoading ? (
          <div className="card p-12 flex items-center justify-center">
            <span className="spinner w-6 h-6" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Score card */}
            <div className="card p-6 bg-gradient-to-br from-[#0B1F33] to-[#0C3B52]">
              <div className="flex items-center gap-2 mb-5">
                <Shield className="w-5 h-5 text-teal-300" />
                <span className="font-bold text-teal-300">nextroof Tenant Passport</span>
                <FieldHelp
                  text="Scores above 90 are considered 'Excellent' by most landlords on nextroof. The score reflects your payment reliability, identity verification, and tenancy history."
                  position="bottom"
                />
              </div>

              <div className="flex items-center gap-6">
                <div className="text-center">
                  <div className={`w-28 h-28 rounded-2xl flex flex-col items-center justify-center ${grade.bg}`}>
                    <span className={`text-4xl font-black font-mono ${grade.color}`}>
                      {passport?.score ?? '—'}
                    </span>
                    <span className={`text-xs font-bold mt-1 ${grade.color}`}>{grade.label}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">out of 100</p>
                </div>

                <div className="flex-1 space-y-3">
                  {checks.map(({ label, done, value, help, icon: Icon }) => (
                    <div key={label} className="flex items-center gap-3">
                      <Icon className="w-4 h-4 text-slate-500 flex-shrink-0" />
                      <span className="text-sm text-slate-300 flex-1">{label}</span>
                      {value ? (
                        <span className="text-sm font-semibold text-white font-mono">{value}</span>
                      ) : (
                        <span className={`text-xs font-semibold ${done ? 'text-teal-300' : 'text-slate-500'}`}>
                          {done ? 'Verified' : 'Not done'}
                        </span>
                      )}
                      <FieldHelp text={help} position="left" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                onClick={() => download.mutate()}
                disabled={download.isPending}
                className="btn btn-secondary gap-2"
              >
                <Download className="w-4 h-4" />
                {download.isPending ? 'Generating…' : 'Download PDF'}
              </button>
              <button
                onClick={() => {
                  const email = prompt('Enter the agent or landlord email address:');
                  if (email?.includes('@')) share.mutate(email);
                  else if (email) toast.error('Please enter a valid email address');
                }}
                disabled={share.isPending}
                className="btn-teal gap-2"
              >
                <Share2 className="w-4 h-4" />
                {share.isPending ? 'Sharing…' : 'Share with agent'}
              </button>
            </div>

            {/* Payment history */}
            {(passport?.recentPayments?.length ?? 0) > 0 && (
              <div className="card p-5">
                <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                  Payment history
                  <FieldHelp text="Last 12 months of rent payments tracked on nextroof. Payments made outside nextroof are not included." />
                </h3>
                <div className="space-y-1">
                  {passport!.recentPayments.slice(0, 8).map((p: any, i: number) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 py-2 border-b border-slate-100 last:border-0"
                    >
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${p.onTime ? 'bg-green-50' : 'bg-red-50'}`}>
                        {p.onTime
                          ? <CheckCircle className="w-4 h-4 text-green-600" />
                          : <AlertCircle className="w-4 h-4 text-red-500" />
                        }
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-slate-900">
                          £{Number(p.amount).toLocaleString()}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{p.property}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs text-slate-500">
                          {new Date(p.date).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
                        </p>
                        <p className={`text-xs font-semibold ${p.onTime ? 'text-green-600' : 'text-red-600'}`}>
                          {p.onTime ? 'On time' : `${p.daysLate}d late`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* How to improve */}
            {improvements.length > 0 && (
              <div className="card p-5 bg-teal-50 border-teal-100">
                <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-teal-600" />
                  How to improve your score
                </h3>
                <ul className="space-y-2">
                  {improvements.map(item => (
                    <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                      <Star className="w-3.5 h-3.5 text-teal-500 flex-shrink-0 mt-0.5" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
