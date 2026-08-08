'use client';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Shield, Download, Trash2, FileJson, AlertTriangle,
  CheckCircle, Info, ExternalLink, Clock,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { useAuthStore } from '@/stores/auth.store';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { SectionGuide, FieldHelp, InlineHint, FormLabel } from '@/components/ui/HelperText';

export default function GdprPage() {
  const user = useAuthStore(s => s.user);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [reason, setReason] = useState('');
  const [step, setStep] = useState<'idle' | 'confirm' | 'done'>('idle');

  const exportSAR = useMutation({
    mutationFn: () => api.get('/gdpr/export', { responseType: 'blob' }),
    onSuccess: (r) => {
      const url = URL.createObjectURL(new Blob([r.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `nextroof-data-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Data export downloaded');
    },
    onError: () => toast.error('Export failed'),
  });

  const exportPortable = useMutation({
    mutationFn: () => api.get('/gdpr/portability', { responseType: 'blob' }),
    onSuccess: (r) => {
      const url = URL.createObjectURL(new Blob([r.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `nextroof-portable-${Date.now()}.json`;
      a.click();
    },
    onError: () => toast.error('Portability export failed'),
  });

  const requestErasure = useMutation({
    mutationFn: () => api.post('/gdpr/erasure', { confirmEmail, reason }),
    onSuccess: (r) => {
      if (r.data.success) {
        setStep('done');
        toast.success('Erasure request submitted');
      } else if (r.data.blocked) {
        r.data.blockers?.forEach((b: string) => toast.error(b, { duration: 5000 }));
      } else {
        toast.error(r.data.message);
      }
    },
    onError: () => toast.error('Failed to submit erasure request'),
  });

  const retained = [
    { item: 'Tenancy records',               period: '6 years',     basis: 'UK Landlord & Tenant Act' },
    { item: 'Financial transaction records', period: '7 years',     basis: 'HMRC financial record-keeping' },
    { item: 'Anonymised audit logs',         period: '3 years',     basis: 'Fraud prevention (legitimate interest)' },
    { item: 'Blockchain-anchored documents', period: 'Permanent',   basis: 'Technical limitation — immutable ledger' },
  ];

  return (
    <DashboardShell
      title="Privacy & Data Rights"
      subtitle="Manage your personal data under UK GDPR"
    >
      <div className="page-container max-w-3xl space-y-8">
        <SectionGuide
          title="Your rights under UK GDPR"
          body="nextroof Limited is the Data Controller (ICO registered). You have rights to access, port, and erase your data. All requests are fulfilled within 30 days. For questions email privacy@nextroof.co.uk"
          storageKey="gdpr-rights"
        />

        {/* Rights overview banner */}
        <div className="flex gap-3 p-4 bg-blue-50 border border-blue-200 rounded-2xl">
          <Shield className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-blue-800 leading-relaxed">
            <strong>ICO registered Data Controller.</strong>{' '}
            Questions or complaints:{' '}
            <a href="mailto:privacy@nextroof.co.uk" className="font-semibold underline">
              privacy@nextroof.co.uk
            </a>{' '}
            or file a complaint with the{' '}
            <a href="https://ico.org.uk" target="_blank" rel="noopener noreferrer" className="underline">
              ICO <ExternalLink className="inline w-3 h-3" />
            </a>
          </p>
        </div>

        {/* Access & Portability */}
        <section>
          <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            Access your data
            <FieldHelp
              text="You can request your data at any time, free of charge. We fulfil within 30 days (usually same day)."
              position="right"
            />
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="card p-5">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                  <Download className="w-4.5 h-4.5 text-teal-600" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-slate-900">
                    Subject Access Request
                    <span className="ml-1.5 text-xs font-normal text-slate-400">Art. 15</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Full export of all personal data nextroof holds about you — profile, transactions, messages, contracts.
                  </p>
                </div>
              </div>
              <button
                onClick={() => exportSAR.mutate()}
                disabled={exportSAR.isPending}
                className="btn btn-secondary btn-sm w-full gap-2"
              >
                {exportSAR.isPending ? <span className="spinner w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                Download my data (JSON)
              </button>
            </div>

            <div className="card p-5">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-9 h-9 rounded-xl bg-purple-50 flex items-center justify-center flex-shrink-0">
                  <FileJson className="w-4.5 h-4.5 text-purple-600" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-slate-900">
                    Data Portability
                    <span className="ml-1.5 text-xs font-normal text-slate-400">Art. 20</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Machine-readable format suitable for transfer to another service or controller.
                  </p>
                </div>
              </div>
              <button
                onClick={() => exportPortable.mutate()}
                disabled={exportPortable.isPending}
                className="btn btn-secondary btn-sm w-full gap-2"
              >
                {exportPortable.isPending ? <span className="spinner w-3.5 h-3.5" /> : <FileJson className="w-3.5 h-3.5" />}
                Download portable data
              </button>
            </div>
          </div>
        </section>

        {/* Retention table */}
        <section>
          <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
            What we&apos;re legally required to retain
            <FieldHelp
              text="Even after account deletion, these records must be kept by law. They are anonymised as much as possible."
              position="right"
            />
          </h2>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {['Data type', 'Retention period', 'Legal basis'].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-xs font-bold text-slate-400 uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {retained.map(r => (
                  <tr key={r.item} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3 font-medium text-slate-900">{r.item}</td>
                    <td className="px-4 py-3 text-slate-500 font-mono text-xs">{r.period}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{r.basis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right to Erasure */}
        <section>
          <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-red-500" />
            Right to Erasure
            <span className="text-xs font-normal text-slate-400">Art. 17</span>
            <FieldHelp
              text="Erasure requests are processed within 30 days. Some data is retained by law (see table above)."
              position="right"
            />
          </h2>

          {step === 'done' ? (
            <div className="flex gap-3 p-4 bg-green-50 border border-green-200 rounded-2xl">
              <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
              <p className="text-sm text-green-800">
                <strong>Request received.</strong> Your account and personal data will be deleted
                within 30 days. A confirmation will be sent to <strong>{user?.email}</strong>.
              </p>
            </div>
          ) : step === 'confirm' ? (
            <div className="card p-5 border-red-200 bg-red-50/50">
              <div className="flex gap-3 mb-4">
                <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-800 leading-relaxed">
                  <strong>This is irreversible.</strong> Your profile, messages, saved searches, and
                  all personal data will be permanently deleted (subject to legal retention above).
                </p>
              </div>
              <div className="space-y-4">
                <div>
                  <FormLabel required help="Required for regulatory record-keeping.">
                    Reason for deletion
                  </FormLabel>
                  <select value={reason} onChange={e => setReason(e.target.value)} className="select w-full">
                    <option value="">Select a reason…</option>
                    <option value="no_longer_using">I no longer use nextroof</option>
                    <option value="privacy_concerns">Privacy concerns</option>
                    <option value="switching_platform">Switching to another platform</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <FormLabel required help="Type your account email to confirm this irreversible action.">
                    Confirm your email: <span className="font-mono text-slate-400 font-normal">{user?.email}</span>
                  </FormLabel>
                  <input
                    type="email"
                    value={confirmEmail}
                    onChange={e => setConfirmEmail(e.target.value)}
                    placeholder={user?.email ?? 'your@email.com'}
                    className="input w-full"
                  />
                  <InlineHint text="Type your exact email address to confirm deletion." type="warning" />
                </div>
                <div className="flex gap-2 pt-1">
                  <button onClick={() => setStep('idle')} className="btn btn-secondary btn-sm">
                    Cancel
                  </button>
                  <button
                    onClick={() => requestErasure.mutate()}
                    disabled={!confirmEmail || !reason || requestErasure.isPending}
                    className="btn btn-sm gap-2 bg-red-600 hover:bg-red-700 text-white border-red-600 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {requestErasure.isPending ? 'Submitting…' : 'Permanently delete my account'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="card p-5">
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Request deletion of your nextroof account and all personal data. This will be
                processed within 30 days. Some data is retained for legal compliance (see table above).
              </p>
              <button
                onClick={() => setStep('confirm')}
                className="btn btn-sm gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Request account deletion
              </button>
            </div>
          )}
        </section>

        <div className="flex flex-wrap gap-4 pt-1 text-sm">
          <a href="/privacy" className="text-teal-600 hover:text-teal-700 flex items-center gap-1">
            Privacy Policy <ExternalLink className="w-3 h-3" />
          </a>
          <a href="mailto:privacy@nextroof.co.uk" className="text-teal-600 hover:text-teal-700">
            Contact DPO
          </a>
          <a
            href="https://ico.org.uk/make-a-complaint"
            target="_blank"
            rel="noopener noreferrer"
            className="text-teal-600 hover:text-teal-700 flex items-center gap-1"
          >
            Report to ICO <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </DashboardShell>
  );
}
