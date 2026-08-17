'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar, Plus, Clock, Users, MapPin,
  AlertCircle, Link as LinkIcon, Unlink, Loader2,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal, Input, Select } from '@/components/ui/index';
import { getCalendarEvents, getCalendarSyncStatus, createCalendarEvent, connectCalendarProvider, getCalendarConnections, disconnectCalendarConnection } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function CalendarPage() {
  const [tab, setTab] = useState<'calendar' | 'sync'>('calendar');
  const [view, setView] = useState<'day' | 'week' | 'month'>('week');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [createOpen, setCreateOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventType, setEventType] = useState('viewing');
  const [eventDesc, setEventDesc] = useState('');

  const { data: events, isLoading: eventsLoading, error: eventsError } = useQuery({
    queryKey: ['calendar-events', view, selectedDate.toISOString()],
    queryFn: () => getCalendarEvents({
      start: selectedDate.toISOString(),
      end: new Date(selectedDate.getTime() + (view === 'day' ? 86400000 : view === 'week' ? 604800000 : 2592000000)).toISOString(),
    }),
    staleTime: 30_000,
  });

  const { data: syncStatus } = useQuery({
    queryKey: ['calendar-sync-status'],
    queryFn: getCalendarSyncStatus,
    staleTime: 60_000,
  });

  const { data: connections } = useQuery({
    queryKey: ['calendar-connections'],
    queryFn: getCalendarConnections,
    staleTime: 30_000,
  });
  const qc = useQueryClient();

  const handleConnect = (providerName: string) => {
    const provider = providerName === 'Google Calendar' ? 'google' : providerName === 'Microsoft Outlook' ? 'outlook' : 'caldav';
    const token = sessionStorage.getItem('nr:auth:token'); // Using generic token name, will be verified
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://api.nextroof.co.uk/api/v1';
    window.location.href = `${apiUrl}/calendar/oauth/${provider}?token=${token}`;
  };

  const disconnect = useMutation({
    mutationFn: (provider: string) => {
      const conn = (connections ?? []).find((c: any) => c.provider === provider);
      if (!conn) return Promise.reject(new Error('No active connection for this provider'));
      return disconnectCalendarConnection(conn.id);
    },
    onSuccess: () => {
      toast.success('Calendar provider disconnected');
      qc.invalidateQueries({ queryKey: ['calendar-connections'] });
      qc.invalidateQueries({ queryKey: ['calendar-sync-status'] });
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to disconnect calendar provider'),
  });

  if (eventsError) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(eventsError as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  const EVENT_COLORS: Record<string, string> = {
    viewing: 'bg-blue-50 border-l-4 border-blue-500',
    inspection: 'bg-amber-50 border-l-4 border-amber-500',
    meeting: 'bg-purple-50 border-l-4 border-purple-500',
    deadline: 'bg-red-50 border-l-4 border-red-500',
    other: 'bg-slate-50 border-l-4 border-slate-400',
  };

  const EVENT_BADGES: Record<string, any> = {
    viewing: 'blue',
    inspection: 'amber',
    meeting: 'purple',
    deadline: 'red',
    other: 'slate',
  };

  const eventList = events?.events ?? [];

  return (
    <DashboardShell title="Calendar" subtitle="Viewings, inspections, and deadlines">
      <div className="page-container section-gap">

        {/* Sync status banner */}
        {syncStatus && !syncStatus.connected && (
          <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-amber-800">Calendar not connected</p>
              <p className="text-xs text-amber-600 mt-0.5">Connect Google Calendar or Outlook for automatic sync</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setTab('sync')}>Connect</Button>
          </div>
        )}

        {/* View toggle + create button */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex gap-2 bg-slate-100 rounded-xl p-1">
            {(['day', 'week', 'month'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${
                  view === v ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'
                }`}>
                {v}
              </button>
            ))}
          </div>
          <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>
            New Event
          </Button>
        </div>

        <Tabs
          tabs={[
            { key: 'calendar', label: 'Calendar', count: eventList.length },
            { key: 'sync', label: 'Sync Settings' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Calendar tab */}
        {tab === 'calendar' && (
          <div className="section-gap">
            {eventsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : eventList.length === 0 ? (
              <EmptyState icon={<Calendar className="w-6 h-6" />} title="No events" description="Your calendar is clear. Schedule a viewing or inspection to get started." />
            ) : (
              <div className="space-y-3">
                {eventList.map((event: any) => (
                  <div key={event.id} className={`card p-4 ${EVENT_COLORS[event.type] ?? EVENT_COLORS.other}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{event.title}</p>
                          <Badge color={EVENT_BADGES[event.type] ?? 'slate'}>{event.type}</Badge>
                        </div>
                        <div className="flex items-center gap-4 mt-2 text-xs text-slate-500 flex-wrap">
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {event.time}</span>
                          {event.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {event.location}</span>}
                          {event.attendees && <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {event.attendees}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge color={event.status === 'confirmed' ? 'green' : 'amber'}>{event.status}</Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Sync tab */}
        {tab === 'sync' && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-4">Calendar Providers</h3>
            <div className="space-y-4">
              {[
                { name: 'Google Calendar', icon: '📅', connected: syncStatus?.google },
                { name: 'Microsoft Outlook', icon: '📧', connected: syncStatus?.outlook },
                { name: 'CalDAV', icon: '🔄', connected: syncStatus?.caldav },
              ].map((provider) => (
                <div key={provider.name} className="flex items-center justify-between p-4 border border-slate-200 rounded-xl">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{provider.icon}</span>
                    <div>
                      <p className="font-medium text-slate-900 text-sm">{provider.name}</p>
                      <p className="text-xs text-slate-500">{provider.connected ? 'Connected and syncing' : 'Not connected'}</p>
                    </div>
                  </div>
                  <Button variant={provider.connected ? 'secondary' : 'primary'} size="sm"
                    leftIcon={provider.connected ? <Unlink className="w-3.5 h-3.5" /> : <LinkIcon className="w-3.5 h-3.5" />}
                    onClick={() => provider.connected
                      ? disconnect.mutate(provider.name === 'Google Calendar' ? 'google' : provider.name === 'Microsoft Outlook' ? 'outlook' : 'caldav')
                      : handleConnect(provider.name)}
                    disabled={disconnect.isPending}>
                    {disconnect.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    {provider.connected ? 'Disconnect' : 'Connect'}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Create event modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Event" size="md">
          <div className="space-y-4">
            <Input label="Title" placeholder="e.g. Viewing at 123 Main St" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
              <Input label="Time" type="time" />
            </div>
            <Select label="Type" value={eventType} onChange={(e) => setEventType(e.target.value)} options={[
              { value: 'viewing', label: 'Viewing' },
              { value: 'inspection', label: 'Inspection' },
              { value: 'meeting', label: 'Meeting' },
              { value: 'deadline', label: 'Deadline' },
            ]} />
            <Input label="Location" placeholder="Address or video link" value={eventDesc} onChange={(e) => setEventDesc(e.target.value)} />
            <Button variant="primary" className="w-full" onClick={() => {
              createCalendarEvent({ title: eventTitle, date: eventDate, type: eventType, description: eventDesc })
                .then(() => { toast.success('Event created'); setCreateOpen(false); })
                .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
            }}>Create Event</Button>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
