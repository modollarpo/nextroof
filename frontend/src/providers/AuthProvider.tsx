'use client';
import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore, clearTokens, getRoleRoute, ROLE_ROUTES } from '@/stores/auth.store';
import { getMe, refreshTokens } from '@/lib/api/index';

const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/mfa', '/auth/callback'];
const TOKEN_REFRESH_MS = 14 * 60 * 1000; // 14 min — tokens expire at 15

/** Truly exclusive role experiences — everything else is a shared dashboard. */
const ROLE_EXCLUSIVE_PREFIXES = ['tenant', 'contractor'];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router    = useRouter();
  const pathname  = usePathname();
  const setUser   = useAuthStore(s => s.setUser);
  const clearUser = useAuthStore(s => s.clearUser);
  const user      = useAuthStore(s => s.user);
  const loading   = useAuthStore(s => s.loading);
  const timerRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const isPublic  = PUBLIC_PATHS.some(p => pathname.startsWith(p)) ||
                    pathname.startsWith('/(public)') ||
                    !pathname.startsWith('/dashboard');
  const hasSession = !!user;

  // ── Bootstrap: fetch user on mount if token present ─────────
  useEffect(() => {
    if (user || isPublic) return;
    getMe().then(setUser).catch(() => {
      clearUser();
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    });
  }, [user, isPublic, pathname, setUser, clearUser, router]);

  // ── Redirect unauthenticated users ──────────────────────────
  useEffect(() => {
    if (loading) return; // wait for bootstrap getMe() before deciding
    if (!user && !isPublic) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
    if (user && (pathname === '/login' || pathname === '/register')) {
      router.replace(getRoleRoute(user.role));
      return;
    }
    // Role guard: keep each role on their own experience.
    if (user) {
      if (pathname === '/dashboard' && getRoleRoute(user.role) !== '/dashboard') {
        router.replace(getRoleRoute(user.role));
        return;
      }
      for (const role of ROLE_EXCLUSIVE_PREFIXES) {
        const prefix = ROLE_ROUTES[role];
        const isUnder = pathname === prefix || pathname.startsWith(prefix + '/');
        if (isUnder && role !== user.role) {
          router.replace(getRoleRoute(user.role));
          return;
        }
      }
    }
  }, [user, loading, pathname, isPublic, router]);

  // ── Token refresh loop ───────────────────────────────────────
  useEffect(() => {
    if (!hasSession) return;

    const refresh = async () => {
      try {
        await refreshTokens();
      } catch {
        clearUser();
        router.replace('/login?reason=session_expired');
      }
    };

    refresh();
    timerRef.current = setInterval(refresh, TOKEN_REFRESH_MS);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [hasSession, clearUser, router]); // only re-run when auth state changes

  // ── Idle timeout — 30 min ────────────────────────────────────
  useEffect(() => {
    if (!hasSession) return;
    let lastActivity = Date.now();
    const onActivity = () => { lastActivity = Date.now(); };
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(e => window.addEventListener(e, onActivity, { passive: true }));
    const idleCheck = setInterval(() => {
      if (Date.now() - lastActivity > 30 * 60 * 1000) {
        clearUser(); router.replace('/login?reason=idle_timeout');
      }
    }, 5 * 60 * 1000);
    return () => { events.forEach(e => window.removeEventListener(e, onActivity)); clearInterval(idleCheck); };
  }, [hasSession, clearUser, router]);

  // ── Service worker registration ──────────────────────────────
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(reg => {
        reg.addEventListener('updatefound', () => {
          reg.installing?.addEventListener('statechange', () => {
            if (reg.installing?.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent('pwa:update-available'));
            }
          });
        });
      }).catch(console.error);
    }
  }, []);

  return <>{children}</>;
}
