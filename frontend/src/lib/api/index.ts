// ============================================================
// src/lib/api/client.ts — Axios instance with auto-refresh
// ============================================================
import axios, { AxiosInstance, AxiosError, AxiosResponse } from 'axios';
import { TOKEN_KEY, setAccessToken, setRefreshToken, getRefreshToken, clearTokens } from '@/stores/auth.store';
import { DEFAULT_REGION } from '@/lib/currency';
import type { Property, PropertySearchResult, PropertyFilters, MaintenanceRequest, SavedProperty } from '@/types/property';

const BASE = process.env.NEXT_PUBLIC_API_URL || 'https://api.nextroof.co.uk/api/v1';

function createClient(): AxiosInstance {
  const client = axios.create({
    baseURL: BASE,
    timeout: 20000,
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true,
  });

  client.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
      const token = sessionStorage.getItem(TOKEN_KEY);
      if (token) config.headers.Authorization = `Bearer ${token}`;
      const region = localStorage.getItem('nr:region') ?? DEFAULT_REGION;
      config.headers['X-Region-Code'] = region;
    }
    return config;
  });

  let refreshing: Promise<void> | null = null;

  client.interceptors.response.use(
    (r: AxiosResponse) => r,
    async (error: AxiosError) => {
      const original = error.config as any;
      const hadAuth = original?.headers?.Authorization || original?.headers?.authorization;

      // 402 Payment Required → plan/usage limit reached → surface an upgrade prompt.
      const data = error.response?.data as { upgrade?: boolean; message?: string } | undefined;
      if (error.response?.status === 402 && data?.upgrade) {
        if (typeof window !== 'undefined') {
          try {
            sessionStorage.setItem('nr:upgrade_reason', data?.message || 'Your current plan does not allow this.');
          } catch { /* ignore */ }
        }
        return Promise.reject(error);
      }

      if (error.response?.status === 401 && !original._retry && hadAuth) {
        original._retry = true;
        if (!refreshing) {
          refreshing = axios
            .post(`${BASE}/auth/refresh`, { refreshToken: getRefreshToken() }, { withCredentials: true })
            .then((r) => {
              setAccessToken(r.data.accessToken);
              if (r.data.refreshToken) setRefreshToken(r.data.refreshToken);
            })
            .finally(() => { refreshing = null; });
        }
        await refreshing;
        original.headers.Authorization = `Bearer ${sessionStorage.getItem(TOKEN_KEY)}`;
        return client(original);
      }
      return Promise.reject(error);
    },
  );

  return client;
}

export const api = createClient();

export async function login(email: string, password: string) {
  const r = await api.post('/auth/login', { email, password });
  if (r.data.accessToken) setAccessToken(r.data.accessToken);
  if (r.data.refreshToken) setRefreshToken(r.data.refreshToken);
  return r.data;
}

export async function register(data: { email: string; password: string; role: string; agencyId?: string }) {
  const r = await api.post('/auth/register', data);
  if (r.data.accessToken) setAccessToken(r.data.accessToken);
  if (r.data.refreshToken) setRefreshToken(r.data.refreshToken);
  return r.data;
}

export async function refreshTokens() {
  const r = await api.post('/auth/refresh', { refreshToken: getRefreshToken() });
  if (r.data.accessToken) setAccessToken(r.data.accessToken);
  if (r.data.refreshToken) setRefreshToken(r.data.refreshToken);
  return r.data;
}

export async function logout() {
  try { await api.post('/auth/logout'); } finally {
    clearTokens();
    window.location.href = '/login';
  }
}

export async function getMe() {
  const r = await api.get('/auth/me');
  return r.data;
}

export async function setupMfa() {
  const r = await api.post('/auth/mfa/setup');
  return r.data;
}

export async function confirmMfa(token: string) {
  const r = await api.post('/auth/mfa/confirm', { token });
  return r.data;
}

// ============================================================
// src/lib/api/properties.ts
// ============================================================
export interface PropertySearchParams {
  postcode?: string;
  lat?: number;
  lon?: number;
  radiusKm?: number;
  listingType?: string;
  propertyTypes?: string[];
  minBeds?: number;
  maxBeds?: number;
  minPrice?: number;
  maxPrice?: number;
  features?: string[];
  keywords?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
  regionCode?: string;
  currency?: string;
}

export async function searchProperties(params: PropertyFilters): Promise<PropertySearchResult> {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v == null || v === '') return;
    if (k === 'polygon' && Array.isArray(v)) {
      p.set('polygon', JSON.stringify(v));
      return;
    }
    if (Array.isArray(v)) v.forEach(i => p.append(k, String(i)));
    else p.set(k, String(v));
  });
  const r = await api.get(`/properties/search?${p}`);
  return r.data as PropertySearchResult;
}

export async function getProperty(id: string): Promise<Property> {
  const r = await api.get(`/properties/${id}`);
  return r.data;
}

export async function getDashboardProperty(id: string): Promise<Property> {
  const r = await api.get(`/properties/${id}/dashboard`);
  return r.data;
}

export async function deleteProperty(id: string) {
  const r = await api.delete(`/properties/${id}`);
  return r.data;
}

export async function getPropertyNeighborhood(id: string) {
  const r = await api.get(`/properties/${id}/neighborhood`);
  return r.data;
}

export async function getPropertyEpcInsights(id: string) {
  const r = await api.get(`/properties/${id}/epc-insights`);
  return r.data;
}

export async function compareProperties(propertyIds: string[]) {
  const r = await api.post('/properties/compare', { propertyIds });
  return r.data;
}

export async function createProperty(data: Partial<Property>): Promise<Property> {
  const r = await api.post('/properties', data);
  return r.data;
}

export async function importFromPortal(data: {
  portal: string;
  title?: string;
  address: string;
  postcode: string;
  price: number;
  priceFrequency?: string;
  bedrooms?: number;
  bathrooms?: number;
  propertyType?: string;
  description?: string;
  images?: string[];
  floorPlans?: string[];
  url?: string;
  features?: string[];
  epc?: string;
  councilTaxBand?: string;
  agencyId?: string;
}) {
  const r = await api.post('/properties/import-from-portal', data);
  return r.data;
}

export async function searchCcod(params: { q?: string; postcode?: string; company?: string; titleNumber?: string; page?: number; limit?: number }) {
  const r = await api.get('/ccod/search', { params });
  return r.data;
}

export async function getCcodStats() {
  const r = await api.get('/ccod/stats');
  return r.data;
}

export async function getCcodByTitle(titleNumber: string) {
  const r = await api.get(`/ccod/${encodeURIComponent(titleNumber)}`);
  return r.data;
}

export async function updateProperty(id: string, data: Partial<Property>): Promise<Property> {
  const r = await api.patch(`/properties/${id}`, data);
  return r.data;
}

export async function publishProperty(id: string): Promise<Property> {
  const r = await api.post(`/properties/${id}/publish`);
  return r.data;
}

export async function saveProperty(id: string) {
  await api.post(`/properties/${id}/save`);
}

export async function unsaveProperty(id: string) {
  await api.delete(`/properties/${id}/save`);
}

export async function getSavedProperties(page = 1): Promise<SavedProperty[]> {
  const r = await api.get(`/properties/saved?page=${page}`);
  return r.data;
}

export async function getSavedSearches() {
  const r = await api.get('/properties/saved-searches');
  return r.data;
}

export async function deleteSavedSearch(id: string) {
  await api.delete(`/properties/saved-searches/${id}`);
}

// ── Property Image Upload ─────────────────────────────────
export async function uploadPropertyImages(propertyId: string, files: File[]) {
  const form = new FormData();
  for (const f of files) form.append('images', f);
  const r = await api.post(`/properties/${propertyId}/images`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120_000,
  });
  return r.data;
}

export async function deletePropertyImage(propertyId: string, mediaId: string) {
  const r = await api.delete(`/properties/${propertyId}/images/${mediaId}`);
  return r.data;
}

export async function updatePropertyImage(propertyId: string, mediaId: string, data: { caption?: string; sortOrder?: number; isPrimary?: boolean }) {
  const r = await api.patch(`/properties/${propertyId}/images/${mediaId}`, data);
  return r.data;
}

export async function getMyProperties() {
  const r = await api.get('/properties/my');
  return r.data;
}

export async function getMaintenanceStats() {
  const r = await api.get('/tenancies/maintenance/mine');
  const list: MaintenanceRequest[] = Array.isArray(r.data) ? r.data : r.data?.results ?? [];
  return { openIssues: list.filter((m) => m.status === 'open' || m.status === 'in_progress').length };
}

/** Tenant/landlord-scoped maintenance requests (their own tenancies). */
export async function getMyMaintenanceRequests() {
  const r = await api.get('/tenancies/maintenance/mine');
  return r.data;
}

/** Tenant's portable rental credit passport. */
export async function getTenantPassport() {
  const r = await api.get('/tenancies/passport/mine');
  return r.data;
}

export async function getValuation(propertyId: string) {
  const r = await api.get(`/kiki/valuation/${propertyId}`);
  return r.data;
}

// ============================================================
// src/lib/api/payments.ts
// ============================================================
export async function getMyWallet() {
  const r = await api.get('/wallets/my');
  return r.data;
}

export async function getWallet(id: string) {
  const r = await api.get(`/wallets/${id}`);
  return r.data;
}

export async function getTransactions(walletId: string, page = 1) {
  const r = await api.get(`/wallets/${walletId}/transactions?page=${page}&limit=30`);
  return r.data;
}

export async function initiateTopup(walletId: string, amount: number, psp: string, currency?: string, regionCode?: string) {
  // Deterministic idempotency key per (wallet, amount, psp) so retries /
  // double-clicks cannot create duplicate pending charges.
  const idempotencyKey = `topup:${walletId}:${amount}:${psp}:${currency ?? ''}`;
  const r = await api.post(
    `/wallets/${walletId}/topup`,
    { amount, psp, currency, regionCode },
    { headers: { 'Idempotency-Key': idempotencyKey } },
  );
  return r.data;
}

export async function transfer(data: { toWalletId: string; amount: number; currency: string; description: string }) {
  const r = await api.post('/wallets/transfer', data);
  return r.data;
}

export async function getVirtualCards() {
  const r = await api.get('/virtual-cards');
  return r.data;
}

export async function freezeCard(id: string) {
  await api.patch(`/virtual-cards/${id}/freeze`);
}

export async function unfreezeCard(id: string) {
  await api.patch(`/virtual-cards/${id}/unfreeze`);
}

// ============================================================
// src/lib/api/crm.ts
// ============================================================
export async function getDashboard(agentId?: string) {
  const q = agentId ? `?agentId=${agentId}` : '';
  const r = await api.get(`/crm/dashboard${q}`);
  return r.data;
}

export async function getLeads(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/crm/leads${p ? '?' + p : ''}`);
  return r.data;
}

export async function getLead(id: string) {
  const r = await api.get(`/crm/leads/${id}`);
  return r.data;
}

export async function createLead(data: any) {
  const r = await api.post('/crm/leads', data);
  return r.data;
}

export async function moveLeadStage(id: string, stage: string, extra?: any) {
  const r = await api.patch(`/crm/leads/${id}/stage`, { stage, ...extra });
  return r.data;
}

export async function getViewings(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/crm/viewings${p ? '?' + p : ''}`);
  return r.data;
}

export async function scheduleViewing(data: any) {
  const r = await api.post('/crm/viewings', data);
  return r.data;
}

export async function getPipelineStats(agentId?: string) {
  const q = agentId ? `?agentId=${agentId}` : '';
  const r = await api.get(`/crm/pipeline/stats${q}`);
  return r.data;
}

export async function submitOffer(data: any) {
  const r = await api.post('/crm/offers', data);
  return r.data;
}

// ============================================================
// src/lib/api/tenancies.ts
// ============================================================
export async function getMyTenancies() {
  const r = await api.get('/tenancies/mine');
  return r.data;
}

export async function getTenancy(id: string) {
  const r = await api.get(`/tenancies/${id}`);
  return r.data;
}

export async function raiseTenancyRent(id: string, dto: { newRent: number; effectiveDate?: string; reason?: string }) {
  const r = await api.post(`/tenancies/${id}/raise-rent`, dto);
  return r.data;
}

export async function getRentSchedule(id: string) {
  const r = await api.get(`/tenancies/${id}/rent-schedule`);
  return r.data;
}

export async function raiseMaintenance(data: {
  category: string; title: string; description?: string; urgency: string; photos?: string[]; tenancyId?: string;
}) {
  // tenancyId is resolved server-side from the authenticated user's active tenancy
  const r = await api.post('/tenancies/maintenance', data);
  return r.data;
}

export async function uploadMaintenancePhotos(files: File[]): Promise<{ urls: string[] }> {
  const formData = new FormData();
  files.forEach(f => formData.append('photos', f));
  const r = await api.post('/tenancies/maintenance/photos', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return r.data;
}

export async function triageMaintenancePhotos(data: { photoUrls: string[]; description: string }) {
  const r = await api.post('/tenancies/maintenance/triage', data);
  return r.data;
}

export async function getMaintenanceRequests(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/tenancies/maintenance/all${p ? '?' + p : ''}`);
  return r.data;
}

// ============================================================
// src/lib/api/region.ts
// ============================================================
export async function getRegions() {
  const r = await api.get('/regions');
  return r.data as string[];
}

export async function getRegionProfile(code: string) {
  const r = await api.get(`/regions/${code}`);
  return r.data;
}

export async function calculateStampDuty(regionCode: string, price: number) {
  const r = await api.get(`/regions/${regionCode}/stamp-duty?price=${price}`);
  return r.data;
}

// ============================================================
// Additional API helpers
// ============================================================
export async function getContractors(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/contractors${p ? '?' + p : ''}`);
  return r.data;
}

export async function getContractor(id: string) {
  const r = await api.get(`/contractors/${id}`);
  return r.data;
}

export async function getContracts(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/contracts${p ? '?' + p : ''}`);
  return r.data;
}

export async function getNotifications(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/notifications${p ? '?' + p : ''}`);
  return r.data;
}

export async function markNotificationRead(id: string) {
  const r = await api.patch(`/notifications/${id}/read`);
  return r.data;
}

export async function markAllNotificationsRead() {
  const r = await api.patch('/notifications/read-all');
  return r.data;
}

export async function translateTexts(texts: string[], to: string, from?: string) {
  const r = await api.post('/i18n/translate', { texts, to, from });
  return r.data as { translations: string[] };
}

export async function getPushVapidPublicKey() {
  const r = await api.get('/notifications/push/vapid-public-key');
  return r.data as { publicKey: string };
}

export async function registerPushSubscription(sub: { endpoint: string; p256dh: string; auth: string; platform?: 'browser' }) {
  const r = await api.post('/notifications/push/register', sub);
  return r.data;
}

export async function unregisterPushSubscription(endpoint: string) {
  const r = await api.delete('/notifications/push/register', { data: { endpoint } });
  return r.data;
}

export async function getDiasporaRates(baseCurrency = 'GBP') {
  const r = await api.get(`/diaspora/rates?base=${baseCurrency}`);
  return r.data;
}

export async function initiateTransfer(data: any) {
  const r = await api.post('/diaspora/transfer', data);
  return r.data;
}

export async function getKikiInsights(propertyId?: string) {
  const r = propertyId
    ? await api.get(`/kiki/listing/intelligence/${propertyId}`)
    : await api.get('/kiki/analytics');
  return r.data;
}

export async function getKikiFraudAlerts(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/kiki/fraud/alerts${p ? '?' + p : ''}`);
  return r.data;
}

export async function getKikiAnalytics() {
  const r = await api.get('/kiki/analytics');
  return r.data;
}

export async function getArrearsTenancies(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/arrears${p ? '?' + p : ''}`);
  return r.data;
}

export async function getBlockchainDocuments(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/blockchain/documents${p ? '?' + p : ''}`);
  return r.data;
}

export async function getIoTDevices(propertyId?: string) {
  const q = propertyId ? `?propertyId=${propertyId}` : '';
  const r = await api.get(`/iot/devices${q}`);
  return r.data;
}

export async function getComplianceStatus(propertyId?: string) {
  const r = propertyId
    ? await api.get(`/compliance/properties/${propertyId}/status`)
    : await api.get('/compliance/regions');
  return r.data;
}

export async function getComplianceRegions() {
  const r = await api.get('/compliance/regions');
  return r.data;
}

export async function getComplianceRegionRequirements(regionCode: string, listingType?: string) {
  const q = listingType ? `?listingType=${listingType}` : '';
  const r = await api.get(`/compliance/regions/${regionCode}${q}`);
  return r.data;
}

export async function getComplianceTaxes(regionCode: string, propertyValue?: number, currency?: string) {
  const params = new URLSearchParams();
  if (propertyValue) params.set('value', String(propertyValue));
  if (currency) params.set('currency', currency);
  const q = params.toString() ? `?${params.toString()}` : '';
  const r = await api.get(`/compliance/regions/${regionCode}/taxes${q}`);
  return r.data;
}

export async function getPropertyComplianceStatus(propertyId: string, listingType?: string) {
  const q = listingType ? `?listingType=${listingType}` : '';
  const r = await api.get(`/compliance/properties/${propertyId}/status${q}`);
  return r.data;
}

export async function uploadComplianceDocument(propertyId: string, data: any) {
  const r = await api.post(`/compliance/properties/${propertyId}/documents`, data);
  return r.data;
}

export async function verifyComplianceDocument(documentId: string) {
  const r = await api.patch(`/compliance/documents/${documentId}/verify`);
  return r.data;
}

export async function enforceCompliance(propertyId: string) {
  const r = await api.post(`/compliance/properties/${propertyId}/enforce`);
  return r.data;
}

// ── Admin API ────────────────────────────────────────────────────
export async function getAdminStats() {
  const r = await api.get('/admin/stats');
  return r.data;
}

export async function getAdminDashboard() {
  const r = await api.get('/admin/dashboard');
  return r.data;
}

export async function getAdminUsers(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/admin/users${p ? '?' + p : ''}`);
  return r.data;
}

export async function getAdminUserDetail(id: string) {
  const r = await api.get(`/admin/users/${id}`);
  return r.data;
}

export async function updateAdminUserRole(id: string, role: string) {
  const r = await api.patch(`/admin/users/${id}/role`, { role });
  return r.data;
}

export async function updateAdminUserStatus(id: string, status: string) {
  const r = await api.patch(`/admin/users/${id}/status`, { status });
  return r.data;
}

export async function resetAdminUserPassword(id: string, password: string) {
  const r = await api.post(`/admin/users/${id}/reset-password`, { password });
  return r.data;
}

export async function deleteAdminUser(id: string) {
  const r = await api.delete(`/admin/users/${id}`);
  return r.data;
}

export async function getAdminAgencies(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/admin/agencies${p ? '?' + p : ''}`);
  return r.data;
}

export async function getAdminAgencyDetail(id: string) {
  const r = await api.get(`/admin/agencies/${id}`);
  return r.data;
}

export async function createAdminAgency(data: any) {
  const r = await api.post('/admin/agencies', data);
  return r.data;
}

export async function updateAdminAgency(id: string, data: any) {
  const r = await api.patch(`/admin/agencies/${id}`, data);
  return r.data;
}

export async function suspendAgency(id: string, reason: string) {
  const r = await api.post(`/admin/agencies/${id}/suspend`, { reason });
  return r.data;
}

export async function unsuspendAgency(id: string) {
  const r = await api.post(`/admin/agencies/${id}/unsuspend`);
  return r.data;
}

export async function getAdminModeration(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/admin/moderation${p ? '?' + p : ''}`);
  return r.data;
}

export async function moderateProperty(id: string, action: string, reason?: string) {
  const r = await api.patch(`/admin/moderation/${id}`, { action, reason });
  return r.data;
}

export async function getAdminProperties(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/admin/properties${p ? '?' + p : ''}`);
  return r.data;
}

export async function getAdminPropertyDetail(id: string) {
  const r = await api.get(`/admin/properties/${id}`);
  return r.data;
}

export async function updateAdminProperty(id: string, data: any) {
  const r = await api.patch(`/admin/properties/${id}`, data);
  return r.data;
}

export async function deleteAdminProperty(id: string) {
  await api.delete(`/admin/properties/${id}`);
}

export async function publishAdminProperty(id: string) {
  const r = await api.post(`/admin/properties/${id}/publish`);
  return r.data;
}

export async function unpublishAdminProperty(id: string) {
  const r = await api.post(`/admin/properties/${id}/unpublish`);
  return r.data;
}

// ── Bulk Admin Operations ──────────────────────────────────────────

export async function bulkChangeUserRoles(ids: string[], role: string) {
  const r = await api.post('/admin/bulk/users/role', { ids, role });
  return r.data;
}

export async function bulkChangeUserStatus(ids: string[], status: string) {
  const r = await api.post('/admin/bulk/users/status', { ids, status });
  return r.data;
}

export async function bulkDeleteUsers(ids: string[]) {
  const r = await api.post('/admin/bulk/users/delete', { ids });
  return r.data;
}

export async function bulkPublishProperties(ids: string[]) {
  const r = await api.post('/admin/bulk/properties/publish', { ids });
  return r.data;
}

export async function bulkUnpublishProperties(ids: string[]) {
  const r = await api.post('/admin/bulk/properties/unpublish', { ids });
  return r.data;
}

export async function bulkDeleteProperties(ids: string[]) {
  const r = await api.post('/admin/bulk/properties/delete', { ids });
  return r.data;
}

export async function bulkModerateProperties(ids: string[], action: string, reason?: string) {
  const r = await api.post('/admin/bulk/properties/moderate', { ids, action, reason });
  return r.data;
}

export async function bulkSuspendAgencies(ids: string[], reason: string) {
  const r = await api.post('/admin/bulk/agencies/suspend', { ids, reason });
  return r.data;
}

export async function bulkUnsuspendAgencies(ids: string[]) {
  const r = await api.post('/admin/bulk/agencies/unsuspend', { ids });
  return r.data;
}

export async function getAdminHealth() {
  const r = await api.get('/admin/health');
  return r.data;
}

export async function getAdminSecurity() {
  const r = await api.get('/admin/security');
  return r.data;
}

export async function getAdminAuditLog(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/admin/audit-log${p ? '?' + p : ''}`);
  return r.data;
}

export async function getAdminBilling() {
  const r = await api.get('/admin/billing');
  return r.data;
}

export async function getAdminConfig() {
  const r = await api.get('/admin/config');
  return r.data;
}

export async function updateAdminConfig(data: any) {
  const r = await api.patch('/admin/config', data);
  return r.data;
}

// ── Admin Content / Blog Posts ─────────────────────────────────
export async function getContentPosts(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/admin/content${p ? '?' + p : ''}`);
  return r.data;
}

export async function getContentPostStats() {
  const r = await api.get('/admin/content/stats');
  return r.data;
}

export async function getContentPost(id: string) {
  const r = await api.get(`/admin/content/${id}`);
  return r.data;
}

export async function createContentPost(data: any) {
  const r = await api.post('/admin/content', data);
  return r.data;
}

export async function updateContentPost(id: string, data: any) {
  const r = await api.patch(`/admin/content/${id}`, data);
  return r.data;
}

export async function uploadContentImage(file: File): Promise<{ url: string; key: string; size: number }> {
  const fd = new FormData();
  fd.append('file', file);
  const r = await api.post('/admin/content/upload', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return r.data;
}

export async function uploadContentImageWithProgress(
  file: File,
  onProgress: (pct: number) => void,
): Promise<{ url: string; key: string; size: number }> {
  const fd = new FormData();
  fd.append('file', file);
  const r = await api.post('/admin/content/upload', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
    maxBodyLength: 25 * 1024 * 1024,
    timeout: 120_000,
    onUploadProgress: (e) => {
      if (e.total) onProgress(Math.round((e.loaded / e.total) * 100));
    },
  });
  return r.data;
}

export async function publishContentPost(id: string) {
  const r = await api.post(`/admin/content/${id}/publish`);
  return r.data;
}

export async function unpublishContentPost(id: string) {
  const r = await api.post(`/admin/content/${id}/unpublish`);
  return r.data;
}

export async function scheduleContentPost(id: string, scheduledFor: string) {
  const r = await api.post(`/admin/content/${id}/schedule`, { scheduledFor });
  return r.data;
}

export async function archiveContentPost(id: string) {
  const r = await api.post(`/admin/content/${id}/archive`);
  return r.data;
}

export async function deleteContentPost(id: string) {
  const r = await api.delete(`/admin/content/${id}`);
  return r.data;
}

// ── Public Blog ─────────────────────────────────────────────
export async function getBlogPosts(params: { category?: string; search?: string; page?: number; limit?: number } = {}) {
  const p = new URLSearchParams();
  if (params.category) p.set('category', params.category);
  if (params.search) p.set('search', params.search);
  if (params.page) p.set('page', String(params.page));
  if (params.limit) p.set('limit', String(params.limit));
  const qs = p.toString();
  const r = await axios.get(`${BASE}/blog${qs ? '?' + qs : ''}`);
  return r.data;
}

export async function getBlogPost(slug: string) {
  const r = await axios.get(`${BASE}/blog/${slug}`);
  return r.data;
}

// ── Properties (search/list) ──────────────────────────────────
export async function getProperties(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/properties${p ? '?' + p : ''}`);
  return r.data;
}

export async function getPropertyCount() {
  const r = await api.get('/properties/count');
  return r.data;
}

// ── Jobs & Nearby Contractors ──────────────────────────────────
export async function getJobs() {
  const r = await api.get('/jobs');
  return r.data;
}

export async function getNearbyContractors(lat: number, lon: number, radiusKm = 20) {
  const r = await api.get(`/contractors/nearby?lat=${lat}&lon=${lon}&radiusKm=${radiusKm}`);
  return r.data;
}

// ── Analytics & Reports ───────────────────────────────────────
export async function getPortfolioAnalytics(params: { period?: string } = {}) {
  const r = await api.get(`/analytics/portfolio${params.period ? `?period=${params.period}` : ''}`);
  return r.data;
}

export async function getPortfolioExport(period = '12m', format = 'pdf') {
  const r = await api.get(`/analytics/portfolio/export?period=${period}&format=${format}`, { responseType: 'blob' });
  return r.data;
}

export async function getTenancies(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/tenancies${p ? '?' + p : ''}`);
  return r.data;
}

export async function createTenancy(data: any) {
  const r = await api.post('/tenancies', data);
  return r.data;
}

export async function getAgents(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/agents${p ? '?' + p : ''}`);
  return r.data;
}

export async function getAgent(id: string) {
  const r = await api.get(`/agents/${id}`);
  return r.data;
}

export async function getAgencies(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/agencies${p ? '?' + p : ''}`);
  return r.data;
}

export async function getAgency(id: string) {
  const r = await api.get(`/agencies/${id}`);
  return r.data;
}

export async function getMarketContext(code?: string) {
  const r = await api.get(code ? `/market-context/${code}` : '/market-context');
  return r.data;
}

// ── Messaging ─────────────────────────────────────────────
export async function getConversations(page = 1, limit = 20) {
  const r = await api.get(`/messaging/conversations?page=${page}&limit=${limit}`);
  return r.data;
}

export async function getOrCreateConversation(data: {
  participantIds: string[];
  context?: { type: string; refId?: string; title?: string };
}) {
  const r = await api.post('/messaging/conversations', data);
  return r.data;
}

export async function getConversation(id: string) {
  const r = await api.get(`/messaging/conversations/${id}`);
  return r.data;
}

export async function getMessages(convId: string, page = 1, limit = 30) {
  const r = await api.get(`/messaging/conversations/${convId}/messages?page=${page}&limit=${limit}`);
  return r.data;
}

export async function markConversationRead(convId: string) {
  await api.post(`/messaging/conversations/${convId}/read`);
}

export async function getTotalUnread() {
  const r = await api.get('/messaging/unread');
  return r.data as number;
}

export async function getUserPresence(userIds: string[]) {
  const r = await api.post('/messaging/presence', { userIds });
  return r.data as Record<string, boolean>;
}

// ── Billing ───────────────────────────────────────────────
export async function getAllBillingRegions() {
  const r = await api.get('/billing/regions');
  return r.data;
}

export async function getRegionalPlans(region: string) {
  const r = await api.get(`/billing/plans/${region}`);
  return r.data;
}

export async function getCurrentBilling() {
  const r = await api.get('/billing/current');
  return r.data;
}

export async function changePlan(data: { plan: string; billing: 'monthly' | 'annual'; region: string }) {
  const r = await api.post('/billing/plan', data);
  return r.data;
}

export async function getBillingQuote(data: {
  region: string; plan: string; billing: string;
  units: number; addOns?: string[]; includeVat?: boolean;
}) {
  const r = await api.post('/billing/quote', data);
  return r.data;
}

export async function getCommissionCalc(region: string, type: string, amount: number) {
  const r = await api.get(`/billing/commission/${region}/${type}?amount=${amount}`);
  return r.data;
}

// ── MFA / Security ────────────────────────────────────────
export async function getMfaSetup() {
  const r = await api.post('/auth/mfa/setup');
  return r.data as { secret: string; qrCodeUrl: string };
}

export async function confirmMfaSetup(token: string) {
  const r = await api.post('/auth/mfa/confirm', { token });
  return r.data;
}

export async function disableMfaSetup(token: string) {
  const r = await api.post('/auth/mfa/disable', { token });
  return r.data;
}

export async function changePassword(data: { currentPassword: string; newPassword: string }) {
  const r = await api.post('/auth/change-password', data);
  return r.data;
}

export async function getActiveSessions() {
  const r = await api.get('/auth/sessions');
  return r.data;
}

export async function revokeSession(sessionId: string) {
  await api.delete(`/auth/sessions/${sessionId}`);
}

export async function revokeAllSessions() {
  await api.delete('/auth/sessions');
}

// ── Developer API ─────────────────────────────────────────────
export async function listDeveloperProjects(params: { status?: string; page?: number; limit?: number } = {}) {
  const q = new URLSearchParams(params as any).toString();
  const r = await api.get(`/developer/projects${q ? `?${q}` : ''}`);
  return r.data;
}
export async function getDeveloperProject(id: string) {
  const r = await api.get(`/developer/projects/${id}`);
  return r.data;
}
export async function createDeveloperProject(dto: any) {
  const r = await api.post('/developer/projects', dto);
  return r.data;
}
export async function updateDeveloperProject(id: string, dto: any) {
  const r = await api.patch(`/developer/projects/${id}`, dto);
  return r.data;
}
export async function listDeveloperUnits(projectId: string, status?: string) {
  const q = status ? `?status=${status}` : '';
  const r = await api.get(`/developer/projects/${projectId}/units${q}`);
  return r.data;
}
export async function createDeveloperUnit(projectId: string, dto: any) {
  const r = await api.post(`/developer/projects/${projectId}/units`, dto);
  return r.data;
}
export async function updateUnitStatus(unitId: string, status: string, buyerId?: string) {
  const r = await api.patch(`/developer/units/${unitId}/status`, { status, buyerId });
  return r.data;
}
export async function getDeveloperPipeline(projectId?: string) {
  const q = projectId ? `?projectId=${projectId}` : '';
  const r = await api.get(`/developer/pipeline${q}`);
  return r.data;
}
export async function advancePipelineStage(pipelineId: string, stage: string) {
  const r = await api.patch(`/developer/pipeline/${pipelineId}/stage`, { stage });
  return r.data;
}

// ── Investor API ──────────────────────────────────────────────
export async function saveInvestorAnalysis(data: any) {
  const r = await api.post('/investor/analyses', data);
  return r.data;
}
export async function listInvestorAnalyses(limit = 20) {
  const r = await api.get(`/investor/analyses?limit=${limit}`);
  return r.data;
}
export async function deleteInvestorAnalysis(id: string) {
  await api.delete(`/investor/analyses/${id}`);
}
export async function getInvestorPortfolio() {
  const r = await api.get('/investor/portfolio');
  return r.data;
}
export async function getInvestorHeatMap(params: { regionCode?: string; metric?: string } = {}) {
  const q = new URLSearchParams(params as any).toString();
  const r = await api.get(`/investor/heatmap${q ? `?${q}` : ''}`);
  return r.data;
}
export async function getYieldIndex(regionCode = 'GB') {
  const r = await api.get(`/investor/yield-index?regionCode=${regionCode}`);
  return r.data;
}

// ── Mortgage API ──────────────────────────────────────────────
export async function calculateMortgageAffordability(data: any) {
  const r = await api.post('/mortgage/affordability', data);
  return r.data;
}
export async function getMortgageProducts(propertyValue: number, depositAmount: number, termYears = 25) {
  const r = await api.get(`/mortgage/products?propertyValue=${propertyValue}&depositAmount=${depositAmount}&termYears=${termYears}`);
  return r.data;
}
export async function submitMortgageDip(data: any) {
  const r = await api.post('/mortgage/dip', data);
  return r.data;
}
export async function getMortgageDip(dipId: string) {
  const r = await api.get(`/mortgage/dip/${dipId}`);
  return r.data;
}

// ── Boosted Listings API ──────────────────────────────────────
export async function getBoostedListingPrices(regionCode = 'GB') {
  const r = await api.get(`/boosted-listings/prices?region=${regionCode}`);
  return r.data;
}
export async function listBoostedListings() {
  const r = await api.get('/boosted-listings');
  return r.data;
}
export async function createBoost(data: {
  propertyId: string; boostType: 'featured' | 'premium' | 'spotlight';
  duration: 'daily' | 'weekly' | 'monthly'; regionCode?: string;
}) {
  const r = await api.post('/boosted-listings', data);
  return r.data;
}
export async function cancelBoost(boostId: string) {
  await api.delete(`/boosted-listings/${boostId}`);
}
export async function trackBoostImpression(propertyId: string) {
  await api.post(`/boosted-listings/${propertyId}/impression`).catch(() => {});
}
export async function trackBoostClick(propertyId: string) {
  await api.post(`/boosted-listings/${propertyId}/click`).catch(() => {});
}

// ── Kiki extended endpoints ───────────────────────────────────
export async function kikiListingIntelligence(propertyId: string) {
  const r = await api.get(`/kiki/listing/intelligence/${propertyId}`);
  return r.data;
}
export async function kikiScreenTenant(data: any) {
  const r = await api.post('/kiki/tenant/screen', data);
  return r.data;
}
export async function kikiContractAudit() {
  const r = await api.get('/kiki/contracts/audit');
  return r.data;
}
export async function kikiDeveloperInventory(projectId: string) {
  const r = await api.get(`/kiki/developer/inventory/${projectId}`);
  return r.data;
}
export async function kikiInvestorAnalytics(data: any) {
  const r = await api.post('/kiki/investor/analytics', data);
  return r.data;
}

// ── Profile ─────────────────────────────────────────────────
export async function updateProfile(data: { firstName?: string; lastName?: string; phone?: string; bio?: string; city?: string; country?: string }) {
  const r = await api.patch('/auth/profile', data);
  return r.data;
}

export async function updateUserPreferences(data: { currency?: string }) {
  const r = await api.patch('/auth/preferences', data);
  return r.data;
}

// ── Inspections ──────────────────────────────────────────────
export async function getInspections(params: { propertyId?: string; status?: string; limit?: number } = {}) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/properties/inspections${p ? '?' + p : ''}`);
  return r.data;
}

export async function createInspection(data: { propertyId: string; tenancyId?: string; inspectionType: string; scheduledAt: string; notes?: string }) {
  const r = await api.post('/properties/inspections', data);
  return r.data;
}

export async function updateInspection(id: string, data: Partial<{ status: string; notes: string; reportUrl: string; completedAt: string }>) {
  const r = await api.patch(`/properties/inspections/${id}`, data);
  return r.data;
}

// ── Team management ──────────────────────────────────────────
export async function getTeamMembers(params: { page?: number; limit?: number } = {}) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/admin/team${p ? '?' + p : ''}`);
  return r.data;
}

export async function inviteTeamMember(data: { email: string; role: string; firstName?: string; lastName?: string }) {
  const r = await api.post('/admin/team/invite', data);
  return r.data;
}

export async function updateTeamMemberRole(id: string, role: string) {
  const r = await api.patch(`/admin/team/${id}/role`, { role });
  return r.data;
}

export async function removeTeamMember(id: string) {
  await api.delete(`/admin/team/${id}`);
}

// ── Reports ──────────────────────────────────────────────────
export async function getReports(type = 'portfolio', range = '12m') {
  const r = await api.get(`/analytics/reports?type=${type}&range=${range}`);
  return r.data;
}

export async function getLandlordSummary() {
  const r = await api.get('/analytics/landlord-summary');
  return r.data;
}

// ── Offers ───────────────────────────────────────────────────
export async function updateOfferStatus(id: string, status: string, message?: string) {
  const r = await api.patch(`/crm/offers/${id}/status`, { status, message });
  return r.data;
}

export async function getOffers(params: { propertyId?: string; status?: string } = {}) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/crm/offers${p ? '?' + p : ''}`);
  return r.data;
}

// ── Marketplace ──────────────────────────────────────────────
export async function getMarketplaceContractors(params: { trade?: string; search?: string; radius?: number } = {}) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/marketplace/contractors${p ? '?' + p : ''}`);
  return r.data;
}

// ── Viewings (extended) ──────────────────────────────────────
export async function getViewingsByFilter(filter: 'upcoming' | 'past' | 'all', limit = 50) {
  const r = await api.get(`/crm/viewings?filter=${filter}&limit=${limit}`);
  return r.data;
}

export async function updateViewingStatus(id: string, status: string) {
  const r = await api.patch(`/crm/viewings/${id}/status`, { status });
  return r.data;
}

// ── Lead Prospecting ──────────────────────────────────────────
export async function getProspectingLeads(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/lead-prospecting/leads${p ? '?' + p : ''}`);
  return r.data;
}
export async function getProspectingLead(id: string) {
  const r = await api.get(`/lead-prospecting/leads/${id}`);
  return r.data;
}
export async function runProspectingAnalysis(data: { postcode?: string; radius?: number; propertyType?: string }) {
  const r = await api.post('/lead-prospecting/analyze', data);
  return r.data;
}
export async function scoreProspectingLead(id: string) {
  const r = await api.post(`/lead-prospecting/leads/${id}/score`);
  return r.data;
}
export async function generateOutreach(id: string) {
  const r = await api.post(`/lead-prospecting/leads/${id}/outreach`);
  return r.data;
}
export async function getProspectingStats() {
  const r = await api.get('/lead-prospecting/stats');
  return r.data;
}

// ── Lead Flow ─────────────────────────────────────────────────
export async function getLeadFlowRules() {
  const r = await api.get('/lead-flow/rules');
  return r.data;
}
export async function createLeadFlowRule(data: any) {
  const r = await api.post('/lead-flow/rules', data);
  return r.data;
}
export async function updateLeadFlowRule(id: string, data: any) {
  const r = await api.patch(`/lead-flow/rules/${id}`, data);
  return r.data;
}
export async function getLeadFlowInbox(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/lead-flow/inbox${p ? '?' + p : ''}`);
  return r.data;
}
export async function assignLeadFlowLead(id: string, agentId: string) {
  const r = await api.post(`/lead-flow/leads/${id}/assign`, { agentId });
  return r.data;
}
export async function getLeadFlowStats() {
  const r = await api.get('/lead-flow/stats');
  return r.data;
}

// ── Calendar Sync ─────────────────────────────────────────────
export async function getCalendarEvents(params: { start?: string; end?: string; type?: string } = {}) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/calendar/events${p ? '?' + p : ''}`);
  return r.data;
}
export async function createCalendarEvent(data: any) {
  const r = await api.post('/calendar/events', data);
  return r.data;
}
export async function updateCalendarEvent(id: string, data: any) {
  const r = await api.patch(`/calendar/events/${id}`, data);
  return r.data;
}
export async function deleteCalendarEvent(id: string) {
  await api.delete(`/calendar/events/${id}`);
}
export async function getCalendarSyncStatus() {
  const r = await api.get('/calendar/sync/status');
  return r.data;
}
export async function connectCalendarProvider(data: { provider: string; credentials: any }) {
  const r = await api.post('/calendar/sync/connect', data);
  return r.data;
}
export async function getCalendarConnections() {
  const r = await api.get('/calendar/connections');
  return r.data;
}
export async function disconnectCalendarConnection(id: string) {
  await api.delete(`/calendar/connections/${id}`);
}

// ── Email Integration ─────────────────────────────────────────
export async function getEmailThreads(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/email/threads${p ? '?' + p : ''}`);
  return r.data;
}
export async function getEmailThread(id: string) {
  const r = await api.get(`/email/threads/${id}`);
  return r.data;
}
export async function sendEmail(data: { to: string[]; subject: string; body: string; threadId?: string }) {
  const r = await api.post('/email/send', data);
  return r.data;
}
export async function getEmailTemplates() {
  const r = await api.get('/email/templates');
  return r.data;
}
export async function createEmailTemplate(data: { name: string; subject: string; bodyHtml: string; category: string }) {
  const r = await api.post('/email/templates', data);
  return r.data;
}
export async function getEmailStats() {
  const r = await api.get('/email/stats');
  return r.data;
}

// ── Task Management ───────────────────────────────────────────
export async function getTasks(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/tasks${p ? '?' + p : ''}`);
  return r.data;
}
export async function getTask(id: string) {
  const r = await api.get(`/tasks/${id}`);
  return r.data;
}
export async function createTask(data: any) {
  const r = await api.post('/tasks', data);
  return r.data;
}
export async function updateTask(id: string, data: any) {
  const r = await api.patch(`/tasks/${id}`, data);
  return r.data;
}
export async function deleteTask(id: string) {
  await api.delete(`/tasks/${id}`);
}
export async function getTaskStats() {
  const r = await api.get('/tasks/stats');
  return r.data;
}

// ── Property Marketing ────────────────────────────────────────
export async function getMarketingCampaigns(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/marketing/campaigns${p ? '?' + p : ''}`);
  return r.data;
}
export async function createMarketingCampaign(data: any) {
  const r = await api.post('/marketing/campaigns', data);
  return r.data;
}
export async function getMarketingCampaign(id: string) {
  const r = await api.get(`/marketing/campaigns/${id}`);
  return r.data;
}
export async function syndicateToPortals(propertyId: string, portals: string[]) {
  const r = await api.post(`/marketing/syndicate`, { propertyId, portals });
  return r.data;
}
export async function getMarketingAnalytics(propertyId?: string) {
  const q = propertyId ? `?propertyId=${propertyId}` : '';
  const r = await api.get(`/marketing/analytics${q}`);
  return r.data;
}
export async function getMarketingStats() {
  const r = await api.get('/marketing/stats');
  return r.data;
}

// ── Tenancy Conversion ────────────────────────────────────────
export async function getConversionTasks(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/tenancy-conversion/tasks${p ? '?' + p : ''}`);
  return r.data;
}
export async function convertTenancy(id: string, data: any) {
  const r = await api.post(`/tenancy-conversion/tenancies/${id}/convert`, data);
  return r.data;
}
export async function getConversionStats() {
  const r = await api.get('/tenancy-conversion/stats');
  return r.data;
}
export async function bulkConvertTenancies(data: { tenancyIds: string[]; conversionType: string; effectiveDate?: string }) {
  const r = await api.post('/tenancy-conversion/bulk', data);
  return r.data;
}

// ── Info Sheet Tracking ───────────────────────────────────────
export async function getInfoSheets(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/info-sheets${p ? '?' + p : ''}`);
  return r.data;
}
export async function getInfoSheet(id: string) {
  const r = await api.get(`/info-sheets/${id}`);
  return r.data;
}
export async function generateInfoSheet(tenancyId: string) {
  const r = await api.post(`/info-sheets/generate`, { tenancyId });
  return r.data;
}
export async function getInfoSheetStats() {
  const r = await api.get('/info-sheets/stats');
  return r.data;
}
export async function downloadInfoSheet(id: string): Promise<Blob> {
  const r = await api.get(`/info-sheets/${id}/download`, { responseType: 'blob' });
  return r.data;
}

// ── Client Accounting ─────────────────────────────────────────
export async function getClientLedgers(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/client-accounting/ledgers${p ? '?' + p : ''}`);
  return r.data;
}
export async function getLedgerEntries(ledgerId: string, params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/client-accounting/ledgers/${ledgerId}/entries${p ? '?' + p : ''}`);
  return r.data;
}
export async function createInvoice(data: any) {
  const r = await api.post('/client-accounting/invoices', data);
  return r.data;
}
export async function getInvoices(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/client-accounting/invoices${p ? '?' + p : ''}`);
  return r.data;
}
export async function getAgedDebtor() {
  const r = await api.get('/client-accounting/aged-debtor');
  return r.data;
}
export async function getAccountingStats() {
  const r = await api.get('/client-accounting/stats');
  return r.data;
}

// ── Commission Tracking ───────────────────────────────────────
export async function getCommissionStructures(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/commission/structures${p ? '?' + p : ''}`);
  return r.data;
}
export async function createCommissionStructure(data: any) {
  const r = await api.post('/commission/structures', data);
  return r.data;
}
export async function getCommissions(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/commission/commissions${p ? '?' + p : ''}`);
  return r.data;
}
export async function processCommissionPayout(id: string) {
  const r = await api.post(`/commission/commissions/${id}/payout`);
  return r.data;
}
export async function getCommissionLeaderboard() {
  const r = await api.get('/commission/leaderboard');
  return r.data;
}
export async function getCommissionStats() {
  const r = await api.get('/commission/stats');
  return r.data;
}

// ── Fee Management ────────────────────────────────────────────
export async function getFeeStructures(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/fees/structures${p ? '?' + p : ''}`);
  return r.data;
}
export async function createFeeStructure(data: any) {
  const r = await api.post('/fees/structures', data);
  return r.data;
}
export async function getFeeAgreements(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/fees/agreements${p ? '?' + p : ''}`);
  return r.data;
}
export async function createFeeAgreement(data: any) {
  const r = await api.post('/fees/agreements', data);
  return r.data;
}
export async function getFeeInvoices(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/fees/invoices${p ? '?' + p : ''}`);
  return r.data;
}
export async function getFeeStats() {
  const r = await api.get('/fees/stats');
  return r.data;
}

// ── MTD Compliance ────────────────────────────────────────────
export async function getMtdReturns(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/mtd/returns${p ? '?' + p : ''}`);
  return r.data;
}
export async function getMtdReturn(id: string) {
  const r = await api.get(`/mtd/returns/${id}`);
  return r.data;
}
export async function submitMtdReturn(id: string) {
  const r = await api.post(`/mtd-compliance/submit/${id}`);
  return r.data;
}
export async function getMtdIncomeEstimates() {
  const r = await api.get('/mtd/income-estimates');
  return r.data;
}
export async function getMtdStats() {
  const r = await api.get('/mtd/stats');
  return r.data;
}
export async function getMtdDeadlines() {
  const r = await api.get('/mtd/deadlines');
  return r.data;
}
export async function createMtdVatReturn(dto: {
  periodKey: string; periodStart: string; periodEnd: string;
  totalSales: number; totalExempt: number; totalVatDue: number;
  totalVatReclaimed: number; netVatDue: number; vrn?: string; dueAt?: string;
}) {
  const r = await api.post('/mtd-compliance/vat-returns', dto);
  return r.data;
}
export async function getMtdVatReturns(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/mtd-compliance/vat-returns${p ? '?' + p : ''}`);
  return r.data;
}

// ── Digital Records ─────────────────────────────────────────────
export async function createDigitalRecord(dto: any) {
  const r = await api.post('/mtd-compliance/digital-records', dto);
  return r.data;
}
export async function getDigitalRecords(taxYear: string, params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/mtd-compliance/digital-records/${taxYear}${p ? '?' + p : ''}`);
  return r.data;
}
export async function getDigitalRecordSummary(taxYear: string, quarter?: string) {
  const q = quarter ? `?quarter=${quarter}` : '';
  const r = await api.get(`/mtd-compliance/digital-records/summary/${taxYear}${q}`);
  return r.data;
}
export async function getQuarterlyTotals(taxYear: string) {
  const r = await api.get(`/mtd-compliance/digital-records/quarterly/${taxYear}`);
  return r.data;
}
export async function excludeDigitalRecord(id: string, reason: string) {
  const r = await api.post(`/mtd-compliance/digital-records/${id}/exclude`, { reason });
  return r.data;
}
export async function includeDigitalRecord(id: string) {
  const r = await api.post(`/mtd-compliance/digital-records/${id}/include`);
  return r.data;
}
export async function deleteDigitalRecord(id: string) {
  const r = await api.delete(`/mtd-compliance/digital-records/${id}`);
  return r.data;
}

// ── Quarterly Deadlines ────────────────────────────────────────
export async function ensureQuarterlyDeadlines(taxYear: string) {
  const r = await api.post(`/mtd-compliance/deadlines/ensure/${taxYear}`);
  return r.data;
}
export async function getQuarterlyDeadlines(taxYear?: string) {
  const q = taxYear ? `?taxYear=${taxYear}` : '';
  const r = await api.get(`/mtd-compliance/deadlines${q}`);
  return r.data;
}
export async function getDeadlineStats() {
  const r = await api.get('/mtd-compliance/deadlines/stats');
  return r.data;
}

// ── HMRC Auth ──────────────────────────────────────────────────
export async function getHmrcAuthUrl() {
  const r = await api.get('/mtd/auth/url');
  return r.data;
}
export async function getHmrcConnectionStatus() {
  const r = await api.get('/mtd/connection/status');
  return r.data;
}
export async function disconnectHmrc() {
  const r = await api.post('/mtd/auth/disconnect');
  return r.data;
}
export async function getHmrcVatObligations(vrn: string, params?: { status?: string; from?: string; to?: string }) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/mtd-compliance/hmrc/vat/obligations/${vrn}${p ? '?' + p : ''}`);
  return r.data;
}
export async function getHmrcVatLiabilities(vrn: string, from: string, to: string) {
  const r = await api.get(`/mtd-compliance/hmrc/vat/liabilities/${vrn}?from=${from}&to=${to}`);
  return r.data;
}
export async function getHmrcVatPayments(vrn: string, from: string, to: string) {
  const r = await api.get(`/mtd-compliance/hmrc/vat/payments/${vrn}?from=${from}&to=${to}`);
  return r.data;
}
export async function getHmrcVatPenalties(vrn: string) {
  const r = await api.get(`/mtd-compliance/hmrc/vat/penalties/${vrn}`);
  return r.data;
}
export async function getHmrcBusinesses(nino: string) {
  const r = await api.get(`/mtd-compliance/hmrc/businesses/${nino}`);
  return r.data;
}
export async function getHmrcPropertyBusinesses(nino: string) {
  const r = await api.get(`/mtd-compliance/hmrc/property/uk/${nino}`);
  return r.data;
}
export async function getHmrcObligations(nino: string, businessId: string, params?: { from?: string; to?: string }) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/mtd-compliance/hmrc/obligations/${nino}/${businessId}${p ? '?' + p : ''}`);
  return r.data;
}
export async function triggerHmrcCalculation(nino: string, taxYear: string) {
  const r = await api.post(`/mtd-compliance/hmrc/calculation/${nino}/${taxYear}`);
  return r.data;
}
export async function getHmrcCalculations(nino: string, taxYear: string) {
  const r = await api.get(`/mtd-compliance/hmrc/calculations/${nino}/${taxYear}`);
  return r.data;
}
export async function getHmrcCalculation(nino: string, taxYear: string, calculationId: string) {
  const r = await api.get(`/mtd-compliance/hmrc/calculation/${nino}/${taxYear}/${calculationId}`);
  return r.data;
}
export async function getHmrcVatCustomerInfo(vrn: string) {
  const r = await api.get(`/mtd-compliance/hmrc/vat/customer-info/${vrn}`);
  return r.data;
}
export async function getHmrcVatReturn(vrn: string, periodKey: string) {
  const r = await api.get(`/mtd-compliance/hmrc/vat/return/${vrn}/${periodKey}`);
  return r.data;
}
export async function checkVatNumber(vrn: string) {
  const r = await api.get(`/mtd-compliance/hmrc/vat/lookup/${vrn}`);
  return r.data;
}
export async function checkVatNumberWithDate(vrn: string, checkDate: string) {
  const r = await api.get(`/mtd-compliance/hmrc/vat/lookup/${vrn}/${checkDate}`);
  return r.data;
}
export async function getHmrcBusinessDetails(nino: string, businessId: string) {
  const r = await api.get(`/mtd-compliance/hmrc/businesses/${nino}/${businessId}`);
  return r.data;
}
export async function getHmrcSelfEmploymentPeriods(nino: string, businessId: string, params?: { from?: string; to?: string }) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/mtd-compliance/hmrc/self-employment/${nino}/${businessId}/periods${p ? '?' + p : ''}`);
  return r.data;
}
export async function submitHmrcSelfEmploymentPeriod(nino: string, businessId: string, periodStart: string, periodEnd: string, body: Record<string, unknown>) {
  const r = await api.post(`/mtd-compliance/hmrc/self-employment/${nino}/${businessId}/period/${periodStart}/${periodEnd}`, body);
  return r.data;
}
export async function getHmrcSelfEmploymentAnnual(nino: string, businessId: string, taxYear: string) {
  const r = await api.get(`/mtd-compliance/hmrc/self-employment/${nino}/${businessId}/annual/${taxYear}`);
  return r.data;
}
export async function submitHmrcSelfEmploymentAnnual(nino: string, businessId: string, taxYear: string, body: Record<string, unknown>) {
  const r = await api.put(`/mtd-compliance/hmrc/self-employment/${nino}/${businessId}/annual/${taxYear}`, body);
  return r.data;
}
export async function getHmrcUkPropertyPeriods(nino: string, businessId: string, params?: { from?: string; to?: string }) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/mtd-compliance/hmrc/property/uk/${nino}/${businessId}/periods${p ? '?' + p : ''}`);
  return r.data;
}
export async function submitHmrcUkPropertyPeriod(nino: string, businessId: string, periodStart: string, periodEnd: string, body: Record<string, unknown>) {
  const r = await api.post(`/mtd-compliance/hmrc/property/uk/${nino}/${businessId}/period/${periodStart}/${periodEnd}`, body);
  return r.data;
}
export async function getHmrcUkPropertyAnnual(nino: string, businessId: string, taxYear: string) {
  const r = await api.get(`/mtd-compliance/hmrc/property/uk/${nino}/${businessId}/annual/${taxYear}`);
  return r.data;
}
export async function submitHmrcUkPropertyAnnual(nino: string, businessId: string, taxYear: string, body: Record<string, unknown>) {
  const r = await api.put(`/mtd-compliance/hmrc/property/uk/${nino}/${businessId}/annual/${taxYear}`, body);
  return r.data;
}
export async function getHmrcForeignPropertyBusinesses(nino: string) {
  const r = await api.get(`/mtd-compliance/hmrc/property/foreign/${nino}`);
  return r.data;
}
export async function submitHmrcForeignPropertyPeriod(nino: string, businessId: string, periodStart: string, periodEnd: string, body: Record<string, unknown>) {
  const r = await api.post(`/mtd-compliance/hmrc/property/foreign/${nino}/${businessId}/period/${periodStart}/${periodEnd}`, body);
  return r.data;
}
export async function getHmrcEndOfPeriodObligations(nino: string, params?: { from?: string; to?: string }) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/mtd-compliance/hmrc/obligations/end-of-period/${nino}${p ? '?' + p : ''}`);
  return r.data;
}
export async function submitHmrcEndOfPeriodStatement(nino: string, businessId: string, body: Record<string, unknown>) {
  const r = await api.post(`/mtd-compliance/hmrc/obligations/end-of-period/${nino}/${businessId}`, body);
  return r.data;
}
export async function getHmrcFinalDeclarationObligations(nino: string, taxYear: string) {
  const r = await api.get(`/mtd-compliance/hmrc/obligations/final-declaration/${nino}/${taxYear}`);
  return r.data;
}
export async function submitHmrcFinalDeclaration(nino: string, taxYear: string, body: Record<string, unknown>) {
  const r = await api.put(`/mtd-compliance/hmrc/obligations/final-declaration/${nino}/${taxYear}`, body);
  return r.data;
}
export async function getHmrcEmploymentIncome(nino: string, taxYear?: string) {
  const qs = taxYear ? `?taxYear=${taxYear}` : '';
  const r = await api.get(`/mtd-compliance/hmrc/income/employments/${nino}${qs}`);
  return r.data;
}
export async function getHmrcSelfEmploymentIncome(nino: string, taxYear?: string) {
  const qs = taxYear ? `?taxYear=${taxYear}` : '';
  const r = await api.get(`/mtd-compliance/hmrc/income/self-employments/${nino}${qs}`);
  return r.data;
}
export async function getHmrcPropertyIncome(nino: string, taxYear?: string) {
  const qs = taxYear ? `?taxYear=${taxYear}` : '';
  const r = await api.get(`/mtd-compliance/hmrc/income/properties/${nino}${qs}`);
  return r.data;
}
export async function getHmrcIndividualDetails(nino: string) {
  const r = await api.get(`/mtd-compliance/hmrc/individual/${nino}`);
  return r.data;
}
export async function getHmrcLosses(nino: string, lossType?: string) {
  const qs = lossType ? `?lossType=${lossType}` : '';
  const r = await api.get(`/mtd-compliance/hmrc/losses/${nino}${qs}`);
  return r.data;
}
export async function getHmrcLossDetails(nino: string, lossId: string) {
  const r = await api.get(`/mtd-compliance/hmrc/losses/${nino}/${lossId}`);
  return r.data;
}
export async function carryForwardHmrcLoss(nino: string, lossType: string, taxYear: string, body: Record<string, unknown>) {
  const r = await api.post(`/mtd-compliance/hmrc/losses/${nino}/carry-forward/${lossType}/${taxYear}`, body);
  return r.data;
}
export async function updateHmrcLossAmount(nino: string, lossId: string, amount: number) {
  const r = await api.put(`/mtd-compliance/hmrc/losses/${nino}/${lossId}`, { amount });
  return r.data;
}
export async function deleteHmrcLoss(nino: string, lossId: string) {
  const r = await api.delete(`/mtd-compliance/hmrc/losses/${nino}/${lossId}`);
  return r.data;
}
export async function getHmrcBroughtForwardLosses(nino: string) {
  const r = await api.get(`/mtd-compliance/hmrc/losses/${nino}/brought-forward`);
  return r.data;
}
export async function applyHmrcBroughtForwardLoss(nino: string, lossId: string, taxYear: string, body: Record<string, unknown>) {
  const r = await api.post(`/mtd-compliance/hmrc/losses/${nino}/${lossId}/use/${taxYear}`, body);
  return r.data;
}
export async function createHmrcLoss(nino: string, lossType: string, body: Record<string, unknown>) {
  const r = await api.post(`/mtd-compliance/hmrc/losses/${nino}/${lossType}`, body);
  return r.data;
}
export async function validateHmrcFraudHeaders() {
  const r = await api.get('/mtd-compliance/hmrc/fraud-headers/validate');
  return r.data;
}
export async function getHmrcSampleFraudHeaders() {
  const r = await api.get('/mtd-compliance/hmrc/fraud-headers/sample');
  return r.data;
}
export async function createHmrcAgentAuth(body: { service: 'mtd-vat' | 'mtd-it'; clientIdentifier?: string }) {
  const r = await api.post('/mtd-compliance/hmrc/agent/authorise', body);
  return r.data;
}
export async function getHmrcAgentAuthStatus(authorisationId: string) {
  const r = await api.get(`/mtd-compliance/hmrc/agent/status/${authorisationId}`);
  return r.data;
}
export async function cancelHmrcAgentAuth(authorisationId: string) {
  const r = await api.post(`/mtd-compliance/hmrc/agent/cancel/${authorisationId}`);
  return r.data;
}

// ── AI Compliance ─────────────────────────────────────────────
export async function getAutoCertChecks(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/ai-compliance/checks${p ? '?' + p : ''}`);
  return r.data;
}
export async function runAutoCertCheck(propertyId: string) {
  const r = await api.post(`/ai-compliance/checks`, { propertyId });
  return r.data;
}
export async function getAutoCertCertificates(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/ai-compliance/certificates${p ? '?' + p : ''}`);
  return r.data;
}
export async function generateCertificatePdf(certificateId: string): Promise<{ url: string }> {
  const r = await api.post(`/ai-compliance/certificate/${certificateId}/pdf`);
  return r.data;
}
export async function getAutoCertRenewals() {
  const r = await api.get('/ai-compliance/renewals');
  return r.data;
}
export async function getAiComplianceStats() {
  const r = await api.get('/ai-compliance/stats');
  return r.data;
}

// ── Integrations ──────────────────────────────────────────────
export interface IntegrationItem {
  id: string;
  name: string;
  category: string;
  authType: 'oauth2' | 'apikey' | 'basic' | 'bearer' | 'webhook' | 'public';
  regions: string[];
  tagline?: string;
  description?: string;
  features?: string[];
  popular?: boolean;
}

export async function getIntegrations(params: { category?: string; region?: string } = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/integrations${p ? '?' + p : ''}`);
  return (r.data as Array<IntegrationItem & { type?: string }>).map(i => ({
    ...i,
    authType: (i.authType ?? i.type ?? 'apikey') as IntegrationItem['authType'],
  }));
}
export async function getIntegration(id: string) {
  const r = await api.get(`/integrations/${id}`);
  return r.data;
}
export async function getMyIntegrations() {
  const r = await api.get('/marketplace/integrations/my');
  return r.data;
}
export async function connectIntegration(id: string, credentials: Record<string, unknown> = {}) {
  const r = await api.post(`/marketplace/integrations/${id}/connect`, { config: credentials });
  return r.data;
}
export async function disconnectIntegration(id: string) {
  await api.delete(`/marketplace/integrations/${id}`);
}
export async function startIntegrationOAuth(id: string) {
  const r = await api.get(`/marketplace/integrations/${id}/oauth/start`);
  return r.data;
}
export async function getIntegrationHealth(id: string, agencyId: string) {
  const r = await api.get(`/integrations/health/${agencyId}/${id}`);
  return r.data;
}
export async function getAllIntegrationHealth(agencyId: string) {
  const r = await api.get(`/integrations/health/${agencyId}`);
  return r.data;
}
export async function triggerIntegrationSync(id: string, agencyId: string) {
  const r = await api.post(`/integrations/sync/${id}/bulk`, { agencyId, direction: 'outbound', batchSize: 50 });
  return r.data;
}

// ── Rent Reviews ──────────────────────────────────────────────
export async function getRentReviews(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/rent-reviews${p ? '?' + p : ''}`);
  return r.data;
}
export async function getRentReview(id: string) {
  const r = await api.get(`/rent-reviews/${id}`);
  return r.data;
}
export async function createRentReview(data: any) {
  const r = await api.post('/rent-reviews', data);
  return r.data;
}
export async function getRentReviewStats() {
  const r = await api.get('/rent-reviews/stats');
  return r.data;
}

// ── RRA Compliance ────────────────────────────────────────────
export async function getRraNotices(params: any = {}) {
  const p = new URLSearchParams(params).toString();
  const r = await api.get(`/rra-compliance/notices${p ? '?' + p : ''}`);
  return r.data;
}
export async function createRraNotice(data: any) {
  const r = await api.post('/rra-compliance/notices', data);
  return r.data;
}
export async function getRraStats() {
  const r = await api.get('/rra-compliance/stats');
  return r.data;
}

// ── Public contact / enquiries ───────────────────────────────
export async function submitContactMessage(data: {
  source: 'contact' | 'help' | 'careers' | 'support' | 'demo' | 'new_homes' | 'property';
  name: string; email: string; message: string;
  company?: string; subject?: string; phone?: string;
  propertyId?: string; agentId?: string;
}) {
  const r = await api.post('/contact/messages', data);
  return r.data;
}

// ── Newsletter subscription ───────────────────────────────────
export async function subscribeToNewsletter(data: {
  email: string;
  firstName?: string;
  source?: string;
}) {
  const r = await api.post('/newsletter/subscribe', data);
  return r.data as { id: string; status: 'subscribed' | 'already_subscribed' };
}

// ── Postcode Lookup ──────────────────────────────────────────
export async function lookupPostcode(postcode: string, country = 'GB') {
  const r = await api.get(`/postcode/lookup?postcode=${encodeURIComponent(postcode)}&country=${country}`);
  return r.data;
}

export async function lookupUPRN(uprn: string) {
  const r = await api.get(`/postcode/uprn?uprn=${uprn}`);
  return r.data;
}

export async function geocodeAddress(address: string) {
  const r = await api.get(`/postcode/geocode?address=${encodeURIComponent(address)}`);
  return r.data;
}

// ── AI Content ───────────────────────────────────────────────
export async function generatePropertyDescription(data: any) {
  const r = await api.post('/ai-content/description', data);
  return r.data;
}

export async function generateMultipleDescriptions(data: any) {
  const r = await api.post('/ai-content/descriptions', data);
  return r.data;
}

export async function generateSocialPosts(data: any) {
  const r = await api.post('/ai-content/social', data);
  return r.data;
}

export async function generateEmailCampaign(data: any) {
  const r = await api.post('/ai-content/email', data);
  return r.data;
}

// ── Valuation ────────────────────────────────────────────────
export async function getComparables(params: { postcode: string; propertyType?: string; bedrooms?: number; months?: number }) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/valuation/comparables?${p}`);
  return r.data;
}

export async function calculateAVM(params: { postcode: string; propertyType: string; bedrooms: number; squareFootage?: number }) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/valuation/avm?${p}`);
  return r.data;
}

export async function postcodeAvm(params: { postcode: string; bedrooms: number; propertyType: string; condition?: string; furnished?: string }) {
  const r = await api.post('/kiki/avm', params);
  return r.data;
}

export async function getMarketTrend(postcode: string) {
  const r = await api.get(`/valuation/trend?postcode=${encodeURIComponent(postcode)}`);
  return r.data;
}

// ── Bulk Upload ──────────────────────────────────────────────
export async function parseBulkUpload(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  const r = await api.post('/bulk-upload/parse', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return r.data;
}

export async function importBulkUpload(properties: any[], agencyId: string) {
  const r = await api.post('/bulk-upload/import', { agencyId, properties });
  return r.data;
}

export async function downloadTemplate() {
  window.open('/api/v1/bulk-upload/template', '_blank');
}

export async function getWidgetListings(agencyId: string, params: { limit?: number; display?: string } = {}) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/widget/${agencyId}/listings?${p}`);
  return r.data;
}

export async function saveWidgetConfig(config: any) {
  const r = await api.post('/widget/config', config);
  return r.data;
}

export async function getWidgetConfig() {
  const r = await api.get('/widget/config');
  return r.data;
}

export async function trackWidgetEvent(agencyId: string, body: { type: string; propertyId?: string; metadata?: Record<string, unknown> }) {
  const r = await api.post(`/widget/${agencyId}/events`, body);
  return r.data;
}

// ── Contractor Marketplace ───────────────────────────────────
export async function getContractorTrades() {
  const r = await api.get('/contractors/marketplace/trades');
  return r.data;
}

export async function findContractors(params: { trade: string; postcode?: string; radius?: number; verified?: boolean }) {
  const p = new URLSearchParams(params as any).toString();
  const r = await api.get(`/contractors/marketplace/find?${p}`);
  return r.data;
}

export async function requestContractorQuotes(data: any) {
  const r = await api.post('/contractors/marketplace/quotes', data);
  return r.data;
}

export async function autoDispatchContractors(data: any) {
  const r = await api.post('/contractors/marketplace/dispatch', data);
  return r.data;
}

export async function registerContractor(data: {
  name: string;
  trade: string;
  postcode?: string;
  serviceAreas?: string[];
  specialities?: string[];
  hourlyRate?: number;
  responseTime?: string;
  verified?: boolean;
  featured?: boolean;
}) {
  const r = await api.post('/contractors/marketplace/register', data);
  return r.data;
}

// ── Contractor Self-Service (own profile & jobs) ──────────────
export async function getMyContractorProfile() {
  const r = await api.get('/contractors/me');
  return r.data;
}

export async function createContractorProfile(data: {
  businessName: string;
  trades: string[];
  regionCodes: string[];
  phone: string;
  email: string;
  addressLine1: string;
  city: string;
  postcode: string;
  countryCode: string;
  lat: number;
  lon: number;
  insuranceRef?: string;
  insuranceExpiry?: string;
  vatNumber?: string;
  certifications?: string[];
  bio?: string;
  hourlyRate?: number;
  currency?: string;
}) {
  const r = await api.post('/contractors', data);
  return r.data;
}

export async function updateContractorProfile(id: string, data: Partial<Parameters<typeof createContractorProfile>[0]>) {
  const r = await api.patch(`/contractors/${id}`, data);
  return r.data;
}

export async function getMyJobs(status?: string) {
  const r = await api.get(`/jobs/mine${status ? `?status=${status}` : ''}`);
  return r.data;
}

export async function acceptJob(id: string) {
  const r = await api.post(`/jobs/${id}/accept`);
  return r.data;
}

export async function startJob(id: string) {
  const r = await api.post(`/jobs/${id}/start`);
  return r.data;
}

export async function completeJob(id: string, data: { notes?: string; photos?: string[]; actualCost?: number; invoiceUrl?: string }) {
  const r = await api.post(`/jobs/${id}/complete`, data);
  return r.data;
}

// ── Verification ─────────────────────────────────────────────
export async function getAgentTrustScore(agentId: string) {
  const r = await api.get(`/verification/trust-score/${agentId}`);
  return r.data;
}

export async function verifyAgentAML(agentId: string, country = 'GB') {
  const r = await api.get(`/verification/aml/${agentId}?country=${country}`);
  return r.data;
}

export async function verifyAgentProfessional(agentId: string, country = 'GB') {
  const r = await api.get(`/verification/professional/${agentId}?country=${country}`);
  return r.data;
}

export async function submitIdentityVerification(agentId: string, documents: any[], selfieUrl?: string) {
  const r = await api.post(`/verification/identity/agent/${agentId}`, { documents, selfieUrl });
  return r.data;
}

// ── Integration Segments ─────────────────────────────────────
export async function getSegments() {
  const r = await api.get('/segments');
  return r.data;
}

export async function getSegment(segmentId: string) {
  const r = await api.get(`/segments/${segmentId}`);
  return r.data;
}

export async function getSegmentPartners(segmentId: string) {
  const r = await api.get(`/segments/${segmentId}/partners`);
  return r.data;
}

export async function connectSegmentPartner(segmentId: string, config: any) {
  const r = await api.post(`/segments/${segmentId}/connect`, config);
  return r.data;
}

export async function disconnectSegmentPartner(segmentId: string, partnerId: string, agencyId: string) {
  const r = await api.post(`/segments/${segmentId}/disconnect/${partnerId}?agencyId=${agencyId}`);
  return r.data;
}

export async function getSegmentStatus(segmentId: string, agencyId: string) {
  const r = await api.get(`/segments/${segmentId}/status/${agencyId}`);
  return r.data;
}

export async function syncSegmentPartner(segmentId: string, partnerId: string, agencyId: string, options?: any) {
  const r = await api.post(`/segments/${segmentId}/sync/${partnerId}?agencyId=${agencyId}`, options || {});
  return r.data;
}

export async function syncSegmentAll(segmentId: string, agencyId: string) {
  const r = await api.post(`/segments/${segmentId}/sync-all?agencyId=${agencyId}`);
  return r.data;
}

export async function syncAllSegments(agencyId: string) {
  const r = await api.post(`/segments/sync-all?agencyId=${agencyId}`);
  return r.data;
}

export async function getAgencyConnections(agencyId: string) {
  const r = await api.get(`/segments/connections/${agencyId}`);
  return r.data;
}

export async function getAgencySegmentStatuses(agencyId: string) {
  const r = await api.get(`/segments/statuses/${agencyId}`);
  return r.data;
}

export async function testAllConnections(agencyId: string) {
  const r = await api.post(`/segments/test/${agencyId}`);
  return r.data;
}

// ── Contractor Verification ──────────────────────────────────
export async function verifyContractor(contractorId: string, data?: any) {
  const r = await api.get(`/contractors/marketplace/verify/${contractorId}`, data ? { data } : undefined);
  return r.data;
}

// ── Playwright Portal Scraping ───────────────────────────────
export async function searchPortals(postcode: string, options?: any) {
  const r = await api.post('/playwright/portal/search', { postcode, ...options });
  return r.data;
}

export async function importFromPortalUrl(url: string) {
  const r = await api.post('/playwright/portal/import-url', { url });
  return r.data;
}

export async function bulkImportFromPortals(listings: any[], agencyId?: string) {
  const r = await api.post('/properties/import-from-portal/bulk', agencyId ? { listings, agencyId } : { listings });
  return r.data;
}

export async function getImportableAgencies() {
  const r = await api.get('/properties/agency-import/agencies');
  return r.data;
}

export async function agencyImport(data: { portals?: string[]; postcode: string; listingType?: 'rent' | 'sale'; agencyId?: string; limit?: number }) {
  const r = await api.post('/properties/agency-import', data);
  return r.data;
}

export async function scrapeAgencyWebsite(data: { url: string; name?: string; platform?: string; scrapeListings?: boolean; scrapeBranches?: boolean }) {
  const r = await api.post('/playwright/agency/scrape', data);
  return r.data;
}

export async function detectAgencyPlatform(url: string) {
  const r = await api.post('/playwright/agency/detect', { url });
  return r.data;
}

export async function scrapeAgencyListings(url: string, platform?: string) {
  const r = await api.post('/playwright/agency/listings', { url, platform });
  return r.data;
}

// ── Playwright Market Data ───────────────────────────────────
export async function getAreaReport(postcode: string) {
  const r = await api.post('/playwright/market/area-report', { postcode });
  return r.data;
}

export async function getSchoolRatings(postcode: string) {
  const r = await api.post('/playwright/market/schools', { postcode });
  return r.data;
}

export async function getCrimeStats(postcode: string) {
  const r = await api.post('/playwright/market/crime', { postcode });
  return r.data;
}

export async function getFloodRisk(postcode: string) {
  const r = await api.post('/playwright/market/flood', { postcode });
  return r.data;
}

export async function getSoldPrices(postcode: string) {
  const r = await api.post('/playwright/market/sold-prices', { postcode });
  return r.data;
}

export async function getBroadbandSpeed(postcode: string) {
  const r = await api.post('/playwright/market/broadband', { postcode });
  return r.data;
}

// ── Playwright Contractor Verification ──────────────────────
export async function playwrightVerifyGasSafe(registrationNumber: string) {
  const r = await api.post('/playwright/verify/gas-safe', { registrationNumber });
  return r.data;
}

export async function playwrightVerifyCSCS(cardNumber: string) {
  const r = await api.post('/playwright/verify/cscs', { cardNumber });
  return r.data;
}

export async function playwrightVerifyNICEIC(certificateNumber: string) {
  const r = await api.post('/playwright/verify/niceic', { certificateNumber });
  return r.data;
}

export async function playwrightVerifyCheckatrade(memberId: string) {
  const r = await api.post('/playwright/verify/checkatrade', { memberId });
  return r.data;
}

export async function playwrightVerifyTrustMark(trustMarkId: string) {
  const r = await api.post('/playwright/verify/trustmark', { trustMarkId });
  return r.data;
}

// ── Property Alerts / Watchlists ─────────────────────────────
export async function getPropertyAlerts(params?: { page?: number; limit?: number; alertType?: string; isActive?: boolean }) {
  const r = await api.get('/property-alerts', { params });
  return r.data;
}

export async function getPropertyAlert(id: string) {
  const r = await api.get(`/property-alerts/${id}`);
  return r.data;
}

export async function createPropertyAlert(data: { name: string; alertType: string; frequency?: string; filters?: any; propertyId?: string }) {
  const r = await api.post('/property-alerts', data);
  return r.data;
}

export async function updatePropertyAlert(id: string, data: any) {
  const r = await api.put(`/property-alerts/${id}`, data);
  return r.data;
}

export async function deletePropertyAlert(id: string) {
  const r = await api.delete(`/property-alerts/${id}`);
  return r.data;
}

export async function getAlertEvents(alertId: string, page?: number, limit?: number) {
  const r = await api.get(`/property-alerts/${alertId}/events`, { params: { page, limit } });
  return r.data;
}

export async function markAlertEventRead(eventId: string) {
  const r = await api.put(`/property-alerts/events/${eventId}/read`);
  return r.data;
}

export async function markAllAlertEventsRead() {
  const r = await api.put('/property-alerts/read-all');
  return r.data;
}

export async function getUnreadAlertCount() {
  const r = await api.get('/property-alerts/unread/count');
  return r.data;
}

// ── Lease Document Parser ───────────────────────────────────
export async function parseLeaseDocument(propertyId: string, file: File) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('propertyId', propertyId);
  const r = await api.post('/lease-parser/parse', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  });
  return r.data;
}

export async function getParsedLeases(params?: { page?: number; limit?: number; propertyId?: string; status?: string }) {
  const r = await api.get('/lease-parser', { params });
  return r.data;
}

export async function getParsedLease(id: string) {
  const r = await api.get(`/lease-parser/${id}`);
  return r.data;
}

export async function deleteParsedLease(id: string) {
  const r = await api.delete(`/lease-parser/${id}`);
  return r.data;
}

export async function reparseLease(id: string) {
  const r = await api.put(`/lease-parser/${id}/reparse`);
  return r.data;
}

export async function getLeaseParserStats() {
  const r = await api.get('/lease-parser/stats');
  return r.data;
}

// ── Virtual Staging ─────────────────────────────────────────
export async function createVirtualStaging(data: { propertyId: string; mediaId: string; imageUrl: string; style?: string; roomType?: string }) {
  const r = await api.post('/virtual-staging', data);
  return r.data;
}

export async function getVirtualStagingJobs(params?: { page?: number; limit?: number; propertyId?: string; status?: string }) {
  const r = await api.get('/virtual-staging', { params });
  return r.data;
}

export async function getVirtualStagingJob(id: string) {
  const r = await api.get(`/virtual-staging/${id}`);
  return r.data;
}

export async function deleteVirtualStagingJob(id: string) {
  const r = await api.delete(`/virtual-staging/${id}`);
  return r.data;
}

export async function retryVirtualStagingJob(id: string) {
  const r = await api.put(`/virtual-staging/${id}/retry`);
  return r.data;
}

export async function getVirtualStagingStats() {
  const r = await api.get('/virtual-staging/stats');
  return r.data;
}

// ── Kiki Chat ────────────────────────────────────────────
export async function createChatSession(dto: { tenantId?: string; tenancyId?: string; role?: string }) {
  const r = await api.post('/kiki/chat/sessions', dto);
  return r.data;
}

export async function listChatSessions(params?: { page?: number; limit?: number; role?: string; status?: string }) {
  const r = await api.get('/kiki/chat/sessions', { params });
  return r.data;
}

export async function getChatSession(id: string) {
  const r = await api.get(`/kiki/chat/sessions/${id}`);
  return r.data;
}

export async function deleteChatSession(id: string) {
  const r = await api.delete(`/kiki/chat/sessions/${id}`);
  return r.data;
}

export async function closeChatSession(id: string) {
  const r = await api.put(`/kiki/chat/sessions/${id}/close`);
  return r.data;
}

export async function reopenChatSession(id: string) {
  const r = await api.put(`/kiki/chat/sessions/${id}/reopen`);
  return r.data;
}

export async function sendChatMessage(id: string, message: string) {
  const r = await api.post(`/kiki/chat/sessions/${id}/messages`, { message });
  return r.data;
}

export async function getChatHistory(id: string) {
  const r = await api.get(`/kiki/chat/sessions/${id}/history`);
  return r.data;
}

export async function getChatStats() {
  const r = await api.get('/kiki/chat/sessions/stats');
  return r.data;
}

// ── Rent Collection (GoCardless) ─────────────────────────
export async function createRentMandate(dto: { tenancyId: string }) {
  const r = await api.post('/rent-collection/mandates', dto);
  return r.data;
}

export async function listRentMandates(params?: { page?: number; limit?: number; status?: string }) {
  const r = await api.get('/rent-collection/mandates', { params });
  return r.data;
}

export async function getRentMandate(id: string) {
  const r = await api.get(`/rent-collection/mandates/${id}`);
  return r.data;
}

export async function cancelRentMandate(id: string) {
  const r = await api.put(`/rent-collection/mandates/${id}/cancel`);
  return r.data;
}

export async function collectRentPayment(mandateId: string, amount?: number) {
  const r = await api.post(`/rent-collection/mandates/${mandateId}/collect`, { amount });
  return r.data;
}

export async function listRentPayments(params?: { page?: number; limit?: number; mandateId?: string; status?: string }) {
  const r = await api.get('/rent-collection/payments', { params });
  return r.data;
}

export async function syncRentPayment(paymentId: string) {
  const r = await api.post(`/rent-collection/payments/${paymentId}/sync`);
  return r.data;
}

export async function completeRentMandate(billingRequestId: string) {
  const r = await api.post('/rent-collection/mandates/complete', { billingRequestId });
  return r.data;
}

export async function getRentCollectionStats() {
  const r = await api.get('/rent-collection/mandates/stats');
  return r.data;
}

// ── Right to Rent Checks ──────────────────────────────────
export async function createRightToRentCheck(dto: { tenantId: string; documentUrl?: string; documentType?: string; shareCode?: string; selfieUrl?: string }) {
  const r = await api.post('/right-to-rent', dto);
  return r.data;
}

export async function listRightToRentChecks(params?: { page?: number; limit?: number; status?: string }) {
  const r = await api.get('/right-to-rent', { params });
  return r.data;
}

export async function getRightToRentCheck(id: string) {
  const r = await api.get(`/right-to-rent/${id}`);
  return r.data;
}

export async function deleteRightToRentCheck(id: string) {
  const r = await api.delete(`/right-to-rent/${id}`);
  return r.data;
}

export async function getRightToRentCheckStats() {
  const r = await api.get('/right-to-rent/stats');
  return r.data;
}

// ── Building Safety Act ────────────────────────────────────
export async function createBuildingSafetyRegistration(dto: any) {
  const r = await api.post('/building-safety', dto);
  return r.data;
}

export async function listBuildingSafetyRegistrations(params?: { page?: number; limit?: number; status?: string }) {
  const r = await api.get('/building-safety', { params });
  return r.data;
}

export async function getBuildingSafetyRegistration(id: string) {
  const r = await api.get(`/building-safety/${id}`);
  return r.data;
}

export async function updateBuildingSafetyRegistration(id: string, dto: any) {
  const r = await api.put(`/building-safety/${id}`, dto);
  return r.data;
}

export async function deleteBuildingSafetyRegistration(id: string) {
  const r = await api.delete(`/building-safety/${id}`);
  return r.data;
}

export async function getBuildingSafetyStats() {
  const r = await api.get('/building-safety/stats');
  return r.data;
}

export async function getBuildingSafetyDashboard() {
  const r = await api.get('/building-safety/dashboard');
  return r.data;
}

// ── Commercial Property ────────────────────────────────────
export async function createCommercialProperty(dto: any) {
  const r = await api.post('/commercial/properties', dto); return r.data;
}
export async function listCommercialProperties(params?: any) {
  const r = await api.get('/commercial/properties', { params }); return r.data;
}
export async function getCommercialProperty(id: string) {
  const r = await api.get(`/commercial/properties/${id}`); return r.data;
}
export async function updateCommercialProperty(id: string, dto: any) {
  const r = await api.put(`/commercial/properties/${id}`, dto); return r.data;
}
export async function deleteCommercialProperty(id: string) {
  const r = await api.delete(`/commercial/properties/${id}`); return r.data;
}
export async function getCommercialPropertyStats() {
  const r = await api.get('/commercial/properties/stats'); return r.data;
}
export async function createCommercialLease(dto: any) {
  const r = await api.post('/commercial/leases', dto); return r.data;
}
export async function listCommercialLeases(params?: any) {
  const r = await api.get('/commercial/leases', { params }); return r.data;
}
export async function getCommercialLease(id: string) {
  const r = await api.get(`/commercial/leases/${id}`); return r.data;
}

export async function listCommercialPropertiesPublic(params?: any) {
  const r = await api.get('/commercial/public', { params }); return r.data;
}

// ── Short Let / Holiday Rental ─────────────────────────────
export async function createShortLetProperty(dto: any) {
  const r = await api.post('/short-let/properties', dto); return r.data;
}
export async function listShortLetProperties(params?: any) {
  const r = await api.get('/short-let/properties', { params }); return r.data;
}
export async function getShortLetProperty(id: string) {
  const r = await api.get(`/short-let/properties/${id}`); return r.data;
}
export async function updateShortLetProperty(id: string, dto: any) {
  const r = await api.put(`/short-let/properties/${id}`, dto); return r.data;
}
export async function deleteShortLetProperty(id: string) {
  const r = await api.delete(`/short-let/properties/${id}`); return r.data;
}
export async function createShortLetBooking(dto: any) {
  const r = await api.post('/short-let/bookings', dto); return r.data;
}
export async function listShortLetBookings(params?: any) {
  const r = await api.get('/short-let/bookings', { params }); return r.data;
}
export async function getShortLetBooking(id: string) {
  const r = await api.get(`/short-let/bookings/${id}`); return r.data;
}
export async function cancelShortLetBooking(id: string) {
  const r = await api.put(`/short-let/bookings/${id}/cancel`); return r.data;
}
export async function getShortLetStats() {
  const r = await api.get('/short-let/properties/stats'); return r.data;
}

// ════════════════════════════════════════════════════════════════
// INSURANCE MARKETPLACE
// ════════════════════════════════════════════════════════════════
export async function listInsuranceProviders() {
  const r = await api.get('/insurance-marketplace/providers'); return r.data;
}
export async function createInsurancePolicy(dto: any) {
  const r = await api.post('/insurance-marketplace/policies', dto); return r.data;
}
export async function listInsurancePolicies(params?: any) {
  const r = await api.get('/insurance-marketplace/policies', { params }); return r.data;
}
export async function getInsurancePolicy(id: string) {
  const r = await api.get(`/insurance-marketplace/policies/${id}`); return r.data;
}
export async function updateInsurancePolicy(id: string, dto: any) {
  const r = await api.put(`/insurance-marketplace/policies/${id}`, dto); return r.data;
}
export async function deleteInsurancePolicy(id: string) {
  const r = await api.delete(`/insurance-marketplace/policies/${id}`); return r.data;
}
export async function getInsuranceStats() {
  const r = await api.get('/insurance-marketplace/policies/stats'); return r.data;
}
export async function getInsuranceQuotes(propertyId: string) {
  const r = await api.get(`/insurance-marketplace/quotes/${propertyId}`); return r.data;
}

// ════════════════════════════════════════════════════════════════
// REFERRAL PROGRAM
// ════════════════════════════════════════════════════════════════
export async function createReferralCode(dto: any) {
  const r = await api.post('/referral-program/codes', dto); return r.data;
}
export async function listReferralCodes(params?: any) {
  const r = await api.get('/referral-program/codes', { params }); return r.data;
}
export async function getReferralCode(id: string) {
  const r = await api.get(`/referral-program/codes/${id}`); return r.data;
}
export async function deleteReferralCode(id: string) {
  const r = await api.delete(`/referral-program/codes/${id}`); return r.data;
}
export async function recordReferralEarning(code: string, dto: any) {
  const r = await api.post('/referral-program/earnings', { code, ...dto }); return r.data;
}
export async function listReferralEarnings(params?: any) {
  const r = await api.get('/referral-program/earnings', { params }); return r.data;
}
export async function getReferralEarning(id: string) {
  const r = await api.get(`/referral-program/earnings/${id}`); return r.data;
}
export async function getReferralStats() {
  const r = await api.get('/referral-program/codes/stats'); return r.data;
}

// ════════════════════════════════════════════════════════════════
// PUBLIC API (API KEYS)
// ════════════════════════════════════════════════════════════════
export async function generateApiKey(dto: any) {
  const r = await api.post('/public-api/api-keys', dto); return r.data;
}
export async function listApiKeys(params?: any) {
  const r = await api.get('/public-api/api-keys', { params }); return r.data;
}
export async function getApiKey(id: string) {
  const r = await api.get(`/public-api/api-keys/${id}`); return r.data;
}
export async function revokeApiKey(id: string) {
  const r = await api.patch(`/public-api/api-keys/${id}/revoke`); return r.data;
}
export async function deleteApiKey(id: string) {
  const r = await api.delete(`/public-api/api-keys/${id}`); return r.data;
}
export async function getApiKeyStats() {
  const r = await api.get('/public-api/api-keys/stats'); return r.data;
}

// ════════════════════════════════════════════════════════════════
// TENANT EXPERIENCE
// ════════════════════════════════════════════════════════════════
export async function listMaintenanceRequests(params?: any) {
  const r = await api.get('/tenant-experience', { params }); return r.data;
}
export async function createMaintenanceRequest(dto: any) {
  const r = await api.post('/tenant-experience', dto); return r.data;
}
export async function getMaintenanceRequest(id: string) {
  const r = await api.get(`/tenant-experience/${id}`); return r.data;
}
export async function updateMaintenanceRequest(id: string, dto: any) {
  const r = await api.put(`/tenant-experience/${id}`, dto); return r.data;
}
export async function completeMaintenanceRequest(id: string, dto: any) {
  const r = await api.put(`/tenant-experience/${id}/complete`, dto); return r.data;
}
export async function rateMaintenanceRequest(id: string, dto: any) {
  const r = await api.put(`/tenant-experience/${id}/rate`, dto); return r.data;
}
export async function deleteMaintenanceRequest(id: string) {
  const r = await api.delete(`/tenant-experience/${id}`); return r.data;
}
export async function listTenantDocuments(params?: any) {
  const r = await api.get('/tenant-experience/documents', { params }); return r.data;
}
export async function uploadTenantDocument(dto: any) {
  const r = await api.post('/tenant-experience/documents', dto); return r.data;
}
export async function shareDocumentWithTenant(id: string) {
  const r = await api.put(`/tenant-experience/documents/${id}/share`); return r.data;
}
export async function deleteTenantDocument(id: string) {
  const r = await api.delete(`/tenant-experience/documents/${id}`); return r.data;
}
export async function listTenantReviews(params?: any) {
  const r = await api.get('/tenant-experience/reviews', { params }); return r.data;
}
export async function createTenantReview(dto: any) {
  const r = await api.post('/tenant-experience/reviews', dto); return r.data;
}
export async function publishReview(id: string) {
  const r = await api.put(`/tenant-experience/reviews/${id}/publish`); return r.data;
}
export async function deleteReview(id: string) {
  const r = await api.delete(`/tenant-experience/reviews/${id}`); return r.data;
}
export async function getTenantDashboard(tenantId: string) {
  const r = await api.get(`/tenant-experience/dashboard/${tenantId}`); return r.data;
}
export async function getMaintenanceRequestStats() {
  const r = await api.get('/tenant-experience/stats'); return r.data;
}

// ════════════════════════════════════════════════════════════════
// WORKFLOW BUILDER
// ════════════════════════════════════════════════════════════════
export async function createWorkflowTemplate(dto: any) {
  const r = await api.post('/workflow-builder/templates', dto); return r.data;
}
export async function listWorkflowTemplates(params?: any) {
  const r = await api.get('/workflow-builder/templates', { params }); return r.data;
}
export async function getWorkflowTemplate(id: string) {
  const r = await api.get(`/workflow-builder/templates/${id}`); return r.data;
}
export async function updateWorkflowTemplate(id: string, dto: any) {
  const r = await api.put(`/workflow-builder/templates/${id}`, dto); return r.data;
}
export async function duplicateWorkflowTemplate(id: string) {
  const r = await api.post(`/workflow-builder/templates/${id}/duplicate`); return r.data;
}
export async function deleteWorkflowTemplate(id: string) {
  const r = await api.delete(`/workflow-builder/templates/${id}`); return r.data;
}
export async function getWorkflowTemplateStats() {
  const r = await api.get('/workflow-builder/templates/stats'); return r.data;
}
export async function triggerWorkflow(dto: any) {
  const r = await api.post('/workflow-builder/instances/trigger', dto); return r.data;
}
export async function listWorkflowInstances(params?: any) {
  const r = await api.get('/workflow-builder/instances', { params }); return r.data;
}
export async function getWorkflowInstance(id: string) {
  const r = await api.get(`/workflow-builder/instances/${id}`); return r.data;
}
export async function cancelWorkflowInstance(id: string) {
  const r = await api.post(`/workflow-builder/instances/${id}/cancel`); return r.data;
}
export async function retryWorkflowInstance(id: string) {
  const r = await api.post(`/workflow-builder/instances/${id}/retry`); return r.data;
}
export async function getWorkflowInstanceLogs(id: string) {
  const r = await api.get(`/workflow-builder/instances/${id}/logs`); return r.data;
}

// ════════════════════════════════════════════════════════════════
// DEPOSIT PROTECTION
// ════════════════════════════════════════════════════════════════
export async function protectDeposit(dto: { tenancyId: string; scheme?: string }) {
  const r = await api.post('/deposit-protection', dto); return r.data;
}
export async function listDepositProtections(params?: any) {
  const r = await api.get('/deposit-protection', { params }); return r.data;
}
export async function getDepositProtection(id: string) {
  const r = await api.get(`/deposit-protection/${id}`); return r.data;
}
export async function releaseDeposit(id: string, dto?: { amount?: number }) {
  const r = await api.put(`/deposit-protection/${id}/release`, dto); return r.data;
}
export async function getDepositProtectionStats() {
  const r = await api.get('/deposit-protection/stats'); return r.data;
}
export async function markDepositForBankTransfer(id: string, dto?: { allocationReference?: string }) {
  const r = await api.post(`/deposit-protection/${id}/bank-transfer`, dto || {}); return r.data;
}

// ════════════════════════════════════════════════════════════════
// PROFILE AVATAR
// ════════════════════════════════════════════════════════════════
export async function uploadAvatar(file: File): Promise<{ url: string; user: any }> {
  const formData = new FormData();
  formData.append('file', file);
  const r = await api.post('/auth/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  });
  return r.data;
}

// ════════════════════════════════════════════════════════════════
// PROPERTY BROCHURE REQUEST
// ════════════════════════════════════════════════════════════════
export async function requestBrochure(propertyId: string) {
  const r = await api.post(`/properties/${propertyId}/brochure`); return r.data;
}

// ════════════════════════════════════════════════════════════════
// COMMUTE TIME (OSRM — free, no API key)
// ════════════════════════════════════════════════════════════════
export async function getCommuteTime(params: {
  originLat: number; originLng: number;
  destLat: number; destLng: number;
  profile?: 'driving' | 'walking' | 'cycling';
}): Promise<{ durationSec: number; distanceMeters: number; durationText: string } | null> {
  const r = await api.get('/postcode/commute', { params }); return r.data;
}

// ════════════════════════════════════════════════════════════════
// TRUSTED LOCAL TRADES
// ════════════════════════════════════════════════════════════════
export async function getNearbyTrades(params: {
  lat: number; lng: number; trade?: string; radiusKm?: number;
}): Promise<Array<{
  id: string; name: string; trade: string; rating: number;
  reviewCount: number; distanceMiles: number; phone?: string;
  website?: string; verified: boolean;
}>> {
  const r = await api.get('/trades/nearby', { params }); return r.data;
}
