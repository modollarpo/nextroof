'use client';
import { useQuery } from '@tanstack/react-query';
import {
  Shield, Building, Users, Home, Activity, DollarSign,
  BarChart3, Eye, Lock, FileText, Settings, AlertTriangle,
  TrendingUp, UserCheck, CreditCard,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Button } from '@/components/ui/index';
import { useAuthStore } from '@/stores/auth.store';
import { getAdminDashboard } from '@/lib/api/index';
import Link from 'next/link';

export default function AdminDashboardPage() {
  const user = useAuthStore(s => s.user);
  const isSuperAdmin = user?.role === 'super_admin';
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-dashboard'], queryFn: getAdminDashboard, refetchInterval: 120_000 });

  if (error) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-500 mt-1">{(error as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-500">Access denied</div></DashboardShell>;

  const cards = [
    { label: 'Users', icon: Users, href: '/dashboard/admin/users', color: 'blue', count: data?.users?.total },
    { label: 'Agencies', icon: Building, href: '/dashboard/admin/agencies', color: 'purple', count: data?.agencies?.total },
    { label: 'Moderation', icon: Shield, href: '/dashboard/admin/moderation', color: 'green', count: data?.properties?.total },
    { label: 'Audit Trail', icon: FileText, href: '/dashboard/admin/audit', color: 'amber' },
    { label: 'System Health', icon: Activity, href: '/dashboard/admin/health', color: 'teal' },
    { label: 'Security', icon: Lock, href: '/dashboard/admin/security', color: 'red' },
    { label: 'Billing', icon: CreditCard, href: '/dashboard/admin/billing', color: 'indigo' },
    { label: 'Platform Config', icon: Settings, href: '/dashboard/admin/config', color: 'slate', badge: isSuperAdmin ? undefined : 'admin' },
  ];

  const kpiItems = data ? [
    { label: 'Agencies', value: data.agencies?.total, sub: `${data.agencies?.active} active`, icon: Building, color: '#6366F1' },
    { label: 'Users', value: data.users?.total, sub: `${data.users?.agents} agents · ${data.users?.tenants} tenants`, icon: Users, color: '#3B82F6' },
    { label: 'Properties', value: data.properties?.total, sub: `${data.properties?.published} published`, icon: Home, color: '#10B981' },
    { label: 'Tenancies', value: data.tenancies?.total, sub: `${data.tenancies?.active} active`, icon: Activity, color: '#14B8A6' },
    { label: 'Maintenance', value: data.maintenance?.total, sub: `${data.maintenance?.emergencies} emergencies`, icon: AlertTriangle, color: '#F59E0B' },
    { label: 'Fraud Alerts', value: data.fraud?.total, sub: `${data.fraud?.openAlerts} open`, icon: Shield, color: '#EF4444' },
  ] : [];

  return (
    <DashboardShell title="Admin Panel" subtitle="Platform administration and system controls">
      <div className="page-container space-y-6">
        {isLoading ? <Spinner /> : (
          <>
            {/* KPI strip */}
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
              {kpiItems.map(k => (
                <div key={k.label} className="stat-card" style={{ borderTopColor: k.color, borderTopWidth: 3 }}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="stat-value">{k.value?.toLocaleString() ?? '—'}</p>
                      <p className="stat-label">{k.label}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{k.sub}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50" style={{ color: k.color }}><k.icon className="w-4 h-4" /></div>
                  </div>
                </div>
              ))}
            </div>

            {/* Trend charts */}
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Daily Signups (14 days)</h3>
                {data?.trends?.signups?.length ? (
                  <div className="flex items-end gap-1.5 h-24">
                    {data.trends.signups.map((d: any, i: number) => {
                      const max = Math.max(...data.trends.signups.map((x: any) => x.count), 1);
                      const h = (d.count / max) * 100;
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1">
                          <span className="text-[10px] font-medium text-slate-700">{d.count}</span>
                          <div className="w-full bg-teal-100 rounded-t" style={{ height: `${Math.max(h, 4)}%` }} />
                          <span className="text-[8px] text-slate-500 -rotate-45 origin-left">{d.date?.slice(5)}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : <p className="text-sm text-slate-500 py-8 text-center">No data</p>}
              </div>
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">New Property Listings (14 days)</h3>
                {data?.trends?.propertyListings?.length ? (
                  <div className="flex items-end gap-1.5 h-24">
                    {data.trends.propertyListings.map((d: any, i: number) => {
                      const max = Math.max(...data.trends.propertyListings.map((x: any) => x.count), 1);
                      const h = (d.count / max) * 100;
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1">
                          <span className="text-[10px] font-medium text-slate-700">{d.count}</span>
                          <div className="w-full bg-blue-100 rounded-t" style={{ height: `${Math.max(h, 4)}%` }} />
                          <span className="text-[8px] text-slate-500 -rotate-45 origin-left">{d.date?.slice(5)}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : <p className="text-sm text-slate-500 py-8 text-center">No data</p>}
              </div>
            </div>

            {/* Quick actions grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {cards.map(c => {
                const Icon = c.icon;
                return (
                  <Link key={c.href} href={c.href} aria-label={`Go to ${c.label}`}
                    className="card p-4 hover:shadow-md hover:border-teal/30 hover:-translate-y-px transition-all duration-200"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{c.label}</p>
                        {c.count !== undefined && <p className="text-xs text-slate-500">{c.count.toLocaleString()} total</p>}
                        {c.badge && <p className="text-[10px] text-amber-600 font-medium">{c.badge}</p>}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Super Admin section */}
            {isSuperAdmin && (
              <div className="card p-5 border-2 border-amber-200 bg-amber-50/50">
                <div className="flex items-center gap-3 mb-4">
                  <Shield className="w-5 h-5 text-amber-600" />
                  <h3 className="font-semibold text-slate-900">Super Admin Controls</h3>
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <Link href="/dashboard/admin/users" aria-label="Role Management - Escalate or change user roles" className="flex items-center gap-2 p-3 rounded-lg bg-white border border-amber-100 hover:border-amber-300 transition-colors">
                    <UserCheck className="w-4 h-4 text-amber-600" />
                    <div><p className="text-sm font-medium text-slate-900">Role Management</p><p className="text-xs text-slate-500">Escalate or change user roles</p></div>
                  </Link>
                  <Link href="/dashboard/admin/agencies" aria-label="Create Agency - Provision new agencies" className="flex items-center gap-2 p-3 rounded-lg bg-white border border-amber-100 hover:border-amber-300 transition-colors">
                    <Building className="w-4 h-4 text-amber-600" />
                    <div><p className="text-sm font-medium text-slate-900">Create Agency</p><p className="text-xs text-slate-500">Provision new agencies</p></div>
                  </Link>
                  <Link href="/dashboard/admin/config" aria-label="Platform Config - System-wide settings" className="flex items-center gap-2 p-3 rounded-lg bg-white border border-amber-100 hover:border-amber-300 transition-colors">
                    <Settings className="w-4 h-4 text-amber-600" />
                    <div><p className="text-sm font-medium text-slate-900">Platform Config</p><p className="text-xs text-slate-500">System-wide settings</p></div>
                  </Link>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
