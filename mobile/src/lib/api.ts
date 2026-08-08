import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE } from './config';

// ── Config ─────────────────────────────────────────────────────
const BASE = API_BASE;

// ── Axios instance ─────────────────────────────────────────────
const client = axios.create({
  baseURL:        BASE,
  timeout:        20_000,
  headers:        { 'Content-Type': 'application/json', 'X-Client': 'nextroof-mobile' },
});

// ── Request interceptor — attach JWT ───────────────────────────
client.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('nr:at');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Response interceptor — auto-refresh on 401 ─────────────────
let isRefreshing = false;
let refreshQueue: Array<(token: string) => void> = [];

client.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || original._retry) {
      return Promise.reject(error);
    }
    if (isRefreshing) {
      return new Promise((resolve) => {
        refreshQueue.push((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          resolve(client(original));
        });
      });
    }
    original._retry = true;
    isRefreshing = true;
    try {
      const rt = await AsyncStorage.getItem('nr:rt');
      const r  = await axios.post(`${BASE}/auth/refresh`, { refreshToken: rt });
      const at = r.data.accessToken;
      await AsyncStorage.setItem('nr:at', at);
      if (r.data.refreshToken) await AsyncStorage.setItem('nr:rt', r.data.refreshToken);
      refreshQueue.forEach((cb) => cb(at));
      refreshQueue = [];
      original.headers.Authorization = `Bearer ${at}`;
      return client(original);
    } catch {
      await AsyncStorage.multiRemove(['nr:at', 'nr:rt']);
      return Promise.reject(error);
    } finally {
      isRefreshing = false;
    }
  },
);

export const api = client;

// ── Auth ───────────────────────────────────────────────────────
export const authApi = {
  login: async (email: string, password: string) => {
    const r = await client.post('/auth/login', { email, password });
    if (r.data.accessToken) {
      await AsyncStorage.setItem('nr:at', r.data.accessToken);
      if (r.data.refreshToken) await AsyncStorage.setItem('nr:rt', r.data.refreshToken);
    }
    return r.data;
  },
  register: async (data: { email: string; password: string; role: string; firstName?: string; lastName?: string }) => {
    const r = await client.post('/auth/register', data);
    return r.data;
  },
  logout: async () => {
    try { await client.post('/auth/logout'); } finally {
      await AsyncStorage.multiRemove(['nr:at', 'nr:rt', 'nr:user']);
    }
  },
  getMe:         async () => { const r = await client.get('/auth/me');       return r.data; },
  updateProfile: async (data: any) => { const r = await client.patch('/auth/profile', data); return r.data; },
  changePassword: async (data: { currentPassword: string; newPassword: string }) => {
    const r = await client.post('/auth/change-password', data); return r.data;
  },
  setupMfa:   async () => { const r = await client.post('/auth/mfa/setup');   return r.data; },
  confirmMfa: async (token: string) => { const r = await client.post('/auth/mfa/confirm', { token }); return r.data; },
  verifyMfa:  async (token: string) => { const r = await client.post('/auth/mfa/verify',  { token }); return r.data; },
};

// ── Properties ─────────────────────────────────────────────────
export const propertyApi = {
  search:     async (params: Record<string, any>) => { const r = await client.get('/properties/search', { params }); return r.data as { results: any[]; total: number }; },
  getOne:     async (id: string) => { const r = await client.get(`/properties/${id}`); return r.data; },
  getSaved:   async (page = 1) => { const r = await client.get(`/properties/saved?page=${page}`); return r.data; },
  save:       (id: string) => client.post(`/properties/${id}/save`),
  unsave:     (id: string) => client.delete(`/properties/${id}/save`),
  create:     async (data: any) => { const r = await client.post('/properties', data); return r.data; },
  update:     async (id: string, data: any) => { const r = await client.patch(`/properties/${id}`, data); return r.data; },
  getInspections: async (params?: any) => { const r = await client.get('/inspections', { params }); return r.data; },
  createInspection: async (data: any) => { const r = await client.post('/inspections', data); return r.data; },
};

// ── Tenancies ──────────────────────────────────────────────────
export const tenancyApi = {
  getMine:          async () => { const r = await client.get('/tenancies/mine'); return r.data; },
  getAll:           async (params?: any) => { const r = await client.get('/tenancies', { params }); return r.data; },
  getOne:           async (id: string) => { const r = await client.get(`/tenancies/${id}`); return r.data; },
  create:           async (data: any) => { const r = await client.post('/tenancies', data); return r.data; },
  getRentSchedule:  async (id: string) => { const r = await client.get(`/tenancies/${id}/rent-schedule`); return r.data; },
  raiseMaintenance: async (tenancyId: string, data: any) => { const r = await client.post(`/tenancies/${tenancyId}/maintenance`, data); return r.data; },
  getMaintenanceRequests: async (params?: any) => { const r = await client.get('/tenancies/maintenance', { params }); return r.data; },
};

// ── Wallet ─────────────────────────────────────────────────────
export const walletApi = {
  getMine:         async () => { const r = await client.get('/wallets/my'); return r.data; },
  getTransactions: async (walletId: string, page = 1) => { const r = await client.get(`/wallets/${walletId}/transactions?page=${page}`); return r.data; },
  topup:           async (walletId: string, amount: number, psp: string) => { const r = await client.post(`/wallets/${walletId}/topup`, { amount, psp }); return r.data; },
  transfer:        async (data: { toWalletId: string; amount: number; currency: string; description: string }) => { const r = await client.post('/wallets/transfer', data); return r.data; },
  getVirtualCards: async () => { const r = await client.get('/virtual-cards'); return r.data; },
};

// ── CRM / Viewings / Offers ────────────────────────────────────
export const crmApi = {
  getLeads:        async (params?: any) => { const r = await client.get('/crm/leads', { params }); return r.data; },
  getLead:         async (id: string) => { const r = await client.get(`/crm/leads/${id}`); return r.data; },
  createLead:      async (data: any) => { const r = await client.post('/crm/leads', data); return r.data; },
  moveLeadStage:   async (id: string, stage: string) => { const r = await client.patch(`/crm/leads/${id}/stage`, { stage }); return r.data; },
  getViewings:     async (params?: any) => { const r = await client.get('/crm/viewings', { params }); return r.data; },
  scheduleViewing: async (data: any) => { const r = await client.post('/crm/viewings', data); return r.data; },
  updateViewing:   async (id: string, status: string) => { const r = await client.patch(`/crm/viewings/${id}/status`, { status }); return r.data; },
  getOffers:       async (params?: any) => { const r = await client.get('/crm/offers', { params }); return r.data; },
  submitOffer:     async (data: any) => { const r = await client.post('/crm/offers', data); return r.data; },
  updateOffer:     async (id: string, status: string, message?: string) => { const r = await client.patch(`/crm/offers/${id}/status`, { status, message }); return r.data; },
};

// ── Notifications ──────────────────────────────────────────────
export const notifApi = {
  getInApp:    async (limit = 20) => { const r = await client.get(`/notifications?limit=${limit}`); return r.data; },
  markRead:    async (id: string) => client.patch(`/notifications/${id}/read`),
  markAllRead: async () => client.patch('/notifications/read-all'),
};

// ── Messaging ──────────────────────────────────────────────────
export const messagingApi = {
  getConversations: async (page = 1) => { const r = await client.get(`/messaging/conversations?page=${page}&limit=20`); return r.data; },
  getMessages:      async (convId: string, page = 1) => { const r = await client.get(`/messaging/conversations/${convId}/messages?page=${page}`); return r.data; },
  sendMessage:      async (convId: string, content: string, attachments?: string[]) => { const r = await client.post(`/messaging/conversations/${convId}/messages`, { content, attachments }); return r.data; },
  getUnreadCount:   async () => { const r = await client.get('/messaging/unread'); return r.data; },
};

// ── Analytics ─────────────────────────────────────────────────
export const analyticsApi = {
  getLandlordSummary: async () => { const r = await client.get('/analytics/landlord-summary'); return r.data; },
  getReports:         async (type = 'portfolio', range = '12m') => { const r = await client.get(`/analytics/reports?type=${type}&range=${range}`); return r.data; },
  getPortfolio:       async (period = '12m') => { const r = await client.get(`/analytics/portfolio?period=${period}`); return r.data; },
};

// ── Kiki AI ────────────────────────────────────────────────────
export const kikiApi = {
  getInsights:     async (propertyId?: string) => { const r = await client.get(propertyId ? `/kiki/insights?propertyId=${propertyId}` : '/kiki/insights'); return r.data; },
  screenTenant:    async (data: any) => { const r = await client.post('/kiki/tenant/screen', data); return r.data; },
  getValuation:    async (propertyId: string) => { const r = await client.get(`/kiki/avm?propertyId=${propertyId}`); return r.data; },
};

// ── Marketplace ────────────────────────────────────────────────
export const marketplaceApi = {
  getContractors: async (params?: any) => { const r = await client.get('/marketplace/contractors', { params }); return r.data; },
  getContractor:  async (id: string) => { const r = await client.get(`/contractors/${id}`); return r.data; },
};

// ── Developer ─────────────────────────────────────────────────
export const developerApi = {
  getProjects:  async () => { const r = await client.get('/developer/projects'); return r.data; },
  getUnits:     async (projectId: string) => { const r = await client.get(`/developer/projects/${projectId}/units`); return r.data; },
  getPipeline:  async () => { const r = await client.get('/developer/pipeline'); return r.data; },
};

// ── Investor ──────────────────────────────────────────────────
export const investorApi = {
  getPortfolio:  async () => { const r = await client.get('/investor/portfolio'); return r.data; },
  getYieldIndex: async (regionCode = 'GB') => { const r = await client.get(`/investor/yield-index?regionCode=${regionCode}`); return r.data; },
  saveAnalysis:  async (data: any) => { const r = await client.post('/investor/analyses', data); return r.data; },
  getAnalyses:   async () => { const r = await client.get('/investor/analyses'); return r.data; },
};
