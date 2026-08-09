'use client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  TrendingUp, TrendingDown, Users, Home, CreditCard, Eye,
  Plus, Calendar, DollarSign,
  Bell, FileText, Wrench, Tag, ChevronRight,
} from 'lucide-react';
import { getDashboard } from '@/lib/api/index';
import { StatDelta } from '@/components/ui/atoms';
import { useInterval } from '@/hooks/index';
import { useAuthStore, AGENCY_ROLES } from '@/stores/auth.store';

// ── MetricsBar ────────────────────────────────────────────────
export function DashboardMetricsBar() {
  const role = useAuthStore(s => s.user?.role);
  const isAgency = AGENCY_ROLES.has(role ?? '');
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => getDashboard(),
    enabled: isAgency,
  });

  const metrics = [
    { label: 'Active Listings',  value: data?.stats?.activeListings,   delta: data?.stats?.listingsDelta,   icon: Home,       color: 'bg-blue-50 text-blue-600' },
    { label: 'Open Leads',       value: data?.stats?.openLeads,         delta: data?.stats?.leadsDelta,       icon: Users,      color: 'bg-purple-50 text-purple-600' },
    { label: 'Viewings Today',   value: data?.stats?.viewingsToday,     delta: data?.stats?.viewingsDelta,   icon: Eye,        color: 'bg-amber-50 text-amber-600' },
    { label: 'Monthly Revenue',  value: data?.stats?.monthlyRevenue,    delta: data?.stats?.revenueDelta,    icon: CreditCard, color: 'bg-emerald-50 text-emerald-600', isCurrency: true },
    { label: 'Conversion Rate',  value: data?.stats?.conversionRate,    delta: data?.stats?.conversionDelta, icon: TrendingUp, color: 'bg-teal-50 text-teal-600', isPercent: true },
  ];

  if (isLoading) {
    return (
      <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex-shrink-0 w-44 h-20 skeleton rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1 lg:grid lg:grid-cols-5">
      {metrics.map(({ label, value, delta, icon: Icon, color, isCurrency, isPercent }) => (
        <div key={label} className="stat-card flex-shrink-0 min-w-[160px] lg:min-w-0">
          <div className="flex items-start justify-between mb-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
              <Icon className="w-4 h-4" />
            </div>
            {delta !== undefined && <StatDelta value={delta} unit={isPercent ? 'pp' : '%'} />}
          </div>
          <p className="stat-value text-lg">
            {value !== undefined
              ? isCurrency ? `£${Number(value).toLocaleString()}` : isPercent ? `${value}%` : value
              : '–'}
          </p>
          <p className="stat-label text-xs">{label}</p>
        </div>
      ))}
    </div>
  );
}

// ── ActivityFeed ──────────────────────────────────────────────
interface ActivityEvent {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  href?: string;
}

const EVENT_CONFIG: Record<string, { icon: React.ReactNode; color: string; dot: string }> = {
  viewing_booked:    { icon: <Calendar className="w-3.5 h-3.5" />, color: 'bg-blue-50 text-blue-600',   dot: 'bg-blue-400' },
  offer_received:    { icon: <Tag className="w-3.5 h-3.5" />,       color: 'bg-amber-50 text-amber-600', dot: 'bg-amber-400' },
  rent_paid:         { icon: <CreditCard className="w-3.5 h-3.5" />, color: 'bg-emerald-50 text-emerald-600', dot: 'bg-emerald-400' },
  maintenance_raised:{ icon: <Wrench className="w-3.5 h-3.5" />,    color: 'bg-orange-50 text-orange-600', dot: 'bg-orange-400' },
  contract_signed:   { icon: <FileText className="w-3.5 h-3.5" />,  color: 'bg-purple-50 text-purple-600', dot: 'bg-purple-400' },
  lead_created:      { icon: <Users className="w-3.5 h-3.5" />,     color: 'bg-teal-50 text-teal-600',   dot: 'bg-teal-400' },
  fraud_flagged:     { icon: <Bell className="w-3.5 h-3.5" />,      color: 'bg-red-50 text-red-600',     dot: 'bg-red-400' },
};

function relativeTime(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function ActivityFeed() {
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const role = useAuthStore(s => s.user?.role);
  const isAgency = AGENCY_ROLES.has(role ?? '');

  // Poll every 30s
  const fetchEvents = async () => {
    try {
      const { api } = await import('@/lib/api/index');
      const r = await (api as any).get(`/activity?page=1&limit=20`);
      setEvents(r.data?.results ?? []);
    } catch { setEvents([]); } finally { setLoading(false); }
  };

  // Initial load
  useState(() => { if (isAgency) fetchEvents(); });
  useInterval(fetchEvents, isAgency ? 30_000 : null);

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex gap-3">
            <div className="skeleton w-8 h-8 rounded-lg flex-shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="skeleton h-3.5 w-3/4 rounded" />
              <div className="skeleton h-3 w-1/3 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!events.length) {
    return (
      <div className="text-center py-8">
        <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
        <p className="text-sm text-slate-400">No recent activity</p>
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {events.map(event => {
        const cfg = EVENT_CONFIG[event.type] ?? EVENT_CONFIG.lead_created;
        return (
          <div key={event.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 group transition-colors">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${cfg.color}`}>
              {cfg.icon}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-slate-800 truncate">{event.description}</p>
              <p className="text-xs text-slate-400">{relativeTime(event.timestamp)}</p>
            </div>
            {event.href && (
              <a href={event.href} aria-label="View event"
                className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-slate-600 transition-all">
                <ChevronRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── QuickActionsBar ───────────────────────────────────────────
export function QuickActionsBar() {
  const router = useRouter();

  const actions = [
    { label: 'New Listing',       icon: Home,     onClick: () => router.push('/dashboard/properties/new'), color: 'bg-blue-50 text-blue-600 hover:bg-blue-100' },
    { label: 'Add Lead',          icon: Plus,     onClick: () => router.push('/dashboard/crm/leads/new'), color: 'bg-purple-50 text-purple-600 hover:bg-purple-100' },
    { label: 'Schedule Viewing',  icon: Calendar, onClick: () => router.push('/dashboard/crm'), color: 'bg-amber-50 text-amber-600 hover:bg-amber-100' },
    { label: 'Request Payment',   icon: DollarSign, onClick: () => router.push('/dashboard/wallet'), color: 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {actions.map(({ label, icon: Icon, onClick, color }) => (
        <button
          key={label}
          onClick={onClick}
          className={`flex flex-col items-center gap-2 p-3.5 rounded-2xl transition-all press-scale ${color}`}
        >
          <div className="w-9 h-9 rounded-xl bg-white/60 flex items-center justify-center shadow-sm">
            <Icon className="w-4 h-4" />
          </div>
          <span className="text-xs font-semibold text-center leading-tight">{label}</span>
        </button>
      ))}
    </div>
  );
}
