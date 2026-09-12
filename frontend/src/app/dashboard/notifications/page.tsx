'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell, CheckCheck, Trash2, Filter, Home, CreditCard, FileText,
  Users, Wrench, Shield, AlertTriangle, TrendingDown, Link2, Cpu,
  ChevronRight, X,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, EmptyState, PageHeader } from '@/components/ui/index';
import { getNotifications, markNotificationRead, markAllNotificationsRead, getPushVapidPublicKey, registerPushSubscription, unregisterPushSubscription } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

async function subscribeToPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('Web Push is not supported in this browser');
  }
  const reg = await navigator.serviceWorker.ready;
  const vapid = await getPushVapidPublicKey();
  if (!vapid?.publicKey) throw new Error('Push is not configured yet');
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapid.publicKey) as unknown as BufferSource,
  });
  return {
    endpoint: sub.endpoint,
    p256dh: btoa(String.fromCharCode(...new Uint8Array(sub.getKey('p256dh')!))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    auth: btoa(String.fromCharCode(...new Uint8Array(sub.getKey('auth')!))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    platform: 'browser' as const,
  };
}

function PushToggle() {
  const [state, setState] = useState<'unknown' | 'allowed' | 'denied'>('unknown');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if ('Notification' in window) setState(Notification.permission as any);
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setState(perm as any);
      if (perm !== 'granted') { toast.error('Notifications are blocked — check your browser settings'); return; }
      const sub = await subscribeToPush();
      await registerPushSubscription(sub);
      toast.success('Browser notifications enabled');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || 'Could not enable push notifications');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await unregisterPushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState('denied');
      toast.success('Browser notifications disabled');
    } catch (e: any) {
      toast.error(e?.message || 'Could not disable push notifications');
    } finally {
      setBusy(false);
    }
  }

  const enabled = state === 'allowed';
  return (
    <div className={`card p-5 ${enabled ? 'border-teal-200 bg-teal-50/40' : 'border-slate-200'}`}>
      <div className="flex items-center gap-4">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${enabled ? 'bg-teal-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
          <Bell className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-slate-900">Browser notifications</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {enabled
              ? 'Enabled — you\u2019ll get alerts right in your browser.'
              : 'Get property and platform alerts even when this tab is closed.'}
          </p>
        </div>
        <button
          onClick={enabled ? disable : enable}
          disabled={busy}
          className={`${enabled ? 'btn-ghost btn-sm' : 'btn-teal btn-sm'} gap-2 flex-shrink-0`}
        >
          {busy ? <Spinner size="sm" /> : enabled ? 'Disable' : 'Enable'}
        </button>
      </div>
    </div>
  );
}

type NotifType = 'payment' | 'maintenance' | 'compliance' | 'lead' | 'contract' | 'arrears' | 'blockchain' | 'iot' | 'system';

interface Notification {
  id: string;
  type: NotifType;
  title: string;
  body: string;
  time: string;
  read: boolean;
  urgent?: boolean;
  actionLabel?: string;
  actionHref?: string;
  avatar?: string;
}

const TYPE_CONFIG: Record<NotifType, { icon: any; color: string; bg: string }> = {
  payment:     { icon: CreditCard,    color: 'text-emerald-600', bg: 'bg-emerald-50' },
  maintenance: { icon: Wrench,        color: 'text-orange-600',  bg: 'bg-orange-50'  },
  compliance:  { icon: Shield,        color: 'text-blue-600',    bg: 'bg-blue-50'    },
  lead:        { icon: Users,         color: 'text-purple-600',  bg: 'bg-purple-50'  },
  contract:    { icon: FileText,      color: 'text-slate-600',   bg: 'bg-slate-100'  },
  arrears:     { icon: TrendingDown,  color: 'text-red-600',     bg: 'bg-red-50'     },
  blockchain:  { icon: Link2,         color: 'text-cyan-600',    bg: 'bg-cyan-50'    },
  iot:         { icon: Cpu,           color: 'text-indigo-600',  bg: 'bg-indigo-50'  },
  system:      { icon: Bell,          color: 'text-slate-500',   bg: 'bg-slate-100'  },
};

const FILTERS: { key: string; label: string }[] = [
  { key: 'all',        label: 'All'        },
  { key: 'unread',     label: 'Unread'     },
  { key: 'urgent',     label: 'Urgent'     },
  { key: 'payment',    label: 'Payments'   },
  { key: 'lead',       label: 'CRM'        },
  { key: 'compliance', label: 'Compliance' },
];

export default function NotificationsPage() {
  const qc = useQueryClient();
  const [filter,   setFilter]   = useState('all');
  const [selected, setSelected] = useState<any | null>(null);

  // ── Real API — replaces MOCK_NOTIFICATIONS ───────────────
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => getNotifications({ limit: 50 }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const notifs: any[] = data?.results ?? data ?? [];

  const markReadMut = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.message || 'Operation failed'),
  });

  const markAllMut = useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => { toast.success('All marked as read'); qc.invalidateQueries({ queryKey: ['notifications'] }); },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.message || 'Operation failed'),
  });

  const unreadCount = notifs.filter((n: any) => !n.read).length;

  const filtered = notifs.filter((n: any) => {
    if (filter === 'unread')  return !n.read;
    if (filter === 'urgent')  return n.urgent || n.priority === 'high';
    if (filter !== 'all')     return n.type === filter;
    return true;
  });

  const markRead = (id: string) => markReadMut.mutate(id);

  const markAllRead = () => markAllMut.mutate();
  const dismiss = (id: string) => {
    // Optimistic local dismiss — real deletion not exposed; mark as read
    markReadMut.mutate(id);
    if (selected?.id === id) setSelected(null);
  };

  return (
    <DashboardShell title="Notifications" subtitle={unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}>
      <div className="page-container max-w-2xl">

        <PageHeader actions={unreadCount > 0 ? <button onClick={markAllRead} className="btn-ghost btn-sm gap-2 text-teal-600 hover:bg-teal-50"><CheckCheck className="w-4 h-4" /> Mark all read</button> : undefined}>
          {unreadCount > 0 && <span className="badge badge-teal">{unreadCount} new</span>}
        </PageHeader>

        <div className="mb-4"><PushToggle /></div>

        {/* Filter tabs */}
        <div className="tabs-scroll mb-4">
          {FILTERS.map(f => {
            const count = f.key === 'all' ? notifs.length
              : f.key === 'unread' ? unreadCount
              : f.key === 'urgent' ? notifs.filter(n=>n.urgent).length
              : notifs.filter(n=>n.type===f.key).length;
            return (
              <button key={f.key} onClick={() => setFilter(f.key)}
                className={filter === f.key ? 'tab-scroll-active' : 'tab-scroll'}>
                {f.label}
                {count > 0 && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ml-1 ${filter===f.key ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-500'}`}>{count}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Notification list */}
        {filtered.length === 0 ? (
          <div className="empty-state">
            <Bell className="empty-icon" />
            <p className="empty-title">Nothing here</p>
            <p className="empty-desc">No notifications match this filter.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(notif => {
              const cfg = TYPE_CONFIG[notif.type as NotifType] || TYPE_CONFIG.system;
              const Icon = cfg.icon;
              return (
                <div
                  key={notif.id}
                  onClick={() => { markRead(notif.id); setSelected(notif); }}
                  className={`card p-4 cursor-pointer group transition-all press-scale-sm
                    ${!notif.read ? 'border-l-4 border-l-teal-500 bg-teal-50/30' : ''}
                    ${notif.urgent ? 'ring-1 ring-red-200' : ''}
                  `}
                >
                  <div className="flex gap-3 items-start">
                    {/* Icon */}
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
                      <Icon className={`w-4 h-4 ${cfg.color}`} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2 justify-between">
                        <p className={`text-sm leading-tight ${!notif.read ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                          {notif.title}
                          {notif.urgent && <span className="ml-1.5 badge badge-red">Urgent</span>}
                        </p>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {!notif.read && <span className="w-2 h-2 rounded-full bg-teal-500 flex-shrink-0" />}
                          <button
                            onClick={e => { e.stopPropagation(); dismiss(notif.id); }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-slate-300 hover:text-slate-500 rounded-md hover:bg-slate-100 transition-all"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{notif.body}</p>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="text-[11px] text-slate-400">{notif.time}</span>
                        {notif.actionLabel && (
                          <span className="text-[11px] font-semibold text-teal-600">{notif.actionLabel} →</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detail bottom sheet */}
      {selected && (
        <div className="modal-overlay" onClick={() => setSelected(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-drag-handle" />
            <div className="px-5 pb-8">
              {/* Header */}
              <div className="flex items-start gap-3 mb-5">
                {(() => { const cfg = TYPE_CONFIG[selected.type as NotifType] || TYPE_CONFIG.system; const Icon = cfg.icon; return (
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
                    <Icon className={`w-5 h-5 ${cfg.color}`} />
                  </div>
                ); })()}
                <div className="flex-1 min-w-0">
                  <h2 className="font-bold text-slate-900 text-base">{selected.title}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">{selected.time}</p>
                </div>
                <button onClick={() => setSelected(null)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <p className="text-sm text-slate-700 leading-relaxed mb-6">{selected.body}</p>

              {/* Actions */}
              <div className="flex gap-3">
                <button onClick={() => { dismiss(selected.id); setSelected(null); }} className="btn-secondary flex-1 gap-2">
                  <Trash2 className="w-4 h-4" /> Dismiss
                </button>
                {selected.actionLabel && selected.actionHref && (
                  <a href={selected.actionHref} onClick={() => setSelected(null)} className="btn-teal flex-1">
                    {selected.actionLabel}
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
