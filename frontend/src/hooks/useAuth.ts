'use client';
import { useEffect } from 'react';
import { useAuthStore } from '@/stores/auth.store';
import { getMe } from '@/lib/api/index';

export function useAuth() {
  const { user, loading, setUser, setLoading, clearAuth } = useAuthStore();

  useEffect(() => {
    if (user) return;
    setLoading(true);
    getMe()
      .then(setUser)
      .catch(() => clearAuth())
      .finally(() => setLoading(false));
  }, [user, setLoading, setUser, clearAuth]);

  return { user, loading, isAuthenticated: !!user };
}

export function useRequireRole(...roles: string[]) {
  const { user } = useAuth();
  return !!user && roles.includes(user.role);
}
