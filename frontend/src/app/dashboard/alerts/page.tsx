'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Plus, Trash2, Eye, EyeOff, Clock, AlertTriangle, TrendingDown, Home, ChevronRight } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, Alert } from '@/components/ui/index';
import {
  getPropertyAlerts, createPropertyAlert, updatePropertyAlert, deletePropertyAlert,
  getUnreadAlertCount, markAllAlertEventsRead,
} from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const ALERT_TYPE_LABELS: Record<string, string> = {
  price_drop: 'Price Drop',
  new_listing: 'New Listing',
  status_change: 'Status Change',
  saved_property_match: 'Saved Property Match',
};

const ALERT_FREQ_LABELS: Record<string, string> = {
  instant: 'Instant',
  daily: 'Daily Digest',
  weekly: 'Weekly Digest',
};

export default function PropertyAlertsPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [alertType, setAlertType] = useState('price_drop');
  const [frequency, setFrequency] = useState('instant');
  const [propertyId, setPropertyId] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minBedrooms, setMinBedrooms] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['property-alerts', page, typeFilter],
    queryFn: () => getPropertyAlerts({ page, limit: 20, alertType: typeFilter || undefined }),
    staleTime: 30_000,
  });

  const { data: unread } = useQuery({
    queryKey: ['alert-unread'],
    queryFn: getUnreadAlertCount,
    refetchInterval: 30_000,
  });

  const alerts: any[] = data?.results ?? [];

  const createMut = useMutation({
    mutationFn: (dto: any) => createPropertyAlert(dto),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['property-alerts'] }); setCreateOpen(false); resetForm(); toast.success('Alert created'); },
    onError: () => toast.error('Failed to create alert'),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => updatePropertyAlert(id, { isActive }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['property-alerts'] }); },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deletePropertyAlert(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['property-alerts'] }); toast.success('Alert deleted'); },
    onError: () => toast.error('Failed to delete alert'),
  });

  const markReadMut = useMutation({
    mutationFn: markAllAlertEventsRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alert-unread'] }),
  });

  if (error) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-500 mt-1">{(error as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  function resetForm() {
    setName(''); setAlertType('price_drop'); setFrequency('instant');
    setPropertyId(''); setMaxPrice(''); setMinBedrooms('');
  }

  function handleCreate() {
    const filters: Record<string, any> = {};
    if (alertType !== 'saved_property_match' && alertType !== 'status_change') {
      if (maxPrice) filters.maxPrice = Number(maxPrice);
      if (minBedrooms) filters.minBedrooms = Number(minBedrooms);
    }
    createMut.mutate({
      name, alertType, frequency: frequency as any,
      ...(alertType === 'saved_property_match' || alertType === 'status_change' || alertType === 'price_drop'
        ? { propertyId: propertyId || undefined }
        : {}),
      filters: Object.keys(filters).length ? filters : undefined,
    });
  }

  return (
    <DashboardShell title="Property Alerts" subtitle="Monitor price drops, new listings, and status changes">
      <div className="page-container section-gap">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Select
              value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
              options={[
                { value: '', label: 'All Types' },
                { value: 'price_drop', label: 'Price Drops' },
                { value: 'new_listing', label: 'New Listings' },
                { value: 'status_change', label: 'Status Changes' },
                { value: 'saved_property_match', label: 'Saved Properties' },
              ]}
              className="w-44"
            />
            {unread?.unreadCount > 0 && (
              <button
                onClick={() => markReadMut.mutate()}
                className="text-xs text-blue-600 hover:text-blue-800 underline"
              >
                Mark {unread.unreadCount} unread as read
              </button>
            )}
          </div>
          <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { resetForm(); setCreateOpen(true); }}>
            New Alert
          </Button>
        </div>

        {isLoading ? <Spinner /> : alerts.length === 0 ? (
          <EmptyState icon={<Bell className="w-6 h-6" />} title="No property alerts" description="Create alerts to get notified when prices drop, new listings match your criteria, or property statuses change." action={{ label: 'Create Alert', onClick: () => { resetForm(); setCreateOpen(true); } }} />
        ) : (
          <div className="space-y-3">
            {alerts.map((alert: any) => (
              <div key={alert.id} className="card card-hover p-4 flex items-center justify-between">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${alert.is_active ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-500'}`}>
                    {alert.alert_type === 'price_drop' ? <TrendingDown className="w-5 h-5" /> :
                     alert.alert_type === 'new_listing' ? <Home className="w-5 h-5" /> :
                     alert.alert_type === 'status_change' ? <AlertTriangle className="w-5 h-5" /> :
                     <Bell className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-slate-900">{alert.name}</span>
                      <Badge color={alert.is_active ? 'green' : 'slate'}>{ALERT_TYPE_LABELS[alert.alert_type] ?? alert.alert_type}</Badge>
                      <Badge color="blue">{ALERT_FREQ_LABELS[alert.frequency] ?? alert.frequency}</Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{alert.event_count ?? 0} events</span>
                      {(alert.unread_count ?? 0) > 0 && <span className="flex items-center gap-1 text-blue-600">{alert.unread_count} unread</span>}
                      {alert.last_triggered_at && <span className="flex items-center gap-1">Last triggered: {new Date(alert.last_triggered_at).toLocaleDateString()}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => toggleMut.mutate({ id: alert.id, isActive: !alert.is_active })}
                    className={`p-2 rounded-lg transition-colors ${alert.is_active ? 'text-slate-500 hover:text-amber-500 hover:bg-amber-50' : 'text-green-500 hover:text-slate-600 hover:bg-slate-100'}`}
                    title={alert.is_active ? 'Pause alert' : 'Activate alert'}
                  >
                    {alert.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => { if (confirm('Delete this alert?')) deleteMut.mutate(alert.id); }}
                    className="p-2 rounded-lg text-slate-500 hover:text-red-500 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </div>
              </div>
            ))}
          </div>
        )}

        {data && data.total > 20 && (
          <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Property Alert" size="md">
        <div className="space-y-4">
          <Input label="Alert Name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. My Dream Home" />
          <Select label="Alert Type" value={alertType} onChange={e => setAlertType(e.target.value)} options={[
            { value: 'price_drop', label: 'Price Drop' },
            { value: 'new_listing', label: 'New Listing' },
            { value: 'status_change', label: 'Status Change' },
            { value: 'saved_property_match', label: 'Saved Property Match' },
          ]} />
          <Select label="Frequency" value={frequency} onChange={e => setFrequency(e.target.value)} options={[
            { value: 'instant', label: 'Instant (every 10 min)' },
            { value: 'daily', label: 'Daily Digest' },
            { value: 'weekly', label: 'Weekly Digest' },
          ]} />
          {(alertType === 'saved_property_match' || alertType === 'status_change') && (
            <Input label="Property ID" value={propertyId} onChange={e => setPropertyId(e.target.value)} placeholder="UUID of the property" />
          )}
          {alertType === 'price_drop' && (
            <>
              <Input label="Property ID (optional, leave blank for all)" value={propertyId} onChange={e => setPropertyId(e.target.value)} placeholder="Leave blank to watch all" />
              <Input label="Max Price" type="number" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} placeholder="e.g. 500000" />
            </>
          )}
          {(alertType === 'new_listing') && (
            <>
              <Input label="Max Price" type="number" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} placeholder="e.g. 500000" />
              <Input label="Min Bedrooms" type="number" value={minBedrooms} onChange={e => setMinBedrooms(e.target.value)} placeholder="e.g. 2" />
            </>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate} disabled={!name}>Create Alert</Button>
          </div>
        </div>
      </Modal>
    </DashboardShell>
  );
}
