'use client';

import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Shield, ShieldCheck, KeyRound, Loader2, Smartphone } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Input } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function SecuritySettingsPage() {
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [secret, setSecret] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [code, setCode] = useState('');

  useEffect(() => {
    api.get('/auth/me')
      .then(r => setMfaEnabled(!!r.data?.mfaEnabled))
      .catch(() => setMfaEnabled(false))
      .finally(() => setLoadingStatus(false));
  }, []);

  const setupMfa = useMutation({
    mutationFn: async () => {
      const r = await api.post('/auth/mfa/setup');
      setSecret(r.data.secret);
      setQrCodeUrl(r.data.qrCodeUrl);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed to start MFA setup'),
  });

  const confirmMfa = useMutation({
    mutationFn: async (token: string) => {
      await api.post('/auth/mfa/confirm', { token });
    },
    onSuccess: () => {
      setMfaEnabled(true); setSecret(''); setQrCodeUrl(''); setCode('');
      toast.success('Two-factor authentication enabled');
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Invalid code. Please try again.'),
  });

  const disableMfa = useMutation({
    mutationFn: async (token: string) => {
      await api.post('/auth/mfa/disable', { token });
    },
    onSuccess: () => {
      setMfaEnabled(false); setCode(''); toast.success('Two-factor authentication disabled');
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Invalid code. Please try again.'),
  });

  return (
    <DashboardShell title="Security">
      <div className="page-container max-w-3xl">
        <div className="card p-6 space-y-6">
          <div className="flex items-start gap-4">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${mfaEnabled ? 'bg-teal-50' : 'bg-slate-100'}`}>
              {mfaEnabled ? <ShieldCheck className="w-5 h-5 text-teal-600" /> : <Shield className="w-5 h-5 text-slate-500" />}
            </div>
            <div>
              <h3 className="font-semibold">Two-factor authentication (MFA)</h3>
              <p className="text-sm text-slate-500 mt-0.5">
                {mfaEnabled
                  ? 'Your account is protected with an authenticator app.'
                  : 'Add an extra layer of security to your account with an authenticator app.'}
              </p>
            </div>
            {!loadingStatus && (
              <span className={`ml-auto text-xs font-semibold px-2.5 py-1 rounded-full ${mfaEnabled ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-700'}`}>
                {mfaEnabled ? 'Enabled' : 'Not enabled'}
              </span>
            )}
          </div>

          {!mfaEnabled && !secret && !loadingStatus && (
            <Button variant="primary" onClick={() => setupMfa.mutate()} loading={setupMfa.isPending}>
              <Smartphone className="w-4 h-4 mr-2" /> Set up MFA
            </Button>
          )}

          {!mfaEnabled && secret && (
            <div className="space-y-5 border-t pt-5 border-slate-100">
              <div className="grid sm:grid-cols-[auto_1fr] items-center gap-5">
                {qrCodeUrl && <img src={qrCodeUrl} alt="Scan this QR code with your authenticator app" className="w-40 h-40 rounded-lg border border-slate-200" />}
                <div className="text-sm text-slate-600 space-y-1.5">
                  <p className="flex items-center gap-2"><KeyRound className="w-4 h-4 text-teal-600" /> 1. Scan the QR code with Google Authenticator, Authy or a similar app.</p>
                  <p className="flex items-center gap-2"><Smartphone className="w-4 h-4 text-teal-600" /> 2. Or enter this code manually: <code className="font-mono text-xs bg-slate-100 px-2 py-1 rounded">{secret}</code></p>
                  <p className="flex items-center gap-2"><Shield className="w-4 h-4 text-teal-600" /> 3. Enter the 6-digit code below to activate.</p>
                </div>
              </div>
              <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={e => { e.preventDefault(); if (code.length === 6) confirmMfa.mutate(code); }}
              >
                <div className="w-40">
                  <Input label="6-digit code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" autoFocus />
                </div>
                <Button variant="primary" type="submit" disabled={code.length !== 6} loading={confirmMfa.isPending}>
                  {confirmMfa.isPending ? 'Activating…' : 'Activate MFA'}
                </Button>
                <Button variant="ghost" type="button" onClick={() => { setSecret(''); setQrCodeUrl(''); setCode(''); }}>
                  Cancel
                </Button>
              </form>
            </div>
          )}

          {mfaEnabled && (
            <div className="border-t pt-5 border-slate-100">
              <p className="text-sm text-slate-600 mb-3">To disable MFA, enter the current 6-digit code from your authenticator app.</p>
              <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={e => { e.preventDefault(); if (code.length === 6) disableMfa.mutate(code); }}
              >
                <div className="w-40">
                  <Input label="6-digit code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" />
                </div>
                <Button variant="secondary" type="submit" disabled={code.length !== 6} loading={disableMfa.isPending}>
                  Disable MFA
                </Button>
              </form>
            </div>
          )}

          {loadingStatus && (
            <div className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="w-4 h-4 animate-spin" /> Checking security status…</div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}