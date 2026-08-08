import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../lib/api';

export interface MobileUser {
  id:        string;
  email:     string;
  role:      string;
  firstName?: string;
  lastName?:  string;
  agencyId?:  string;
  walletId?:  string;
  phone?:     string;
  avatarUrl?: string;
}

interface AuthState {
  user:      MobileUser | null;
  isLoading: boolean;
  error:     string | null;

  // Actions
  hydrate:  () => Promise<void>;   // alias for init — used in App.tsx
  login:    (email: string, password: string) => Promise<any>;
  logout:   () => Promise<void>;
  setUser:  (user: MobileUser | null) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user:      null,
  isLoading: true,
  error:     null,

  setUser:    (user)  => set({ user }),
  clearError: ()      => set({ error: null }),

  // Called once on app startup — restore session from stored token
  hydrate: async () => {
    set({ isLoading: true });
    const token = await AsyncStorage.getItem('nr:at');
    if (!token) { set({ isLoading: false }); return; }
    try {
      const user = await authApi.getMe();
      await AsyncStorage.setItem('nr:user', JSON.stringify(user));
      set({ user, isLoading: false });
    } catch {
      await AsyncStorage.multiRemove(['nr:at', 'nr:rt', 'nr:user']);
      set({ user: null, isLoading: false });
    }
  },

  login: async (email, password) => {
    set({ error: null });
    const data = await authApi.login(email, password);
    if (data.user) {
      await AsyncStorage.setItem('nr:user', JSON.stringify(data.user));
      set({ user: data.user });
    }
    return data;
  },

  logout: async () => {
    await authApi.logout();
    await AsyncStorage.multiRemove(['nr:at', 'nr:rt', 'nr:user']);
    set({ user: null });
  },
}));
