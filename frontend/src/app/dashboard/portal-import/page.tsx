'use client';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Search, Download, ExternalLink, Image as ImageIcon, Home, MapPin, Bed, Bath, Check } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Input, Badge, Spinner, Alert } from '@/components/ui/index';
import { searchPortals, importFromPortal } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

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
  agentName: string;
  url: string;
  dateAdded: string;
  features: string[];
  epc?: string;
}

export default function PortalImportPage() {
  const router = useRouter();
  const [postcode, setPostcode] = useState('');
  const [listings, setListings] = useState<PortalListing[]>([]);
  const [selectedListing, setSelectedListing] = useState<PortalListing | null>(null);
  const [imported, setImported] = useState<string[]>([]);

  const searchMut = useMutation({
    mutationFn: () => searchPortals(postcode),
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
              price: item.price || 0,
              priceFrequency: item.priceFrequency || '',
              bedrooms: item.bedrooms || 0,
              bathrooms: item.bathrooms || 0,
              receptions: item.receptions || 0,
              propertyType: item.propertyType || '',
              description: item.description || '',
              images: item.images || [],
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
      url: listing.url,
      features: listing.features,
      epc: listing.epc,
    }),
    onSuccess: (data) => {
      setImported(prev => [...prev, data.id]);
      toast.success(`Imported with ${data.importedImages} images`);
    },
    onError: (err: any) => toast.error(err?.message || 'Import failed'),
  });

  const portalColors: Record<string, string> = {
    rightmove: 'blue',
    zoopla: 'green',
    onthemarket: 'purple',
  };

  const formatPrice = (p: number, freq: string) => {
    const formatted = p.toLocaleString('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
    if (freq === 'pw') return `${formatted}/wk`;
    if (freq === 'pm') return `${formatted}/mo`;
    return formatted;
  };

  return (
    <DashboardShell title="Import from Portal">
      <div className="max-w-6xl mx-auto space-y-6">
        <Alert variant="info" title="Import from Rightmove, Zoopla or OnTheMarket">
          Search by postcode to find listings, then import property details and images into your portfolio.
        </Alert>

        <div className="card p-6">
          <div className="flex gap-3">
            <Input
              label="Postcode"
              value={postcode}
              onChange={e => setPostcode(e.target.value)}
              placeholder="e.g. SW1A 1AA"
              className="flex-1"
            />
            <div className="flex items-end">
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
        </div>

        {listings.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-700">{listings.length} listings found</h2>
              <Button variant="secondary" size="sm" onClick={() => { setListings([]); setSelectedListing(null); }}>Clear</Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {listings.map((l) => (
                <div
                  key={l.id}
                  className={`card overflow-hidden cursor-pointer transition-all hover:shadow-lg ${
                    selectedListing?.id === l.id ? 'ring-2 ring-teal-500' : ''
                  } ${imported.includes(l.id) ? 'opacity-60' : ''}`}
                  onClick={() => setSelectedListing(l)}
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
                      <Badge color={(portalColors[l.portal] || 'slate') as any}>{l.portal}</Badge>
                      {l.images.length > 0 && (
                        <Badge color="slate">
                          <ImageIcon className="w-3 h-3 mr-1" />{l.images.length}
                        </Badge>
                      )}
                    </div>
                    {imported.includes(l.id) && (
                      <div className="absolute top-2 right-2">
                        <Badge color="green"><Check className="w-3 h-3 mr-1" />Imported</Badge>
                      </div>
                    )}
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
          </div>
        )}

        {selectedListing && (
          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-800">Import {selectedListing.title || selectedListing.address}</h2>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setSelectedListing(null)}>Cancel</Button>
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
              <div><span className="text-slate-500 block text-xs">Bedrooms</span><span className="font-semibold">{selectedListing.bedrooms}</span></div>
              <div><span className="text-slate-500 block text-xs">Bathrooms</span><span className="font-semibold">{selectedListing.bathrooms}</span></div>
              <div><span className="text-slate-500 block text-xs">Type</span><span className="font-semibold">{selectedListing.propertyType || 'N/A'}</span></div>
              <div><span className="text-slate-500 block text-xs">Postcode</span><span className="font-semibold">{selectedListing.postcode}</span></div>
              <div><span className="text-slate-500 block text-xs">Agent</span><span className="font-semibold">{selectedListing.agentName || 'N/A'}</span></div>
              <div><span className="text-slate-500 block text-xs">EPC</span><span className="font-semibold">{selectedListing.epc || 'N/A'}</span></div>
              <div><span className="text-slate-500 block text-xs">Portal</span><Badge color={(portalColors[selectedListing.portal] || 'slate') as any}>{selectedListing.portal}</Badge></div>
            </div>

            {selectedListing.description && (
              <div>
                <span className="text-xs text-slate-500 block mb-1">Description</span>
                <p className="text-sm text-slate-600 max-h-32 overflow-y-auto">{selectedListing.description}</p>
              </div>
            )}

            {selectedListing.images.length > 0 && (
              <div>
                <span className="text-xs text-slate-500 block mb-2">{selectedListing.images.length} images will be imported</span>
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

        {searchMut.isPending && (
          <div className="flex items-center justify-center py-12">
            <Spinner size="lg" />
            <span className="ml-3 text-sm text-slate-500">Scraping Rightmove, Zoopla & OnTheMarket...</span>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
