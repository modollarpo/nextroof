'use client';

import { useState } from 'react';
import { Mail, Loader2, CheckCircle } from 'lucide-react';
import { api } from '@/lib/api/index';

export function ForgotPasswordForm() {
  const [email, setEmail]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [sent, setSent]         = useState(false);
  const [error, setError]       = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err: any) {
      setError(err.response?.data?.message ?? err.message ?? 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card p-8">
      {!sent ? (
        <>
          <div className="mb-6">
            <h1 className="text-xl font-bold text-slate-900">Reset your password</h1>
            <p className="text-sm text-slate-500 mt-1.5">
              Enter the email address linked to your NextRoof account and we&apos;ll send a reset link.
            </p>
          </div>

          {error && (
            <div className="alert alert-error mb-5 text-sm">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">Work email</label>
              <div className="relative">
                <input
                  id="email"
                  type="email"
                  className="input pl-10"
                  placeholder="you@agency.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !email.trim()}
              className="btn-teal w-full btn-lg"
            >
              {loading
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</>
                : 'Send Reset Link'
              }
            </button>
          </form>
        </>
      ) : (
        <div className="text-center py-4">
          <div className="w-14 h-14 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-7 h-7 text-emerald-600" />
          </div>
          <h2 className="font-bold text-slate-900 text-lg mb-2">Check your inbox</h2>
          <p className="text-sm text-slate-500 mb-1">
            We&apos;ve sent a password reset link to
          </p>
          <p className="text-sm font-semibold text-slate-800 mb-5">{email}</p>
          <p className="text-xs text-slate-400">
            Didn&apos;t receive it? Check your spam folder, or{' '}
            <button
              onClick={() => setSent(false)}
              className="text-teal-600 font-medium hover:text-teal-700"
            >
              try again
            </button>.
          </p>
        </div>
      )}
    </div>
  );
}
