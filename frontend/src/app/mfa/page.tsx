'use client';

import { useState, useRef } from 'react';
import { setAccessToken, setRefreshToken } from '@/stores/auth.store';
import { useRouter, useSearchParams } from 'next/navigation';
import { Shield, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';

export default function MfaPage() {
  const router = useRouter();
  const params = useSearchParams();
  const challenge = params.get('challenge');
  const setUser = useAuthStore(s => s.setUser);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const r = await (api as any).post('/auth/mfa/verify', { challengeToken: challenge, totpCode: code });
      if (r.data.accessToken) setAccessToken(r.data.accessToken);
      if (r.data.refreshToken) setRefreshToken(r.data.refreshToken);
      setUser(r.data.user);
      router.push('/dashboard');
    } catch { setError('Invalid code. Please try again.'); } finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex w-12 h-12 rounded-2xl bg-blue-100 items-center justify-center mb-4"><Shield className="w-6 h-6 text-blue-600"/></div>
          <h1 className="text-xl font-bold text-txt">Two-Factor Authentication</h1>
          <p className="text-txt-muted text-sm mt-2">Enter the 6-digit code from your authenticator app</p>
        </div>
        <div className="card p-8">
          {error && <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <label htmlFor="totp-code" className="sr-only">6-digit authentication code</label>
            <input id="totp-code" className="input text-center text-2xl tracking-widest font-mono" maxLength={6} placeholder="000000"
              value={code} onChange={e => setCode(e.target.value.replace(/\D/g,''))} autoFocus autoComplete="one-time-code" required />
            <button type="submit" disabled={loading || code.length < 6} className="btn-primary w-full">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin mr-2"/>Verifying…</> : 'Verify'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
