'use client';
import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Building, Upload, Check, X, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Input, Badge, Spinner, Alert } from '@/components/ui/index';
import { agencyImport, getImportableAgencies, getAdminAgencies } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

const AGENCY_COLORS: Record<string, string> = {
  rightmove: 'blue', zoopla: 'green', onthemarket: 'purple', primelocation: 'indigo',
  openrent: 'teal', reedsrains: 'red', yourmove: 'cyan', savills: 'amber',
  foxtons: 'indigo', winkworth: 'purple', purplebricks: 'violet', knightfrank: 'gray',
  hamptons: 'rose', propertypro: 'emerald', meqasa: 'orange', bayut: 'sky',
  property24: 'slate', buyrentkenya: 'lime',
};

export default function AgencyImportPage() {
  const user = useAuthStore(s => s.user);
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const [postcode, setPostcode] = useState('');
  const [listingType, setListingType] = useState<'rent' | 'sale'>('rent');
  const [limit, setLimit] = useState(40);
  const [portals, setPortals] = useState<string[]>([]);

  const { data: agenciesData } = useQuery({
    queryKey: ['admin-agencies'],
    queryFn: () => getAdminAgencies({ limit: 200 }),
    enabled: isAdmin,
  });
  const agencies: any[] = Array.isArray(agenciesData)
    ? agenciesData
    : (agenciesData?.agencies || agenciesData?.data || []);
  const [targetAgencyId, setTargetAgencyId] = useState<string>('');
  const defaultAgency = agencies[0]?.id || '';

  const { data: importables } = useQuery({
    queryKey: ['importable-agencies'],
    queryFn: () => getImportableAgencies(),
  });
  const agList: Array<{ key: string; label: string }> = Array.isArray(importables)
    ? importables : ((importables as any)?.agencies || []);

  const togglePortal = (k: string) =>
    setPortals(prev => prev.includes(k) ? prev.filter(x => x !== k) : [...prev, k]);

  const impMut = useMutation({
    mutationFn: () => agencyImport({
      portals: portals.length ? portals : undefined,
      postcode,
      listingType,
      limit,
      agencyId: targetAgencyId || defaultAgency || undefined,
    }),
    onSuccess: (data) => {
      const imported = data?.imported ?? 0;
      const total = (data?.results || []).reduce((s: number, r: any) => s + (r.found || 0), 0);
      toast.success(`Agency import complete: ${imported} imported from ${total} found`);
    },
    onError: (err: any) => toast.error(err?.message || 'Agency import failed'),
  });

  if (!isAdmin) {
    return (
      <DashboardShell title="Agency Import">
        <Alert variant="error" title="Admins only">You need an admin role to import agencies.</Alert>
      </DashboardShell>
    );
  }

  const runResults = impMut.data?.results || [];

  return (
    <DashboardShell title="Agency Import">
      <div className="max-w-6xl mx-auto space-y-6">
        <Alert variant="info" title="Import an Agency's Listings">
          Choose a postcode area and which agency portals to scrape. Every matching listing is imported
          through the full pipeline: geocoding, de-duplication, agent provisioning, image re-hosting and
          auto-publish — so properties appear on the public map and search immediately.
        </Alert>

        {/* Import form */}
        <div className="card p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <Input
              label="Postcode / area"
              value={postcode}
              onChange={e => setPostcode(e.target.value)}
              placeholder="e.g. CV1"
              className="flex-1"
            />
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-500">Listing type</label>
              <div className="flex rounded-lg border border-slate-200 overflow-hidden">
                <button
                  className={`px-3 py-2 text-xs font-medium transition-colors ${listingType === 'rent' ? 'bg-teal-500 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                  onClick={() => setListingType('rent')}
                >Rent</button>
                <button
                  className={`px-3 py-2 text-xs font-medium transition-colors ${listingType === 'sale' ? 'bg-teal-500 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                  onClick={() => setListingType('sale')}
                >Sale</button>
              </div>
            </div>
            <label className="text-xs font-medium text-slate-600">
              Max per portal
              <input
                type="number" min={1} max={100}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                value={limit}
                onChange={e => setLimit(Number(e.target.value) || 40)}
              />
            </label>
            <div className="md:pb-1">
              <Button
                variant="primary"
                onClick={() => impMut.mutate()}
                loading={impMut.isPending}
                disabled={!postcode.trim() || impMut.isPending}
                className="w-full md:w-auto"
              >
                <Upload className="w-4 h-4 mr-1" /> Run Agency Import
              </Button>
            </div>
          </div>

          {/* Agency / portal selection */}
          <div>
            <label className="text-xs font-medium text-slate-500 block mb-2">Import from these agencies / portals</label>
            <div className="flex flex-wrap gap-2">
              {agList.map(a => {
                const active = portals.length === 0 || portals.includes(a.key);
                return (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => togglePortal(a.key)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                      active ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Badge color={(AGENCY_COLORS[a.key] || 'slate') as any}>{a.key}</Badge>
                    {a.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              No selection = import from all supported portals. Click a portal to include only it.
            </p>
          </div>

          {/* Target agency */}
          <div className="flex flex-col gap-1 w-full md:max-w-md min-h-[300px]">
            <label className="text-xs font-medium text-slate-500">Import into</label>
            <select
              className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
              value={targetAgencyId || defaultAgency}
              onChange={e => setTargetAgencyId(e.target.value)}
            >
              {agencies.map((a: any) => (
                <option key={a.id} value={a.id}>{a.name || a.tradingName || a.id}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Loading */}
        {impMut.isPending && (
          <div className="flex items-center justify-center py-12">
            <Spinner size="lg" />
            <span className="ml-3 text-sm text-slate-500">Scraping & importing listings…</span>
          </div>
        )}

        {/* Results */}
        {runResults.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Import results</h2>
            {runResults.map((r: any) => (
              <div key={r.portal} className="card p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge color={(AGENCY_COLORS[r.portal] || 'slate') as any}>{r.portal}</Badge>
                    <span className="text-sm text-slate-600">
                      {r.found} found · {r.imported} imported{r.skipped ? ` · ${r.skipped} skipped (already imported)` : ''}
                    </span>
                  </div>
                  {r.success ? <Check className="w-4 h-4 text-emerald-500" /> : <X className="w-4 h-4 text-red-400" />}
                </div>
                {r.reason && <p className="text-xs text-slate-400 mt-1">{r.reason}</p>}
                {!r.success && !r.reason && r.listings?.some((l: any) => !l.success && l.error) && (
                  <p className="text-xs text-red-500 mt-1">
                    {(r.listings || []).filter((l: any) => !l.success && l.error).slice(0, 3).map((l: any) => l.error).join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
