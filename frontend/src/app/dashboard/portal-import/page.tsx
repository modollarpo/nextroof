'use client';
import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Search, Download, ExternalLink, Image as ImageIcon, Home, MapPin, Bed, Bath, Check, Link as LinkIcon, Filter, Loader2, AlertCircle, X, ChevronLeft, ChevronRight, Upload } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Input, Badge, Spinner, Alert } from '@/components/ui/index';
import { searchPortals, importFromPortal, importFromPortalUrl, bulkImportFromPortals, getAdminAgencies } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

interface PortalListing {
  id: string;
  portal: string;
  title: string;
  address: string;
  postcode: string;
  price: number;
  priceFrequency: string;
  bedrooms: number;
  bathrooms: number;
  receptions: number;
  propertyType: string;
  description: string;
  images: string[];
  floorPlans?: string[];
  agentName: string;
  url: string;
  dateAdded: string;
  features: string[];
  epc?: string;
  councilTaxBand?: string;
  listingType?: string;
  imported?: boolean;
}

const PORTAL_COLORS: Record<string, string> = {
  rightmove: 'blue',
  zoopla: 'green',
  onthemarket: 'purple',
  primelocation: 'indigo',
  openrent: 'teal',
  reedsrains: 'red',
  yourmove: 'cyan',
};

const formatPrice = (p: number, freq: string) => {
  const formatted = p.toLocaleString('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
  if (freq === 'pw') return `${formatted}/wk`;
  if (freq === 'pm') return `${formatted}/mo`;
  return formatted;
};

export default function PortalImportPage() {
  const [postcode, setPostcode] = useState('');
  const [listings, setListings] = useState<PortalListing[]>([]);
  const [selectedListing, setSelectedListing] = useState<PortalListing | null>(null);
  const [imported, setImported] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [listingTypeFilter, setListingTypeFilter] = useState<'rent' | 'sale'>('rent');
  const [page, setPage] = useState(0);
  const [importUrl, setImportUrl] = useState('');
  const [enriching, setEnriching] = useState<string[]>([]);
  const PER_PAGE = 12;

  const user = useAuthStore(s => s.user);
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const { data: agenciesData } = useQuery({
    queryKey: ['admin-agencies-import'],
    queryFn: () => getAdminAgencies({ limit: 200 }),
    enabled: isAdmin,
  });
  const agencies: any[] = Array.isArray(agenciesData)
    ? agenciesData
    : (agenciesData?.agencies || agenciesData?.data || []);
  const [selectedAgencyId, setSelectedAgencyId] = useState<string>('');
  useEffect(() => {
    if (!selectedAgencyId && agencies.length) setSelectedAgencyId(agencies[0].id);
  }, [agencies, selectedAgencyId]);

  const searchMut = useMutation({
    mutationFn: () => searchPortals(postcode, { listingType: listingTypeFilter }),
    onSuccess: (data) => {
      const all: PortalListing[] = [];
      for (const [portal, result] of Object.entries(data as Record<string, any>)) {
        if (result.success && result.data) {
          const items = Array.isArray(result.data) ? result.data : [result.data];
          for (const item of items) {
            all.push({
              id: `${portal}-${item.id || Math.random().toString(36).slice(2)}`,
              portal,
              title: item.title || '',
              address: item.address || '',
              postcode: item.postcode || postcode,
              price: Number(item.price) || 0,
              priceFrequency: item.priceFrequency || '',
              bedrooms: Number(item.bedrooms) || 0,
              bathrooms: Number(item.bathrooms) || 0,
              receptions: Number(item.receptions) || 0,
              propertyType: item.propertyType || '',
              description: item.description || '',
              images: item.images || [],
              floorPlans: item.floorPlans || [],
              imported: Boolean(item.imported),
              councilTaxBand: item.councilTaxBand || '',
              agentName: item.agentName || '',
              url: item.url || '',
              dateAdded: item.dateAdded || '',
              features: item.features || [],
              epc: item.epc,
            });
          }
        }
      }
      setListings(all);
      setPage(0);
      if (all.length === 0) toast('No listings found for this postcode');
    },
    onError: (err: any) => toast.error(err?.message || 'Search failed'),
  });

  const importMut = useMutation({
    mutationFn: (listing: PortalListing) => importFromPortal({
      portal: listing.portal,
      title: listing.title,
      address: listing.address,
      postcode: listing.postcode,
      price: listing.price,
      priceFrequency: listing.priceFrequency,
      bedrooms: listing.bedrooms,
      bathrooms: listing.bathrooms,
      propertyType: listing.propertyType,
      description: listing.description,
        images: listing.images,
        floorPlans: listing.floorPlans,
        councilTaxBand: listing.councilTaxBand,
        url: listing.url,
        features: listing.features,
        epc: listing.epc,
        agencyId: selectedAgencyId || undefined,
      }),
    onSuccess: (data) => {
      setImported(prev => [...prev, data.id]);
      toast.success(`Imported with ${data.importedImages} images${data.importedFloorPlans ? ` and ${data.importedFloorPlans} floor plan${data.importedFloorPlans > 1 ? 's' : ''}` : ''}`);
    },
    onError: (err: any) => toast.error(err?.message || 'Import failed'),
  });

  const urlImportMut = useMutation({
    mutationFn: (url: string) => importFromPortalUrl(url),
    onSuccess: (data) => {
      if (data.success && data.data) {
        setListings(prev => [data.data, ...prev]);
        toast.success('Listing fetched — click Import to add to portfolio');
        setSelectedListing(data.data);
        setImportUrl('');
      } else {
        toast.error(data.error || 'Could not fetch listing');
      }
    },
    onError: (err: any) => toast.error(err?.message || 'URL import failed'),
  });

  const bulkImportMut = useMutation({
    mutationFn: (listings: PortalListing[]) => bulkImportFromPortals(
      listings.map(l => ({
        portal: l.portal, title: l.title, address: l.address, postcode: l.postcode,
        price: l.price, priceFrequency: l.priceFrequency, bedrooms: l.bedrooms,
        bathrooms: l.bathrooms, propertyType: l.propertyType, description: l.description,
        images: l.images, floorPlans: l.floorPlans, councilTaxBand: l.councilTaxBand, url: l.url, features: l.features, epc: l.epc,
      })),
      selectedAgencyId || undefined,
    ),
    onSuccess: (data) => {
      setImported(prev => [...prev, ...data.results.filter((r: any) => r.success).map((r: any) => r.id)]);
      if (data.failed > 0) {
        const reason = data.results?.find((r: any) => !r.success)?.error;
        toast.error(`Bulk import: ${data.imported} imported, ${data.failed} failed${reason ? ` — ${reason}` : ''}`);
      } else {
        toast.success(`Bulk import: ${data.imported} imported, ${data.failed} failed`);
      }
      setSelectedIds([]);
    },
    onError: (err: any) => toast.error(err?.message || 'Bulk import failed'),
  });

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  // Agency search cards only carry a thumbnail — pull the detail page for the
  // full gallery, floor plans, baths, council tax and EPC when one is selected.
  const selectListing = (l: PortalListing) => {
    setSelectedListing(l);
    const isAgency = /reedsrains\.co\.uk|your-move\.co\.uk/i.test(l.url || '');
    if (!isAgency || enriching.includes(l.id) || l.images.length > 1) return;
    setEnriching(prev => [...prev, l.id]);
    importFromPortalUrl(l.url)
      .then((data: any) => {
        if (data?.success && data.data) {
          const rich = data.data;
          setListings(prev => prev.map(x => (x.id === l.id ? { ...x, ...rich } : x)));
          setSelectedListing(cur => (cur?.id === l.id ? { ...cur, ...rich } : cur));
        }
      })
      .catch(() => {})
      .finally(() => setEnriching(prev => prev.filter(x => x !== l.id)));
  };

  const pagedListings = listings.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
  const totalPages = Math.ceil(listings.length / PER_PAGE);

  return (
    <DashboardShell title="Import from Portal">
      <div className="max-w-6xl mx-auto space-y-6">
        <Alert variant="info" title="Import from Property Portals">
          Search by postcode, paste a listing URL, or bulk-import multiple properties. Supported: Rightmove, Zoopla, OnTheMarket, PrimeLocation, OpenRent, Reeds Rains, Your Move.
        </Alert>

        {/* === URL IMPORT BAR === */}
        <div className="card p-4">
          <label className="text-xs font-medium text-slate-500 mb-1 block">Import by URL</label>
          <div className="flex gap-2">
            <Input
              value={importUrl}
              onChange={e => setImportUrl(e.target.value)}
              placeholder="Paste a Rightmove, Zoopla, OnTheMarket, PrimeLocation or OpenRent listing URL..."
              className="flex-1"
            />
            <Button
              variant="primary"
              onClick={() => importUrl.trim() && urlImportMut.mutate(importUrl.trim())}
              loading={urlImportMut.isPending}
              disabled={!importUrl.trim()}
            >
              <LinkIcon className="w-4 h-4 mr-1" /> Fetch
            </Button>
          </div>
        </div>

        {/* === SEARCH BAR === */}
        <div className="card p-6">
          <div className="flex gap-3 items-end">
            <Input
              label="Postcode"
              value={postcode}
              onChange={e => setPostcode(e.target.value)}
              placeholder="e.g. SW1A 1AA"
              className="flex-1"
            />
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-500">Type</label>
              <div className="flex rounded-lg border border-slate-200 overflow-hidden">
                <button
                  className={`px-3 py-2 text-xs font-medium transition-colors ${listingTypeFilter === 'rent' ? 'bg-teal-500 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                  onClick={() => setListingTypeFilter('rent')}
                >Rent</button>
                <button
                  className={`px-3 py-2 text-xs font-medium transition-colors ${listingTypeFilter === 'sale' ? 'bg-teal-500 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                  onClick={() => setListingTypeFilter('sale')}
                >Sale</button>
              </div>
            </div>
            {isAdmin && agencies.length > 0 && (
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-500">Import into agency</label>
                <select
                  className="rounded-lg border border-slate-200 px-2 py-2 text-sm"
                  value={selectedAgencyId}
                  onChange={(e) => setSelectedAgencyId(e.target.value)}
                >
                  {agencies.map((a: any) => (
                    <option key={a.id} value={a.id}>{a.name || a.tradingName || a.id}</option>
                  ))}
                </select>
              </div>
            )}
            <Button
              variant="primary"
              onClick={() => searchMut.mutate()}
              loading={searchMut.isPending}
              disabled={!postcode.trim()}
            >
              <Search className="w-4 h-4 mr-1" /> Search Portals
            </Button>
          </div>
        </div>

        {/* === RESULTS HEADER === */}
        {listings.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-semibold text-slate-700">{listings.length} listings found</h2>
                {selectedIds.length > 0 && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => bulkImportMut.mutate(listings.filter(l => selectedIds.includes(l.id)))}
                    loading={bulkImportMut.isPending}
                  >
                    <Upload className="w-3 h-3 mr-1" /> Import {selectedIds.length} Selected
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => {
                  if (selectedIds.length === listings.length) setSelectedIds([]);
                  else setSelectedIds(listings.map(l => l.id));
                }}>
                  {selectedIds.length === listings.length ? 'Deselect All' : 'Select All'}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => { setListings([]); setSelectedListing(null); setSelectedIds([]); }}>Clear</Button>
              </div>
            </div>

            {/* === LISTING GRID === */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {pagedListings.map((l) => (
                <div
                  key={l.id}
                  className={`card overflow-hidden cursor-pointer transition-all hover:shadow-lg ${
                    selectedListing?.id === l.id ? 'ring-2 ring-teal-500' : ''
                  } ${imported.includes(l.id) ? 'opacity-60' : ''}`}
                  onClick={() => selectListing(l)}
                >
                  <div className="relative h-40 bg-slate-100">
                    {l.images[0] ? (
                      <img
                        src={l.images[0]}
                        alt={l.title}
                        className="w-full h-full object-cover"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <Home className="w-12 h-12 text-slate-300" />
                      </div>
                    )}
                    <div className="absolute top-2 left-2 flex gap-1">
                      <Badge color={(PORTAL_COLORS[l.portal] || 'slate') as any}>{l.portal}</Badge>
                      {l.images.length > 0 && (
                        <Badge color="slate"><ImageIcon className="w-3 h-3 mr-1" />{l.images.length}</Badge>
                      )}
                      {l.priceFrequency && (
                        <Badge color={l.priceFrequency === 'pw' ? 'orange' : 'blue'}>
                          {l.priceFrequency === 'pw' ? 'Weekly' : 'Monthly'}
                        </Badge>
                      )}
                    </div>
                    {imported.includes(l.id) && (
                      <div className="absolute top-2 right-2">
                        <Badge color="green"><Check className="w-3 h-3 mr-1" />Imported</Badge>
                      </div>
                    )}
                    <button
                      className={`absolute bottom-2 right-2 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                        selectedIds.includes(l.id) ? 'bg-teal-500 border-teal-500 text-white' : 'bg-white border-slate-300 text-slate-400 hover:border-teal-400'
                      }`}
                      onClick={(e) => { e.stopPropagation(); toggleSelect(l.id); }}
                    >
                      {selectedIds.includes(l.id) && <Check className="w-3 h-3" />}
                    </button>
                  </div>
                  <div className="p-3 space-y-2">
                    <div className="font-semibold text-sm text-slate-800 truncate">{l.title || l.address}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3" />{l.address}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-teal-600">{formatPrice(l.price, l.priceFrequency)}</span>
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="flex items-center gap-0.5"><Bed className="w-3 h-3" />{l.bedrooms}</span>
                        <span className="flex items-center gap-0.5"><Bath className="w-3 h-3" />{l.bathrooms}</span>
                      </div>
                    </div>
                    {l.url && (
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline flex items-center gap-1" onClick={e => e.stopPropagation()}>
                        View on {l.portal}<ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* === PAGINATION === */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                  <ChevronLeft className="w-4 h-4" /> Prev
                </Button>
                <span className="text-xs text-slate-500">Page {page + 1} of {totalPages}</span>
                <Button variant="secondary" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
                  Next <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        )}

        {/* === DETAIL PANEL === */}
        {selectedListing && (
          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-800">Import {selectedListing.title || selectedListing.address}</h2>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setSelectedListing(null)}>
                  <X className="w-4 h-4 mr-1" /> Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={() => importMut.mutate(selectedListing)}
                  loading={importMut.isPending}
                  disabled={imported.includes(selectedListing.id)}
                >
                  <Download className="w-4 h-4 mr-1" />
                  {imported.includes(selectedListing.id) ? 'Already Imported' : 'Import to Portfolio'}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div><span className="text-slate-500 block text-xs">Price</span><span className="font-semibold">{formatPrice(selectedListing.price, selectedListing.priceFrequency)}</span></div>
              <div><span className="text-slate-500 block text-xs">Type</span><span className="font-semibold">{selectedListing.priceFrequency === 'pw' || selectedListing.priceFrequency === 'pm' ? 'Rental' : 'Sale'}</span></div>
              <div><span className="text-slate-500 block text-xs">Bedrooms</span><span className="font-semibold">{selectedListing.bedrooms}</span></div>
              <div><span className="text-slate-500 block text-xs">Bathrooms</span><span className="font-semibold">{selectedListing.bathrooms}</span></div>
              <div><span className="text-slate-500 block text-xs">Property Type</span><span className="font-semibold">{selectedListing.propertyType || 'N/A'}</span></div>
              <div><span className="text-slate-500 block text-xs">Postcode</span><span className="font-semibold">{selectedListing.postcode}</span></div>
              <div><span className="text-slate-500 block text-xs">Agent</span><span className="font-semibold">{selectedListing.agentName || 'N/A'}</span></div>
              <div><span className="text-slate-500 block text-xs">Portal</span><Badge color={(PORTAL_COLORS[selectedListing.portal] || 'slate') as any}>{selectedListing.portal}</Badge></div>
            </div>

            {selectedListing.description && (
              <div>
                <span className="text-xs text-slate-500 block mb-1">Description</span>
                <p className="text-sm text-slate-600 max-h-32 overflow-y-auto">{selectedListing.description}</p>
              </div>
            )}

            {selectedListing.images.length > 0 && (
              <div>
                <span className="text-xs text-slate-500 block mb-2">{selectedListing.images.length} images will be imported and saved to your storage</span>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {selectedListing.images.map((img, i) => (
                    <img key={i} src={img} alt={`Image ${i + 1}`} className="h-24 w-32 object-cover rounded flex-shrink-0" />
                  ))}
                </div>
              </div>
            )}

            {selectedListing.features?.length > 0 && (
              <div>
                <span className="text-xs text-slate-500 block mb-1">Features</span>
                <div className="flex flex-wrap gap-1">
                  {selectedListing.features.map((f, i) => (
                    <Badge key={i} color="slate">{f}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* === LOADING === */}
        {searchMut.isPending && (
          <div className="flex items-center justify-center py-12">
            <Spinner size="lg" />
            <span className="ml-3 text-sm text-slate-500">Scraping Rightmove, Zoopla, OnTheMarket, PrimeLocation & OpenRent...</span>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
