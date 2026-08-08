'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Home, Plus, Trash2, Calendar, DollarSign, CheckCircle, Clock } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { listShortLetProperties, getShortLetProperty, updateShortLetProperty, deleteShortLetProperty, getShortLetStats, createShortLetProperty, listShortLetBookings, createShortLetBooking, getShortLetBooking, cancelShortLetBooking } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function ShortLetsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'properties' | 'bookings'>('properties');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingForm, setBookingForm] = useState<any>({});
  const [form, setForm] = useState<any>({});

  const { data, isLoading } = useQuery({
    queryKey: [tab === 'properties' ? 'shortlet-props' : 'shortlet-bookings', page],
    queryFn: () => tab === 'properties' ? listShortLetProperties({ page, limit: 20 }) : listShortLetBookings({ page, limit: 20 }),
    staleTime: 15_000,
  });
  const { data: stats } = useQuery({ queryKey: ['shortlet-stats'], queryFn: getShortLetStats, staleTime: 60_000 });
  const { data: detail } = useQuery({ queryKey: ['shortlet-detail', detailId], queryFn: () => getShortLetProperty(detailId!), enabled: !!detailId });
  const items: any[] = data?.results ?? [];

  const createMut = useMutation({
    mutationFn: () => createShortLetProperty(form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['shortlet-props'] }); qc.invalidateQueries({ queryKey: ['shortlet-stats'] }); setCreateOpen(false); toast.success('Listing created'); },
    onError: () => toast.error('Failed to create listing'),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteShortLetProperty(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['shortlet-props'] }); qc.invalidateQueries({ queryKey: ['shortlet-stats'] }); toast.success('Deleted'); },
  });
  const bookMut = useMutation({
    mutationFn: () => createShortLetBooking(bookingForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['shortlet-bookings'] }); qc.invalidateQueries({ queryKey: ['shortlet-stats'] }); setBookingOpen(false); toast.success('Booking created'); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create booking'),
  });
  const cancelMut = useMutation({
    mutationFn: (id: string) => cancelShortLetBooking(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['shortlet-bookings'] }); qc.invalidateQueries({ queryKey: ['shortlet-stats'] }); toast.success('Booking cancelled'); },
  });

  return (
    <DashboardShell title="Short-Let / Holiday Rentals" subtitle="Manage short-let properties, bookings, and availability">
      <div className="page-container section-gap">
        {stats && <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <StatCard label="Properties" value={stats.total_properties} icon={<Home className="w-4 h-4" />} />
          <StatCard label="Active" value={stats.active} icon={<CheckCircle className="w-4 h-4" />} />
          <StatCard label="Bookings" value={stats.total_bookings} icon={<Calendar className="w-4 h-4" />} />
          <StatCard label="Upcoming" value={stats.upcoming} icon={<Clock className="w-4 h-4" />} />
          <StatCard label="Revenue" value={`\u00a3${Number(stats.revenue || 0).toLocaleString()}`} icon={<DollarSign className="w-4 h-4" />} />
        </div>}

        <div className="flex items-center justify-between mb-6">
          <div className="flex bg-slate-100 rounded-lg p-0.5">
            <button onClick={() => { setTab('properties'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'properties' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>Properties</button>
            <button onClick={() => { setTab('bookings'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'bookings' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>Bookings</button>
          </div>
          <div className="flex gap-2">
            {tab === 'bookings' && <Button variant="secondary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setBookingForm({}); setBookingOpen(true); }}>New Booking</Button>}
            <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setForm({}); setCreateOpen(true); }}>New Listing</Button>
          </div>
        </div>

        {isLoading ? <Spinner /> : items.length === 0 ? (
          <EmptyState icon={<Home className="w-6 h-6" />} title={tab === 'properties' ? 'No short-let listings' : 'No bookings'} description={tab === 'properties' ? 'Create listings for holiday rental / short-let properties.' : 'Bookings appear once created for active listings.'} />
        ) : tab === 'properties' ? (
          <div className="space-y-3">{(items as any[]).map((s: any) => (
            <div key={s.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center flex-shrink-0"><Home className="w-5 h-5 text-teal-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{s.listing_name || s.address_line1}</span><Badge color={s.status === 'active' ? 'green' : 'slate'}>{s.status}</Badge></div>
                  <div className="text-xs text-slate-400">{s.address_line1 && `${s.address_line1}, ${s.city || ''}`}</div>
                  <div className="text-xs text-slate-400">\u00a3{Number(s.night_rate).toLocaleString()}/night · {s.bedrooms || s.prop_bed} bed · max {s.max_guests} guests · min {s.min_nights || 1}nt</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setDetailId(s.id)}>View</Button>
                <button onClick={() => { if (confirm('Delete?')) deleteMut.mutate(s.id); }} className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}</div>
        ) : (
          <div className="space-y-3">{(items as any[]).map((b: any) => (
            <div key={b.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center flex-shrink-0"><Calendar className="w-5 h-5 text-orange-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{b.guest_name}</span><Badge color={b.status === 'confirmed' ? 'green' : b.status === 'cancelled' ? 'red' : 'slate'}>{b.status}</Badge></div>
                  <div className="text-xs text-slate-400">{b.listing_name || b.address_line1} · {b.guests} guests</div>
                  <div className="text-xs text-slate-400">{new Date(b.check_in).toLocaleDateString()} - {new Date(b.check_out).toLocaleDateString()} · \u00a3{Number(b.total_amount).toLocaleString()}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {b.status === 'confirmed' && <Button variant="secondary" size="sm" onClick={() => { if (confirm('Cancel booking?')) cancelMut.mutate(b.id); }}>Cancel</Button>}
              </div>
            </div>
          ))}</div>
        )}
        {data && data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Short-Let Listing" size="lg">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Property ID" value={form.propertyId || ''} onChange={e => setForm({...form, propertyId: e.target.value})} required />
          <Input label="Listing Name" value={form.listingName || ''} onChange={e => setForm({...form, listingName: e.target.value})} placeholder="e.g. Cosy City Flat" />
          <div className="col-span-2"><Input label="Description" value={form.description || ''} onChange={e => setForm({...form, description: e.target.value})} placeholder="Describe the property..." /></div>
          <Input label="Night Rate" type="number" value={form.nightRate || ''} onChange={e => setForm({...form, nightRate: e.target.value ? Number(e.target.value) : undefined})} required />
          <Input label="Week Rate" type="number" value={form.weekRate || ''} onChange={e => setForm({...form, weekRate: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Cleaning Fee" type="number" value={form.cleaningFee || ''} onChange={e => setForm({...form, cleaningFee: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Max Guests" type="number" value={form.maxGuests || ''} onChange={e => setForm({...form, maxGuests: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Bedrooms" type="number" value={form.bedrooms || ''} onChange={e => setForm({...form, bedrooms: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Min Nights" type="number" value={form.minNights || '1'} onChange={e => setForm({...form, minNights: e.target.value ? Number(e.target.value) : 1})} />
          <Input label="Max Nights" type="number" value={form.maxNights || '365'} onChange={e => setForm({...form, maxNights: e.target.value ? Number(e.target.value) : 365})} />
          <Input label="Check-in Time" value={form.checkInTime || '15:00'} onChange={e => setForm({...form, checkInTime: e.target.value})} />
          <Input label="Check-out Time" value={form.checkOutTime || '10:00'} onChange={e => setForm({...form, checkOutTime: e.target.value})} />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} disabled={!form.propertyId || !form.nightRate}>Create</Button>
        </div>
      </Modal>

      <Modal open={bookingOpen} onClose={() => setBookingOpen(false)} title="New Booking" size="md">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Property ID" value={bookingForm.propertyId || ''} onChange={e => setBookingForm({...bookingForm, propertyId: e.target.value})} required />
          <Input label="Guest Name" value={bookingForm.guestName || ''} onChange={e => setBookingForm({...bookingForm, guestName: e.target.value})} required />
          <Input label="Guest Email" value={bookingForm.guestEmail || ''} onChange={e => setBookingForm({...bookingForm, guestEmail: e.target.value})} />
          <Input label="Guest Phone" value={bookingForm.guestPhone || ''} onChange={e => setBookingForm({...bookingForm, guestPhone: e.target.value})} />
          <Input label="Check-in" type="date" value={bookingForm.checkIn || ''} onChange={e => setBookingForm({...bookingForm, checkIn: e.target.value})} required />
          <Input label="Check-out" type="date" value={bookingForm.checkOut || ''} onChange={e => setBookingForm({...bookingForm, checkOut: e.target.value})} required />
          <Input label="Guests" type="number" value={bookingForm.guests || '1'} onChange={e => setBookingForm({...bookingForm, guests: e.target.value ? Number(e.target.value) : 1})} />
          <Input label="Deposit Paid" type="number" value={bookingForm.depositPaid || ''} onChange={e => setBookingForm({...bookingForm, depositPaid: e.target.value ? Number(e.target.value) : undefined})} />
        </div>
        <Alert variant="info">Booking total will be auto-calculated based on night rate and cleaning fee.</Alert>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setBookingOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => bookMut.mutate()} loading={bookMut.isPending} disabled={!bookingForm.propertyId || !bookingForm.guestName || !bookingForm.checkIn || !bookingForm.checkOut}>Create Booking</Button>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Listing Details" size="md">
        {detail && <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><span className="text-xs text-slate-500 block">Name</span><span className="text-sm font-medium">{detail.listing_name || detail.address_line1}</span></div>
          <div><span className="text-xs text-slate-500 block">Rate</span><span className="text-sm">\u00a3{Number(detail.night_rate).toLocaleString()}/night{detail.week_rate ? ` · \u00a3${Number(detail.week_rate).toLocaleString()}/wk` : ''}</span></div>
          <div><span className="text-xs text-slate-500 block">Cleaning Fee</span><span className="text-sm">\u00a3{Number(detail.cleaning_fee || 0).toLocaleString()}</span></div>
          <div><span className="text-xs text-slate-500 block">Max Guests</span><span className="text-sm">{detail.max_guests}</span></div>
          <div><span className="text-xs text-slate-500 block">Bedrooms</span><span className="text-sm">{detail.bedrooms || detail.prop_bed || 'N/A'}</span></div>
          <div><span className="text-xs text-slate-500 block">Min/Max Nights</span><span className="text-sm">{detail.min_nights || 1} - {detail.max_nights || 365}</span></div>
          <div><span className="text-xs text-slate-500 block">Check In/Out</span><span className="text-sm">{detail.check_in_time || '15:00'} / {detail.check_out_time || '10:00'}</span></div>
          <div><span className="text-xs text-slate-500 block">Cancellation</span><span className="text-sm">{detail.cancellation_policy || 'Standard'}</span></div>
        </div>}
      </Modal>
    </DashboardShell>
  );
}
