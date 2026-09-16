'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Building2, Users, MapPin, FileText, BarChart3 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Input, Badge, Spinner, Pagination, StatCard, EmptyState, Modal } from '@/components/ui/index';
import { searchCcod, getCcodStats } from '@/lib/api/index';

export default function CorporateOwnershipPage() {
  const [searchMode, setSearchMode] = useState<'postcode' | 'company' | 'title'>('postcode');
  const [searchVal, setSearchVal] = useState('');
  const [submitted, setSubmitted] = useState<{ postcode?: string; company?: string; titleNumber?: string } | null>(null);
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['ccod-search', submitted, page],
    queryFn: () => searchCcod({ ...submitted, page, limit: 20 }),
    enabled: !!submitted,
    staleTime: 30_000,
  });

  const { data: stats } = useQuery({ queryKey: ['ccod-stats'], queryFn: getCcodStats, staleTime: 60_000 });

  const results: any[] = data?.results ?? [];

  const formatPrice = (v: number | string | null) => {
    if (!v) return 'N/A';
    return Number(v).toLocaleString('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
  };

  const doSearch = () => {
    if (!searchVal.trim()) return;
    setPage(1);
    if (searchMode === 'postcode') setSubmitted({ postcode: searchVal.trim() });
    else if (searchMode === 'company') setSubmitted({ company: searchVal.trim() });
    else setSubmitted({ titleNumber: searchVal.trim() });
  };

  const getProprietors = (r: any) => {
    const owners: { name: string; regNo: string; category: string; date: string }[] = [];
    if (r.proprietor_name_1) owners.push({ name: r.proprietor_name_1, regNo: r.company_registration_no_1 || '', category: r.proprietorship_category_1 || '', date: r.date_proprietor_added_1 || '' });
    if (r.proprietor_name_2) owners.push({ name: r.proprietor_name_2, regNo: r.company_registration_no_2 || '', category: r.proprietorship_category_2 || '', date: r.date_proprietor_added_2 || '' });
    if (r.proprietor_name_3) owners.push({ name: r.proprietor_name_3, regNo: r.company_registration_no_3 || '', category: r.proprietorship_category_3 || '', date: r.date_proprietor_added_3 || '' });
    if (r.proprietor_name_4) owners.push({ name: r.proprietor_name_4, regNo: r.company_registration_no_4 || '', category: r.proprietorship_category_4 || '', date: r.date_proprietor_added_4 || '' });
    return owners;
  };

  return (
    <DashboardShell title="Corporate Ownership">
      <div className="max-w-6xl mx-auto space-y-6">
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Total Records" value={stats.total_records?.toLocaleString() || '0'} icon={<FileText className="w-5 h-5" />} />
            <StatCard label="Unique Titles" value={stats.unique_titles?.toLocaleString() || '0'} icon={<Building2 className="w-5 h-5" />} />
            <StatCard label="Unique Owners" value={stats.unique_owners?.toLocaleString() || '0'} icon={<Users className="w-5 h-5" />} />
            <StatCard label="Postcodes" value={stats.unique_postcodes?.toLocaleString() || '0'} icon={<MapPin className="w-5 h-5" />} />
          </div>
        )}

        <div className="card p-6 space-y-4">
          <div className="flex gap-2 text-xs">
            {(['postcode', 'company', 'title'] as const).map(m => (
              <button
                key={m}
                onClick={() => { setSearchMode(m); setSearchVal(''); setSubmitted(null); }}
                className={`px-3 py-1.5 rounded-full transition-colors ${
                  searchMode === m ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {m === 'postcode' ? 'By Postcode' : m === 'company' ? 'By Company Name' : 'By Title Number'}
              </button>
            ))}
          </div>
          <div className="flex gap-3">
            <Input
              value={searchVal}
              onChange={e => setSearchVal(e.target.value)}
              placeholder={
                searchMode === 'postcode' ? 'e.g. SW1A 1AA'
                  : searchMode === 'company' ? 'e.g. HARBOUR PLACE LIMITED'
                  : 'e.g. BGL81638'
              }
              className="flex-1"
              onKeyDown={e => e.key === 'Enter' && doSearch()}
            />
            <Button variant="primary" onClick={doSearch} disabled={!searchVal.trim()}>
              <Search className="w-4 h-4 mr-1" /> Search
            </Button>
          </div>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <Spinner size="lg" />
          </div>
        )}

        {data && results.length === 0 && (
          <EmptyState title="No records found" description="Try a different search term" />
        )}

        {results.length > 0 && (
          <div className="space-y-3">
            <div className="text-xs text-slate-500">{data.total.toLocaleString()} records found</div>
            {results.map((r: any) => {
              const owners = getProprietors(r);
              return (
                <div key={r.id} className="card p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={() => setDetail(r)}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge color="blue">{r.title_number}</Badge>
                        <Badge color="slate">{r.tenure}</Badge>
                        {r.additional_proprietor_indicator === 'Y' && <Badge color="amber">Additional Owners</Badge>}
                      </div>
                      <div className="text-sm font-medium text-slate-800 truncate">{r.property_address}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-2 mt-1">
                        <MapPin className="w-3 h-3" />{r.district}, {r.region} {r.postcode}
                      </div>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="text-sm font-semibold text-teal-600">{formatPrice(r.price_paid)}</span>
                        {owners.length > 0 && (
                          <span className="text-xs text-slate-500 flex items-center gap-1">
                            <Users className="w-3 h-3" />{owners[0].name}
                            {owners.length > 1 && ` +${owners.length - 1}`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            {data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}
          </div>
        )}

        <Modal open={!!detail} onClose={() => setDetail(null)} title={`Title: ${detail?.title_number || ''}`} size="lg">
          {detail && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-xs text-slate-500 block">Address</span>{detail.property_address}</div>
                <div><span className="text-xs text-slate-500 block">Postcode</span>{detail.postcode}</div>
                <div><span className="text-xs text-slate-500 block">Tenure</span>{detail.tenure}</div>
                <div><span className="text-xs text-slate-500 block">Price Paid</span><span className="font-semibold text-teal-600">{formatPrice(detail.price_paid)}</span></div>
                <div><span className="text-xs text-slate-500 block">District</span>{detail.district}</div>
                <div><span className="text-xs text-slate-500 block">County</span>{detail.county}</div>
                <div><span className="text-xs text-slate-500 block">Region</span>{detail.region}</div>
                <div><span className="text-xs text-slate-500 block">Multiple Addresses</span>{detail.multiple_address_indicator || 'No'}</div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">Registered Owners</h3>
                <div className="space-y-3">
                  {getProprietors(detail).map((o, i) => (
                    <div key={i} className="card p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge color={i === 0 ? 'green' : 'slate'}>Owner {i + 1}</Badge>
                        {o.category && <Badge color="slate">{o.category}</Badge>}
                      </div>
                      <div className="text-sm font-medium">{o.name}</div>
                      {o.regNo && <div className="text-xs text-slate-500">Company No: {o.regNo}</div>}
                      {o.date && <div className="text-xs text-slate-500">Date Added: {o.date}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </DashboardShell>
  );
}
