'use client';
import { useQuery } from '@tanstack/react-query';
import {
  Home, Wrench, CreditCard, FileText, Building2, Bell, Calendar, MessageSquare,
  ShieldCheck, Star, MapPin, Wallet, FolderOpen,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Badge, EmptyState } from '@/components/ui/index';
import { useAuthStore } from '@/stores/auth.store';
import {
  getMyTenancies, getRentSchedule, getMyMaintenanceRequests, getTenantPassport,
} from '@/lib/api/index';
import Link from 'next/link';

const MAINT_BADGES: Record<string, { label: string; color: string }> = {
  open:         { label: 'Open',          color: 'red' },
  acknowledged: { label: 'Acknowledged',  color: 'amber' },
  scheduled:    { label: 'Scheduled',     color: 'blue' },
  in_progress:  { label: 'In Progress',   color: 'blue' },
  completed:    { label: 'Completed',     color: 'green' },
  closed:       { label: 'Closed',        color: 'slate' },
};

const NAV_CARDS = [
  { label: 'My Tenancy', icon: Building2, href: '/dashboard/tenancies', color: '#3B82F6', desc: 'View agreement & documents' },
  { label: 'Pay Rent', icon: CreditCard, href: '/dashboard/wallet', color: '#10B981', desc: 'Make a payment' },
  { label: 'Maintenance', icon: Wrench, href: '/dashboard/maintenance', color: '#F59E0B', desc: 'Report an issue' },
  { label: 'Messages', icon: MessageSquare, href: '/dashboard/messaging', color: '#6366F1', desc: 'Chat with your agent' },
  { label: 'Documents', icon: FolderOpen, href: '/dashboard/documents', color: '#14B8A6', desc: 'Contracts & receipts' },
  { label: 'Notifications', icon: Bell, href: '/dashboard/notifications', color: '#EF4444', desc: 'Alerts & updates' },
];

export default function TenantDashboardPage() {
  const user = useAuthStore(s => s.user);

  const tenanciesQ = useQuery({ queryKey: ['tenant-tenancies'], queryFn: getMyTenancies });
  const maintQ = useQuery({ queryKey: ['tenant-maintenance'], queryFn: getMyMaintenanceRequests });
  const passportQ = useQuery({ queryKey: ['tenant-passport'], queryFn: getTenantPassport });

  const tenancies = Array.isArray(tenanciesQ.data) ? tenanciesQ.data : [];
  const maintenance = Array.isArray(maintQ.data) ? maintQ.data : [];
  const passport = passportQ.data as any;
  const active = tenancies.find((t: any) => t.status === 'active') ?? tenancies[0];

  const scheduleQ = useQuery({
    queryKey: ['tenant-rent-schedule', active?.id],
    queryFn: () => getRentSchedule(active.id),
    enabled: !!active?.id,
  });
  const schedule = Array.isArray(scheduleQ.data) ? scheduleQ.data : [];
  const nextPayment = schedule.find((s: any) => s.status === 'pending');

  if (user?.role !== 'tenant') {
    return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;
  }

  const openIssues = maintenance.filter((m: any) => m.status === 'open' || m.status === 'in_progress').length;

  return (
    <DashboardShell title="Tenant Portal" subtitle="Welcome back">
      <div className="page-container space-y-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="card p-4">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-2"><Home className="w-5 h-5" /></div>
            <p className="text-2xl font-bold text-slate-900">{tenanciesQ.isLoading ? '—' : tenancies.length}</p>
            <p className="text-xs text-slate-400 mt-0.5">Tenancies</p>
          </div>
          <div className="card p-4">
            <div className="w-9 h-9 rounded-xl bg-green-50 text-green-600 flex items-center justify-center mb-2"><Wallet className="w-5 h-5" /></div>
            <p className="text-2xl font-bold text-slate-900">{nextPayment ? `£${Number(nextPayment.amount).toLocaleString()}` : '—'}</p>
            <p className="text-xs text-slate-400 mt-0.5">
              {nextPayment ? `Due ${new Date(nextPayment.dueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'No rent due'}
            </p>
          </div>
          <div className="card p-4">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2"><Wrench className="w-5 h-5" /></div>
            <p className="text-2xl font-bold text-slate-900">{maintQ.isLoading ? '—' : openIssues}</p>
            <p className="text-xs text-slate-400 mt-0.5">Open issues</p>
          </div>
          <div className="card p-4">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-2"><ShieldCheck className="w-5 h-5" /></div>
            <p className="text-2xl font-bold text-slate-900">{passport?.score != null ? passport.score : '—'}</p>
            <p className="text-xs text-slate-400 mt-0.5">Passport score</p>
          </div>
        </div>

        {/* Active tenancy */}
        {tenanciesQ.isLoading ? (
          <div className="card p-10 text-center"><Spinner /></div>
        ) : tenancies.length === 0 ? (
          <div className="card p-10">
            <EmptyState
              icon={<Home className="w-6 h-6" />}
              title="No active tenancy"
              description="Once your landlord adds you to a tenancy, your home, rent and maintenance will appear here."
            />
          </div>
        ) : (
          <div className="card p-5">
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">My Tenancy</h2>
                  <Badge color="green">Active</Badge>
                </div>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> {active.property?.addressLine1 ?? 'Property'} {active.property?.city ? `, ${active.property.city}` : ''}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide">Monthly rent</p>
                  <p className="font-bold text-slate-900">£{Number(active.monthlyRent ?? 0).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide">Started</p>
                  <p className="font-bold text-slate-900">{new Date(active.startDate ?? Date.now()).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide">Ends</p>
                  <p className="font-bold text-slate-900">{active.endDate ? new Date(active.endDate).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : 'Periodic'}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide">Deposit</p>
                  <p className="font-bold text-slate-900">£{Number(active.depositAmount ?? 0).toLocaleString()}</p>
                </div>
              </div>
            </div>
            {nextPayment && (
              <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between flex-wrap gap-3">
                <p className="text-sm text-slate-600">
                  <span className="font-semibold text-slate-900">Next payment</span> — £{Number(nextPayment.amount).toLocaleString()} due {new Date(nextPayment.dueDate).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' })}
                </p>
                <Link href="/dashboard/wallet" className="btn btn-primary btn-sm gap-1.5">
                  <CreditCard className="w-4 h-4" /> Pay Rent
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Maintenance */}
        <div className="card">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Wrench className="w-5 h-5 text-amber-600" /> Maintenance
            </h2>
            <Link href="/dashboard/maintenance?new=1" className="btn btn-primary btn-sm gap-1">
              <Wrench className="w-4 h-4" /> Report issue
            </Link>
          </div>
          <div className="p-5">
            {maintQ.isLoading ? (
              <div className="py-8 text-center"><Spinner /></div>
            ) : maintenance.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">No maintenance requests yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {maintenance.slice(0, 5).map((m: any) => {
                  const badge = MAINT_BADGES[m.status] ?? { label: m.status, color: 'slate' };
                  return (
                    <div key={m.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{m.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{m.category} · {new Date(m.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                      </div>
                      <Badge color={badge.color as any}>{badge.label}</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Passport */}
        {passport && (
          <div className="card p-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-teal-600" /> Tenant Passport
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {passport.totalPayments} payments · {passport.onTimePaymentRate ?? 0}% on-time · {passport.totalMonthsRented ?? 0} months rented
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-2xl font-bold" style={{ color: 'rgb(var(--nr-teal))' }}>{passport.score}</span>
                <span className="text-xs text-slate-400">/ 100</span>
              </div>
            </div>
            <div className="mt-4 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${passport.score ?? 0}%`, background: 'linear-gradient(90deg, rgb(var(--nr-teal)), rgb(var(--nr-navy)))' }} />
            </div>
          </div>
        )}

        {/* Nav cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {NAV_CARDS.map(c => (
            <Link key={c.href} href={c.href}
              className="card p-5 hover:shadow-md hover:-translate-y-px transition-all duration-200"
              style={{ borderTopColor: c.color, borderTopWidth: 3 }}
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: c.color + '15', color: c.color }}>
                  <c.icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">{c.label}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{c.desc}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
