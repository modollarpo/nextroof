// ============================================================
// src/stores/auth.store.ts
// ============================================================
'use client';
import { create } from 'zustand';

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  role: string;
  agencyId?: string;
  walletId?: string;
  avatarUrl?: string;
  agencyName?: string;
  regionCode?: string;
  preferences?: Record<string, any>;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  setUser:    (user: User | null) => void;
  setLoading: (v: boolean) => void;
  clearAuth:  () => void;
  clearUser:  () => void; // alias for AuthProvider compatibility
}

// ── Token helpers — single source of truth ──────────────────
export const TOKEN_KEY   = 'nr:at';
export const REFRESH_KEY = 'nr:rt';

/** Home route per role — single source of truth for post-login redirects. */
export const ROLE_ROUTES: Record<string, string> = {
  agent:            '/dashboard',
  property_manager: '/dashboard',
  admin:            '/dashboard',
  super_admin:      '/dashboard',
  landlord:         '/dashboard/landlord',
  tenant:           '/dashboard/tenant',
  buyer:            '/dashboard/buyer',
  investor:         '/dashboard/investor',
  developer:        '/dashboard/developer',
  contractor:       '/dashboard/contractor',
};

/** Team/agency roles that share the full agency dashboard shell. */
export const AGENCY_ROLES = new Set([
  'agent', 'property_manager', 'admin', 'super_admin',
]);

export function getRoleRoute(role?: string): string {
  if (!role) return '/dashboard';
  return ROLE_ROUTES[role] ?? '/dashboard';
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(TOKEN_KEY);
}
export function setAccessToken(token: string): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(TOKEN_KEY, token);
  document.cookie = `nextroof_access=${token}; path=/; SameSite=Lax`;
}
export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(REFRESH_KEY);
}
export function setRefreshToken(token: string): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(REFRESH_KEY, token);
}
export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem('nr_access_token');
  localStorage.removeItem('nr_refresh_token');
  document.cookie = 'nextroof_access=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
}

export const useAuthStore = create<AuthState>((set) => ({
  user:       null,
  loading:    true,
  setUser:    (user) => set({ user, loading: false }),
  setLoading: (loading) => set({ loading }),
  clearAuth:  () => { clearTokens(); set({ user: null, loading: false }); },
  clearUser:  () => { clearTokens(); set({ user: null, loading: false }); },
}));
