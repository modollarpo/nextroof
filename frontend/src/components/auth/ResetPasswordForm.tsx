'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Loader2, CheckCircle, AlertTriangle } from 'lucide-react';
import { api } from '@/lib/api/index';

const REQUIREMENTS = [
  { label: 'At least 12 characters',            test: (p: string) => p.length >= 12 },
  { label: 'One uppercase letter',               test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One number',                         test: (p: string) => /\d/.test(p) },
  { label: 'One special character (!@#$%^&*)',   test: (p: string) => /[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/.test(p) },
];

export function ResetPasswordForm() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const token        = searchParams.get('token');

  const [password,   setPassword]   = useState('');
  const [confirm,    setConfirm]    = useState('');
  const [showPw,     setShowPw]     = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [done,       setDone]       = useState(false);
  const [error,      setError]      = useState('');
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);

  useEffect(() => {
    if (!token) { setTokenValid(false); return; }
    api.get(`/auth/reset-password/validate?token=${token}`)
      .then(() => setTokenValid(true))
      .catch(() => setTokenValid(false));
  }, [token]);

  const allPassed  = REQUIREMENTS.every(r => r.test(password));
  const matches    = password === confirm && confirm.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allPassed || !matches) return;
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      setDone(true);
      setTimeout(() => router.push('/login'), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message ?? err.message ?? 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card p-8">
      {tokenValid === null && (
        <div className="text-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-teal-500 mx-auto" />
          <p className="text-sm text-slate-500 mt-3">Validating reset link…</p>
        </div>
      )}

      {tokenValid === false && (
        <div className="text-center py-4">
          <div className="w-14 h-14 rounded-full bg-red-50 border-2 border-red-200 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-7 h-7 text-red-500" />
          </div>
          <h2 className="font-bold text-slate-900 mb-2">Link expired or invalid</h2>
          <p className="text-sm text-slate-500 mb-5">
            This password reset link has expired or already been used. Reset links are valid for 1 hour.
          </p>
          <Link href="/forgot-password" className="btn-teal w-full">Request a New Link</Link>
        </div>
      )}

      {tokenValid === true && !done && (
        <>
          <div className="mb-6">
            <h1 className="text-xl font-bold text-slate-900">Set new password</h1>
            <p className="text-sm text-slate-500 mt-1.5">Choose a strong password for your NextRoof account.</p>
          </div>

          {error && <div className="alert alert-error mb-5 text-sm">{error}</div>}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="password">New password</label>
              <div className="relative">
                <input id="password" type={showPw ? 'text' : 'password'} className="input pr-12"
                  placeholder="••••••••••••" value={password} onChange={e => setPassword(e.target.value)}
                  autoComplete="new-password" required />
                <button type="button" onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-700 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Strength requirements */}
              {password.length > 0 && (
                <div className="mt-2 space-y-1">
                  {REQUIREMENTS.map(req => {
                    const pass = req.test(password);
                    return (
                      <div key={req.label} className={`flex items-center gap-2 text-xs ${pass ? 'text-emerald-600' : 'text-slate-500'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${pass ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                        {req.label}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="label" htmlFor="confirm">Confirm password</label>
              <input id="confirm" type={showPw ? 'text' : 'password'}
                className={`input ${confirm.length > 0 && !matches ? 'input-error' : ''}`}
                placeholder="••••••••••••" value={confirm} onChange={e => setConfirm(e.target.value)}
                autoComplete="new-password" required />
              {confirm.length > 0 && !matches && (
                <p className="input-error-msg">Passwords do not match</p>
              )}
            </div>

            <button type="submit" disabled={loading || !allPassed || !matches} className="btn-teal w-full btn-lg mt-2">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Updating…</> : 'Set New Password'}
            </button>
          </form>
        </>
      )}

      {done && (
        <div className="text-center py-4">
          <div className="w-14 h-14 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-7 h-7 text-emerald-600" />
          </div>
          <h2 className="font-bold text-slate-900 text-lg mb-2">Password updated</h2>
          <p className="text-sm text-slate-500">Redirecting you to sign in…</p>
        </div>
      )}
    </div>
  );
}
