import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { API_BASE } from '../lib/config';

const QUEUE_KEY = 'nr:offline_queue';

export interface QueuedAction {
  id:        string;
  type:      'maintenance_request' | 'message' | 'viewing_request' | 'offer' | 'payment' | 'notification_read';
  url:       string;
  method:    'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?:     any;
  retries:   number;
  createdAt: string;
}

interface OfflineState {
  isOnline:       boolean;
  queuedActions:  QueuedAction[];
  setOnline:      (v: boolean) => void;
  enqueue:        (action: Omit<QueuedAction, 'id' | 'retries' | 'createdAt'>) => Promise<void>;
  syncQueue:      () => Promise<void>;
  loadQueue:      () => Promise<void>;
}

export const useOfflineStore = create<OfflineState>((set, get) => ({
  isOnline:      true,
  queuedActions: [],

  setOnline: (isOnline) => set({ isOnline }),

  loadQueue: async () => {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (raw) set({ queuedActions: JSON.parse(raw) });
  },

  enqueue: async (action) => {
    const queued: QueuedAction = {
      ...action,
      id:        `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      retries:   0,
      createdAt: new Date().toISOString(),
    };
    const current = get().queuedActions;
    const next    = [...current, queued];
    set({ queuedActions: next });
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  },

  syncQueue: async () => {
    const state = await NetInfo.fetch();
    if (!state.isConnected) return;

    const queue = get().queuedActions;
    if (!queue.length) return;

    const token = await AsyncStorage.getItem('nr:at');
    const remaining: QueuedAction[] = [];

    for (const action of queue) {
      try {
        const res = await fetch(
          `${API_BASE}${action.url}`,
          {
            method:  action.method,
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: action.body ? JSON.stringify(action.body) : undefined,
          },
        );
        // 5xx = keep for retry; 4xx or 2xx = discard
        if (!res.ok && res.status >= 500 && action.retries < 3) {
          remaining.push({ ...action, retries: action.retries + 1 });
        }
      } catch {
        if (action.retries < 3) remaining.push({ ...action, retries: action.retries + 1 });
      }
    }

    set({ queuedActions: remaining });
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
    console.log(`[OfflineSync] Synced ${queue.length - remaining.length}/${queue.length} actions`);
  },
}));
