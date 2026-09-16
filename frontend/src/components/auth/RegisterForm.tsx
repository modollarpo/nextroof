'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { register } from '@/lib/api/index';
import { useAuthStore, getRoleRoute } from '@/stores/auth.store';

const ROLES = [
  { value: 'agent',      label: 'Estate Agent',  desc: 'List and manage properties' },
  { value: 'tenant',     label: 'Tenant',         desc: 'Find and manage your rental' },
  { value: 'landlord',   label: 'Landlord',       desc: 'Manage your portfolio' },
  { value: 'investor',   label: 'Investor',       desc: 'Analyse yields and build portfolio' },
  { value: 'buyer',      label: 'Buyer',          desc: 'Search and track properties' },
  { value: 'contractor', label: 'Contractor',     desc: 'Receive and complete jobs' },
];

export function RegisterForm() {
  const router = useRouter();
  const setUser = useAuthStore(s => s.setUser);
  const [step, setStep]           = useState(1);
  const [role, setRole]           = useState('agent');
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName]   = useState('');
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await register({ email, password, role, firstName, lastName } as any);
      setUser(data.user);
      router.push(getRoleRoute(data.user?.role));
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card p-8">
      {error && (
        <div className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {step === 1 ? (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-txt-secondary mb-4">I am a…</p>
          {ROLES.map(r => (
            <button
              key={r.value}
              onClick={() => setRole(r.value)}
              className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all text-left ${
                role === r.value
                  ? 'border-teal-500 bg-teal-50'
                  : 'border-border hover:border-teal-300'
              }`}
            >
              <div className={`w-4 h-4 rounded-full border-2 shrink-0 transition-colors ${
                role === r.value ? 'border-teal-600 bg-teal-600' : 'border-border-strong'
              }`} />
              <div>
                <p className="font-semibold text-sm text-txt">{r.label}</p>
                <p className="text-xs text-txt-muted">{r.desc}</p>
              </div>
            </button>
          ))}
          <button onClick={() => setStep(2)} className="btn-teal w-full mt-4">
            Continue
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="firstName">First name</label>
              <input
                id="firstName"
                className="input"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                required
                autoComplete="given-name"
              />
            </div>
            <div>
              <label className="label" htmlFor="lastName">Last name</label>
              <input
                id="lastName"
                className="input"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                required
                autoComplete="family-name"
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              className="input"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
            <p className="text-xs text-txt-faint mt-1">Minimum 8 characters</p>
          </div>
          <button type="submit" disabled={loading} className="btn-teal w-full gap-2">
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" />Creating account…</>
            ) : (
              'Create account'
            )}
          </button>
          <button type="button" onClick={() => setStep(1)} className="btn btn-secondary w-full text-sm">
            Back
          </button>
        </form>
      )}

      <div className="mt-6 text-center text-sm text-txt-muted">
        Already have an account?{' '}
        <Link href="/login" className="text-teal-600 font-semibold hover:text-teal-700">
          Sign in
        </Link>
      </div>
    </div>
  );
}
