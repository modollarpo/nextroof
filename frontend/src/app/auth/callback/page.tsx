'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore, setAccessToken, setRefreshToken, getRoleRoute } from '@/stores/auth.store';
import { Loader2 } from 'lucide-react';
import { api } from '@/lib/api/index';

export default function AuthCallbackPage() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const setUser      = useAuthStore(s => s.setUser);

  useEffect(() => {
    const accessToken  = searchParams.get('accessToken');
    const refreshToken = searchParams.get('refreshToken');
    const error        = searchParams.get('error');

    if (error || !accessToken) {
      router.replace(`/login?error=${encodeURIComponent(error ?? 'OAuth failed')}`);
      return;
    }

    // Unified token storage
    setAccessToken(accessToken);
    if (refreshToken) setRefreshToken(refreshToken);

    // Attach to axios default headers
    (api as any).defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;

    // Fetch user profile
    (api as any).get('/auth/me')
      .then((res: any) => {
        setUser(res.data);
        // Brand-new Google sign-ups must pick the role they're registering for.
        if (res.data?.role === 'pending') router.replace('/onboarding/role');
        else router.replace(getRoleRoute(res.data?.role));
      })
      .catch(() => router.replace('/login?error=auth_failed'));
  }, [searchParams, router, setUser]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4"
      style={{ background: 'linear-gradient(135deg, #0F2942 0%, #0E7490 100%)' }}>
      <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-white animate-spin" />
      </div>
      <p className="text-white/70 text-sm font-medium">Signing you in…</p>
    </div>
  );
}
