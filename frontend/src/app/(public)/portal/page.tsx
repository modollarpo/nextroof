'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Home, DollarSign, Wrench, FileText, Plus, ArrowRight,
  TrendingUp, CheckCircle, Calendar, ChevronRight,
  Building2, Wallet, Shield,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getMyProperties, getMyTenancies, getMaintenanceStats, getMyMaintenanceRequests } from '@/lib/api/index';
import { Spinner, Badge, EmptyState } from '@/components/ui/index';
import { useAuthStore } from '@/stores/auth.store';
import { useRouter } from 'next/navigation';
import { useSeo } from '@/lib/use-seo';

export default function SelfServePortalPage() {
  useSeo({
    title: 'Tenant & Landlord Portal — Manage Tenancy Online',
    description: 'Access your tenant or landlord portal to manage tenancies, pay or collect rent online, and track maintenance requests on NextRoof.',
    path: '/portal',
    focusKeyphrase: 'tenant landlord portal',
    keywords: ['tenant portal', 'landlord portal', 'manage tenancy', 'pay rent online', 'rent payments', 'maintenance requests', 'property management portal'],
  });

  const user = useAuthStore(s => s.user);
  const router = useRouter();
  const [activeRole, setActiveRole] = useState<'landlord' | 'tenant'>('landlord');

  // Landlord data
  const { data: properties, isLoading: loadingProperties } = useQuery({
    queryKey: ['my-properties'],
    queryFn: getMyProperties,
    enabled: !!user && activeRole === 'landlord',
  });

  // Tenant data
  const { data: tenancies, isLoading: loadingTenancies } = useQuery({
    queryKey: ['my-tenancies'],
    queryFn: getMyTenancies,
    enabled: !!user && activeRole === 'tenant',
  });

  // Landlord rent figures from their own tenancies + rent schedules
  const { data: landlordRent, isLoading: loadingRent } = useQuery({
    queryKey: ['my-landlord-rent'],
    queryFn: async () => {
      const mine = await getMyTenancies();
      const list = Array.isArray(mine) ? mine : [];
      const { getRentSchedule } = await import('@/lib/api/index');
      const entries = (await Promise.all(list.map(async (t: any) => {
        try { return await getRentSchedule(t.id); } catch { return []; }
      }))).flat();
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const collected = entries.filter((e: any) => e.status === 'paid' && e.paidAt && new Date(e.paidAt) >= monthStart)
        .reduce((s: number, e: any) => s + Number(e.amount ?? 0), 0);
      const pending = entries.filter((e: any) => e.status === 'pending' && new Date(e.dueDate) >= now)
        .reduce((s: number, e: any) => s + Number(e.amount ?? 0), 0);
      const overdue = entries.filter((e: any) => e.status === 'late' || (e.status === 'pending' && new Date(e.dueDate) < now))
        .reduce((s: number, e: any) => s + Number(e.amount ?? 0), 0);
      return { collected, pending, overdue };
    },
    enabled: !!user && activeRole === 'landlord',
  });

  const { data: maintenanceStats } = useQuery({
    queryKey: ['maintenance-stats'],
    queryFn: getMaintenanceStats,
    enabled: !!user,
  });

  const { data: tenantMaintenance } = useQuery({
    queryKey: ['my-maintenance'],
    queryFn: getMyMaintenanceRequests,
    enabled: !!user && activeRole === 'tenant',
  });

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <EmptyState
          icon={<Building2 className="w-6 h-6" />}
          title="Sign in to your portal"
          description="Access your properties, payments, and maintenance as a landlord or tenant."
          action={{ label: 'Sign In', onClick: () => router.push('/login') }}
        />
      </div>
    );
  }

  const propertyList = (properties as any) ?? [];
  const tenancyList = (tenancies as any) ?? [];
  const stats = (maintenanceStats as any) ?? {};

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-1">My Portal</h1>
        <p className="text-sm text-slate-500">Manage your properties, payments, and maintenance</p>
      </div>

      {/* Role toggle */}
      <div className="mb-8 flex gap-2 p-1 bg-slate-100 rounded-xl w-fit">
        <button
          onClick={() => setActiveRole('landlord')}
          className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeRole === 'landlord' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Building2 className="w-4 h-4 inline mr-1.5" />
          Landlord
        </button>
        <button
          onClick={() => setActiveRole('tenant')}
          className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeRole === 'tenant' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Home className="w-4 h-4 inline mr-1.5" />
          Tenant
        </button>
      </div>

      {/* Landlord Portal */}
      {activeRole === 'landlord' && (
        <div className="space-y-6">
          {/* Stats cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { icon: Home, label: 'Properties', value: propertyList.length, color: 'bg-teal-50 text-teal-600' },
              { icon: DollarSign, label: 'Monthly Revenue', value: `£${propertyList.reduce((s: number, p: any) => s + (Number(p.rent) || 0), 0).toLocaleString()}`, color: 'bg-green-50 text-green-600' },
              { icon: Wrench, label: 'Open Issues', value: stats.openIssues ?? 0, color: 'bg-amber-50 text-amber-600' },
              { icon: CheckCircle, label: 'Occupancy', value: `${propertyList.length > 0 ? Math.round((propertyList.filter((p: any) => p.status === 'let_agreed' || p.status === 'occupied').length / propertyList.length) * 100) : 0}%`, color: 'bg-blue-50 text-blue-600' },
            ].map(({ icon: Icon, label, value, color }) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center mb-3`}>
                  <Icon className="w-5 h-5" />
                </div>
                <p className="text-2xl font-bold text-slate-900">{value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{label}</p>
              </div>
            ))}
          </div>

          {/* Quick actions */}
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { icon: Plus, label: 'List a Property', desc: 'Add a new property to your portfolio', href: '/dashboard/properties/new', color: 'bg-teal-50 text-teal-600' },
              { icon: FileText, label: 'Documents', desc: 'View agreements, certificates, and reports', href: '/dashboard/documents', color: 'bg-blue-50 text-blue-600' },
              { icon: TrendingUp, label: 'Valuations', desc: 'Get AI-powered property valuations', href: '/dashboard/valuation', color: 'bg-purple-50 text-purple-600' },
            ].map(({ icon: Icon, label, desc, href, color }) => (
              <Link key={label} href={href} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow group">
                <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center mb-3`}>
                  <Icon className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-slate-900 mb-1">{label}</p>
                <p className="text-xs text-slate-500">{desc}</p>
                <ArrowRight className="w-4 h-4 text-slate-500 mt-2 group-hover:text-teal-600 transition-colors" />
              </Link>
            ))}
          </div>

          {/* Property portfolio */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">My Portfolio</h2>
              <Link href="/dashboard/properties" className="text-sm text-teal-600 font-semibold hover:underline">View all</Link>
            </div>
            {loadingProperties ? (
              <div className="p-12 text-center"><Spinner /></div>
            ) : propertyList.length === 0 ? (
              <div className="p-12 text-center">
                <Home className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-900 mb-1">No properties yet</p>
                <p className="text-xs text-slate-500 mb-3">List your first property to start managing it on NextRoof</p>
                <Link href="/dashboard/properties/new" className="btn btn-primary btn-sm">
                  <Plus className="w-4 h-4 mr-1" /> List Property
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {propertyList.slice(0, 5).map((p: any) => (
                  <Link key={p.id} href={`/dashboard/properties/${p.id}`} className="flex items-center gap-4 p-4 hover:bg-slate-50 transition-colors">
                    <div className="w-16 h-12 rounded-xl bg-slate-100 overflow-hidden shrink-0 relative">
                      {p.thumbnailUrl ? <Image src={p.thumbnailUrl} alt="" fill className="object-cover" sizes="64px" unoptimized /> : <Home className="w-5 h-5 text-slate-300 m-auto mt-3" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{p.addressLine1 ?? `${p.bedrooms}bed in ${p.city}`}</p>
                      <p className="text-xs text-slate-500">{p.bedrooms} bed · {p.bathrooms} bath · {p.postcode}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-slate-900">£{Number(p.price).toLocaleString()}</p>
                      <Badge color={p.status === 'published' ? 'green' : 'slate'} className="capitalize">{p.status}</Badge>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Rent collection summary */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-teal-600" /> Rent Collection
            </h2>
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-green-50 border border-green-200">
                <p className="text-xs text-green-600 font-semibold mb-1">Collected This Month</p>
                <p className="text-xl font-bold text-green-800">£{loadingRent ? '—' : (landlordRent?.collected ?? 0).toLocaleString()}</p>
              </div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-xs text-amber-600 font-semibold mb-1">Pending</p>
                <p className="text-xl font-bold text-amber-800">£{loadingRent ? '—' : (landlordRent?.pending ?? 0).toLocaleString()}</p>
              </div>
              <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                <p className="text-xs text-red-600 font-semibold mb-1">Overdue</p>
                <p className="text-xl font-bold text-red-800">£{loadingRent ? '—' : (landlordRent?.overdue ?? 0).toLocaleString()}</p>
              </div>
            </div>
            <Link href="/dashboard/wallet" className="btn btn-secondary btn-sm mt-4 gap-1.5">
              <Wallet className="w-4 h-4" /> View Payment Dashboard
            </Link>
          </div>
        </div>
      )}

      {/* Tenant Portal */}
      {activeRole === 'tenant' && (
        <div className="space-y-6">
          {/* Active tenancy */}
          {loadingTenancies ? (
            <div className="p-12 text-center"><Spinner /></div>
          ) : tenancyList.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
              <Home className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h2 className="text-lg font-bold text-slate-900 mb-2">No active tenancy</h2>
              <p className="text-sm text-slate-500 mb-4">Search for your next home or ask your landlord to invite you to NextRoof.</p>
              <Link href="/rent" className="btn btn-primary btn-sm gap-1.5">
                <Search className="w-4 h-4" /> Find a Rental
              </Link>
            </div>
          ) : (
            tenancyList.map((t: any) => (
              <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{t.property?.addressLine1 ?? 'My Property'}</h2>
                    <p className="text-xs text-slate-500">{t.property?.city}, {t.property?.postcode}</p>
                  </div>
                  <Badge color="green">Active</Badge>
                </div>

                {/* Quick actions for tenant */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { icon: DollarSign, label: 'Pay Rent', href: '/dashboard/wallet', color: 'bg-green-50 text-green-600' },
                    { icon: Wrench, label: 'Report Issue', href: '/dashboard/maintenance?new=1', color: 'bg-amber-50 text-amber-600' },
                    { icon: FileText, label: 'Agreement', href: '/dashboard/documents', color: 'bg-blue-50 text-blue-600' },
                    { icon: Calendar, label: 'Inspections', href: '/dashboard/inspections', color: 'bg-purple-50 text-purple-600' },
                  ].map(({ icon: Icon, label, href, color }) => (
                    <Link key={label} href={href} className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors text-center">
                      <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center mx-auto mb-2`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <p className="text-xs font-semibold text-slate-900">{label}</p>
                    </Link>
                  ))}
                </div>

                {/* Rent info */}
                <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">Monthly Rent</p>
                    <p className="text-sm font-bold text-slate-900">£{Number(t.rentAmount ?? 0).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">Next Payment</p>
                    <p className="text-sm font-bold text-slate-900">{new Date(t.nextPaymentDate ?? Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">Tenancy Start</p>
                    <p className="text-sm font-bold text-slate-900">{new Date(t.startDate ?? Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">End Date</p>
                    <p className="text-sm font-bold text-slate-900">{t.endDate ? new Date(t.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Periodic'}</p>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Maintenance issues */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wrench className="w-5 h-5 text-amber-600" /> My Maintenance Issues
              </h2>
              <Link href="/dashboard/maintenance?new=1" className="btn btn-primary btn-sm gap-1">
                <Plus className="w-4 h-4" /> Report Issue
              </Link>
            </div>
            {Array.isArray(tenantMaintenance) && tenantMaintenance.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {tenantMaintenance.slice(0, 5).map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{m.title}</p>
                      <p className="text-xs text-slate-500">{m.category} · {new Date(m.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                    </div>
                    <Badge color={m.status === 'open' || m.status === 'in_progress' ? 'amber' : m.status === 'completed' ? 'green' : 'slate'} className="capitalize">
                      {m.status?.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 text-center text-sm text-slate-500">
                <p>No maintenance requests yet.</p>
                <Link href="/dashboard/maintenance" className="text-teal-600 font-semibold hover:underline mt-1 inline-block">View maintenance history</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Search({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
    </svg>
  );
}
