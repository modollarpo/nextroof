'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import {
  Shield, Smartphone, Key, LogOut, Eye, EyeOff, Loader2,
  CheckCircle, AlertTriangle, Monitor, Globe, Clock, Trash2,
  Lock, RefreshCw, Copy, QrCode,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge } from '@/components/ui/index';
import {
  getMfaSetup, confirmMfaSetup, disableMfaSetup, changePassword,
  getActiveSessions, revokeSession, revokeAllSessions,
} from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

// ── Section wrapper ────────────────────────────────────────
function Section({ title, description, icon: Icon, children }: {
  title: string; description: string; icon: any; children: React.ReactNode;
}) {
  return (
    <div className="card p-6">
      <div className="flex items-start gap-4 mb-5">
        <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
          <Icon className="w-5 h-5 text-teal-600" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900">{title}</h3>
          <p className="text-sm text-slate-500 mt-0.5">{description}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

export default function SecurityPage() {
  const user = useAuthStore(s => s.user);
  const qc   = useQueryClient();

  // ── MFA state ─────────────────────────────────────────────
  const [mfaStep,    setMfaStep]    = useState<'idle' | 'setup' | 'confirm' | 'done' | 'disable'>('idle');
  const [mfaData,    setMfaData]    = useState<{ secret: string; qrCodeUrl: string } | null>(null);
  const [totpCode,   setTotpCode]   = useState('');
  const [showSecret, setShowSecret] = useState(false);

  // ── Password state ────────────────────────────────────────
  const [pwForm,    setPwForm]    = useState({ current: '', next: '', confirm: '' });
  const [showPw,    setShowPw]    = useState({ current: false, next: false });
  const [pwError,   setPwError]   = useState('');

  // ── Sessions ──────────────────────────────────────────────
  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ['active-sessions'],
    queryFn:  getActiveSessions,
    staleTime: 30_000,
  });

  // ── MFA setup mutation ────────────────────────────────────
  const { mutate: startMfa, isPending: startingMfa } = useMutation({
    mutationFn: getMfaSetup,
    onSuccess: (data) => { setMfaData(data); setMfaStep('setup'); },
    onError:   () => toast.error('Failed to initiate MFA setup'),
  });

  const { mutate: confirmMfa, isPending: confirmingMfa } = useMutation({
    mutationFn: () => confirmMfaSetup(totpCode),
    onSuccess: () => { setMfaStep('done'); toast.success('MFA enabled successfully'); },
    onError:   () => toast.error('Invalid code. Please try again.'),
  });

  const { mutate: disableMfa, isPending: disablingMfa } = useMutation({
    mutationFn: () => disableMfaSetup(totpCode),
    onSuccess: () => { setMfaStep('idle'); setTotpCode(''); toast.success('MFA disabled'); },
    onError:   () => toast.error('Invalid code. Please try again.'),
  });

  // ── Password change mutation ──────────────────────────────
  const { mutate: doChangePassword, isPending: changingPw } = useMutation({
    mutationFn: () => changePassword({ currentPassword: pwForm.current, newPassword: pwForm.next }),
    onSuccess: () => {
      toast.success('Password updated');
      setPwForm({ current: '', next: '', confirm: '' });
      setPwError('');
    },
    onError: (err: any) => setPwError(err.response?.data?.message ?? 'Failed to update password'),
  });

  // ── Session mutations ─────────────────────────────────────
  const { mutate: killSession } = useMutation({
    mutationFn: revokeSession,
    onSuccess: () => { toast.success('Session revoked'); qc.invalidateQueries({ queryKey: ['active-sessions'] }); },
  });

  const { mutate: killAll, isPending: killingAll } = useMutation({
    mutationFn: revokeAllSessions,
    onSuccess: () => { toast.success('All other sessions revoked'); qc.invalidateQueries({ queryKey: ['active-sessions'] }); },
  });

  const handlePasswordSubmit = () => {
    setPwError('');
    if (!pwForm.current) { setPwError('Current password required'); return; }
    if (pwForm.next.length < 8) { setPwError('New password must be at least 8 characters'); return; }
    if (pwForm.next !== pwForm.confirm) { setPwError('Passwords do not match'); return; }
    doChangePassword();
  };

  const copySecret = () => {
    if (mfaData?.secret) {
      navigator.clipboard.writeText(mfaData.secret);
      toast.success('Secret copied');
    }
  };

  const sessionsList: any[] = sessions?.results ?? sessions ?? [];

  return (
    <DashboardShell title="Security" subtitle="Manage authentication, MFA, and active sessions">
      <div className="page-container max-w-2xl space-y-6">

        {/* ── MFA ─────────────────────────────────────────── */}
        <Section
          icon={Smartphone}
          title="Two-Factor Authentication"
          description="Add an extra layer of security using an authenticator app (Google Authenticator, Authy, 1Password).">

          {mfaStep === 'idle' && (
            <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl border border-amber-100">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-amber-800 text-sm">MFA not enabled</p>
                  <p className="text-xs text-amber-600 mt-0.5">Your account is less secure without 2FA</p>
                </div>
              </div>
              <button onClick={() => startMfa()} disabled={startingMfa}
                className="btn-primary btn-sm gap-2">
                {startingMfa ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Shield className="w-3.5 h-3.5" />}
                Enable MFA
              </button>
            </div>
          )}

          {mfaStep === 'setup' && mfaData && (
            <div className="space-y-5">
              <div className="p-4 bg-teal-50 rounded-xl border border-teal-100">
                <p className="text-sm font-semibold text-teal-800 mb-1">Step 1 — Scan QR code</p>
                <p className="text-xs text-teal-600 mb-4">Open your authenticator app and scan the code below</p>
                <div className="flex justify-center">
                  {/* QR code displayed as data URL from backend */}
                  {mfaData.qrCodeUrl.startsWith('data:') ? (
                    <Image src={mfaData.qrCodeUrl} alt="MFA QR Code" width={176} height={176} className="rounded-xl border-4 border-white shadow-md" unoptimized />
                  ) : (
                    <div className="w-44 h-44 rounded-xl border-4 border-white shadow-md bg-white flex items-center justify-center">
                      <QrCode className="w-12 h-12 text-slate-300" />
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <p className="text-sm font-semibold text-slate-700 mb-2">Can&apos;t scan? Enter manually</p>
                <div className="flex items-center gap-2">
                  <code className={`flex-1 text-xs font-mono bg-white border border-slate-200 rounded-lg px-3 py-2 ${showSecret ? '' : 'blur-sm'}`}>
                    {mfaData.secret}
                  </code>
                  <button onClick={() => setShowSecret(s => !s)}
                    className="p-2 rounded-lg hover:bg-slate-200 text-slate-500 transition-colors">
                    {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button onClick={copySecret} className="p-2 rounded-lg hover:bg-slate-200 text-slate-500 transition-colors">
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700 mb-2">Step 2 — Verify code</p>
                <div className="flex gap-3">
                  <input
                    className="input flex-1 font-mono text-center text-xl tracking-[0.5em]"
                    placeholder="000000"
                    maxLength={6}
                    value={totpCode}
                    onChange={e => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    onKeyDown={e => e.key === 'Enter' && confirmMfa()}
                  />
                  <button
                    onClick={() => confirmMfa()}
                    disabled={totpCode.length !== 6 || confirmingMfa}
                    className="btn-teal px-6 gap-2">
                    {confirmingMfa ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                    Verify
                  </button>
                </div>
              </div>
              <button onClick={() => { setMfaStep('idle'); setMfaData(null); setTotpCode(''); }}
                className="btn-secondary w-full">Cancel</button>
            </div>
          )}

          {mfaStep === 'done' && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 bg-green-50 rounded-xl border border-green-100">
                <CheckCircle className="w-6 h-6 text-green-500 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold text-green-800 text-sm">MFA enabled</p>
                  <p className="text-xs text-green-600 mt-0.5">Your account is now protected with two-factor authentication</p>
                </div>
                <Badge color="green">Active</Badge>
              </div>
              <button onClick={() => { setMfaStep('disable'); setTotpCode(''); }}
                className="btn-secondary w-full gap-2 text-red-600 hover:text-red-700 hover:border-red-200 hover:bg-red-50">
                <Shield className="w-4 h-4" /> Disable MFA
              </button>
            </div>
          )}

          {mfaStep === 'disable' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">Enter the current code from your authenticator app to disable two-factor authentication.</p>
              <div className="flex gap-3">
                <input
                  className="input flex-1 font-mono text-center text-xl tracking-[0.5em]"
                  placeholder="000000"
                  maxLength={6}
                  value={totpCode}
                  onChange={e => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={e => e.key === 'Enter' && disableMfa()}
                />
                <button
                  onClick={() => disableMfa()}
                  disabled={totpCode.length !== 6 || disablingMfa}
                  className="btn-primary px-6 gap-2">
                  {disablingMfa ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                  Disable
                </button>
              </div>
              <button onClick={() => { setMfaStep('done'); setTotpCode(''); }}
                className="btn-secondary w-full">Cancel</button>
            </div>
          )}
        </Section>

        {/* ── Change Password ────────────────────────────── */}
        <Section
          icon={Key}
          title="Change Password"
          description="Use a strong, unique password that you don't use anywhere else.">

          <div className="space-y-4">
            {(['current', 'next', 'confirm'] as const).map((field) => {
              const labels: Record<typeof field, string> = {
                current: 'Current password',
                next:    'New password',
                confirm: 'Confirm new password',
              };
              const showKey = field === 'current' ? 'current' : 'next';
              return (
                <div key={field}>
                  <label className="label">{labels[field]}</label>
                  <div className="relative">
                    <input
                      type={showPw[showKey] ? 'text' : 'password'}
                      className="input w-full pr-10"
                      placeholder="••••••••"
                      value={pwForm[field]}
                      onChange={e => setPwForm(p => ({ ...p, [field]: e.target.value }))}
                    />
                    {field !== 'confirm' && (
                      <button
                        type="button"
                        onClick={() => setShowPw(s => ({ ...s, [showKey]: !s[showKey] }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-600">
                        {showPw[showKey] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {pwError && (
              <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                {pwError}
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 rounded-xl px-3 py-2">
              <Lock className="w-3.5 h-3.5 flex-shrink-0 text-slate-500" />
              Min 8 characters · Mix of letters, numbers and symbols recommended
            </div>

            <button
              onClick={handlePasswordSubmit}
              disabled={changingPw || !pwForm.current || !pwForm.next || !pwForm.confirm}
              className="btn-teal w-full gap-2">
              {changingPw ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              {changingPw ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </Section>

        {/* ── Active Sessions ────────────────────────────── */}
        <Section
          icon={Monitor}
          title="Active Sessions"
          description="Devices and locations where your account is currently signed in.">

          <div className="space-y-3 mb-4">
            {sessionsLoading ? (
              [...Array(3)].map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)
            ) : sessionsList.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-4">No active sessions found</p>
            ) : (
              sessionsList.map((sess: any) => (
                <div key={sess.id ?? sess.jti}
                  className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                      <Monitor className="w-4 h-4 text-slate-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        {sess.userAgent ?? 'Unknown device'}
                        {sess.isCurrent && (
                          <span className="ml-2 text-[10px] font-bold bg-teal-100 text-teal-700 px-1.5 py-0.5 rounded-full">
                            THIS DEVICE
                          </span>
                        )}
                      </p>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <Globe className="w-3 h-3" />
                          {sess.ipAddress ?? 'Unknown IP'}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="w-3 h-3" />
                          {sess.createdAt ? new Date(sess.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Unknown time'}
                        </span>
                      </div>
                    </div>
                  </div>
                  {!sess.isCurrent && (
                    <button
                      onClick={() => killSession(sess.id ?? sess.jti)}
                      className="p-2 text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {sessionsList.filter((s: any) => !s.isCurrent).length > 0 && (
            <button
              onClick={() => killAll()}
              disabled={killingAll}
              className="btn-secondary w-full gap-2 text-red-600 hover:text-red-700 hover:border-red-200 hover:bg-red-50">
              {killingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
              Sign out all other sessions
            </button>
          )}
        </Section>

        {/* ── Security tips ────────────────────────────────── */}
        <div className="card p-5 bg-slate-50 border-dashed">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-teal-500 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-slate-700 text-sm">Security best practices</p>
              {[
                'Enable MFA to protect your account even if your password is compromised',
                'Use a unique password that you don\'t use on any other service',
                'Review active sessions regularly and revoke any you don\'t recognise',
                'Never share your login credentials or MFA backup codes',
              ].map(tip => (
                <div key={tip} className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-teal-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-500">{tip}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </DashboardShell>
  );
}
