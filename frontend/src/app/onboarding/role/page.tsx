'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Building2, Home, KeyRound, Search, Hammer, TrendingUp, Loader2, Check } from 'lucide-react';
import { useAuthStore, setAccessToken, setRefreshToken, getRoleRoute } from '@/stores/auth.store';
import { api, getMe } from '@/lib/api/index';

interface RoleOption {
  id: string;
  label: string;
  description: string;
  icon: typeof Home;
}

const ROLE_OPTIONS: RoleOption[] = [
  { id: 'agent',       label: 'Estate / Letting Agent', description: 'Run your agency, listings and tenancies on NextRoof', icon: Building2 },
  { id: 'landlord',    label: 'Landlord',               description: 'Manage your properties, tenants and rent collection', icon: Home },
  { id: 'tenant',      label: 'Tenant',                 description: 'Find a home, pay rent and manage your tenancy', icon: KeyRound },
  { id: 'buyer',       label: 'Buyer',                  description: 'Search properties and track your purchase', icon: Search },
  { id: 'contractor',  label: 'Contractor',             description: 'Find maintenance jobs and manage your invoices', icon: Hammer },
  { id: 'investor',    label: 'Investor',               description: 'Discover opportunities and track your portfolio', icon: TrendingUp },
];

export default function OnboardingRolePage() {
  const router = useRouter();
  const user   = useAuthStore(s => s.user);
  const setUser = useAuthStore(s => s.setUser);
  const [selected, setSelected] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Hydrate the session on direct load; route completed users to their home.
  useEffect(() => {
    if (user) {
      if (user.role !== 'pending') router.replace(getRoleRoute(user.role));
      return;
    }
    getMe()
      .then(u => { if (u?.role !== 'pending') router.replace(getRoleRoute(u?.role)); setUser(u); })
      .catch(() => router.replace('/login?redirect=/onboarding/role'));
  }, [user, router, setUser]);

  const selectRole = async (role: string) => {
    setSelected(role);
    setSubmitting(true);
    setError(null);
    try {
      const res = await (api as any).post('/auth/complete-onboarding', { role });
      setAccessToken(res.data.accessToken);
      if (res.data.refreshToken) setRefreshToken(res.data.refreshToken);
      (api as any).defaults.headers.common['Authorization'] = `Bearer ${res.data.accessToken}`;

      const me = await (api as any).get('/auth/me');
      setUser(me.data);
      router.replace(getRoleRoute(role));
    } catch (e: any) {
      setError(e?.response?.data?.message ?? 'Something went wrong. Please try again.');
      setSubmitting(false);
      setSelected(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-teal-50 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl flex-1 flex flex-col justify-center mt-8">
        <div className="text-center mb-8">
          <div className="inline-flex justify-center mb-4">
            <Link href="/">
              <Image src="/logo.svg" alt="NextRoof" width={221} height={48} className="h-12 w-auto hover:opacity-90 transition-opacity" />
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">What are you registering for?</h1>
          <p className="text-slate-500 mt-1 text-sm">Choose the role that best describes you — you can change this later.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ROLE_OPTIONS.map(opt => {
            const Icon = opt.icon;
            const active = selected === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectRole(opt.id)}
                disabled={submitting}
                className={`relative text-left rounded-xl border-2 p-5 transition-all group
                  ${active ? 'border-teal-500 bg-teal-50 shadow-md' : 'border-slate-200 bg-white hover:border-teal-300 hover:shadow-sm'}
                  disabled:opacity-60 disabled:cursor-wait`}
              >
                {active && (
                  <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-teal-500 flex items-center justify-center">
                    <Check className="w-3.5 h-3.5 text-white" />
                  </span>
                )}
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-teal-500 text-white' : 'bg-teal-50 text-teal-600 group-hover:bg-teal-100'}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{opt.label}</p>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{opt.description}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">{error}</div>
        )}

        {submitting && (
          <div className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Setting up your account…
          </div>
        )}
      </div>

      <div className="mt-auto pt-8 pb-4">
        <p className="text-center text-xs text-slate-400">
          © {new Date().getFullYear()} NextRoof Ltd · <Link href="/privacy" className="hover:text-slate-600 transition-colors">Privacy</Link> · <Link href="/terms" className="hover:text-slate-600 transition-colors">Terms</Link>
        </p>
      </div>
    </div>
  );
}
