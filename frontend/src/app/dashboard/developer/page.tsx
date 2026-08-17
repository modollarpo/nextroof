'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Building, Plus, TrendingUp, Users, Package, BarChart3, PoundSterling } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import Link from 'next/link';
import { useAuthStore } from '@/stores/auth.store';

const STAGE_COLORS: Record<string, string> = {
  enquiry: 'badge-blue', reservation: 'badge-amber', deposit: 'badge-purple',
  exchange: 'badge-teal', legal: 'badge-slate', completion: 'badge-green',
};

const UNIT_STATUS_COLORS: Record<string, string> = {
  available: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  reserved:  'bg-amber-100 text-amber-700 border-amber-200',
  sold:      'bg-red-100 text-red-600 border-red-200',
};

export default function DeveloperPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const user = useAuthStore(s => s.user);
  const [view, setView] = useState<'projects' | 'pipeline'>('projects');

  const { data: projectsData, isLoading, error } = useQuery({
    queryKey: ['dev-projects'],
    queryFn: () => api.get('/developer/projects?limit=20').then(r => r.data),
    staleTime: 60_000,
  });

  const projects: any[] = projectsData?.results ?? [];

  const { data: pipeline } = useQuery({
    queryKey: ['dev-pipeline'],
    queryFn: () => api.get('/developer/pipeline').then(r => r.data),
    staleTime: 60_000,
    enabled: view === 'pipeline',
  });
  const pipelineItems: any[] = Array.isArray(pipeline) ? pipeline : [];

  if (error) return <DashboardShell title="Developer" subtitle="Manage projects, units and sales pipeline"><div className="page-container max-w-6xl"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(error as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  // Summary stats
  const totalUnits     = projects.reduce((s, p) => s + parseInt(p.totalUnits ?? 0), 0);
  const soldUnits      = projects.reduce((s, p) => s + parseInt(p.soldUnits ?? 0), 0);
  const availableUnits = projects.reduce((s, p) => s + parseInt(p.availableUnits ?? 0), 0);
  const revenue        = projects.reduce((s, p) => s + parseFloat(p.revenueCollected ?? 0), 0);

  if (user?.role !== 'developer') return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  return (
    <DashboardShell title="Developer" subtitle="Manage projects, units and sales pipeline">
      <div className="page-container max-w-6xl space-y-6">

        {/* Stats strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active Projects', value: projects.filter(p => p.status === 'active' || p.status === 'selling').length, icon: Building, color: 'text-teal-600', bg: 'bg-teal-50' },
            { label: 'Total Units',     value: totalUnits,    icon: Package,   color: 'text-blue-600',   bg: 'bg-blue-50'  },
            { label: 'Units Sold',      value: soldUnits,     icon: TrendingUp, color: 'text-green-600', bg: 'bg-green-50' },
            { label: 'Revenue Collected', value: `£${revenue.toLocaleString()}`, icon: PoundSterling, color: 'text-amber-600',  bg: 'bg-amber-50' },
          ].map(stat => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="card p-4 flex items-center gap-4">
                <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
                  <p className="text-xs text-slate-500">{stat.label}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* View toggle + actions */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="tabs">
            {(['projects', 'pipeline'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={v === view ? 'tab-scroll-active' : 'tab-scroll'}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Link href="/dashboard/developer/projects" className="btn-secondary btn-sm gap-2">
              <BarChart3 className="w-4 h-4" /> All Projects
            </Link>
            <Link href="/dashboard/developer/projects?new=1" className="btn-teal btn-sm gap-2">
              <Plus className="w-4 h-4" /> New Project
            </Link>
          </div>
        </div>

        {/* Projects view */}
        {view === 'projects' && (
          <>
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}
              </div>
            ) : projects.length === 0 ? (
              <EmptyState icon={<Building className="w-8 h-8" />} title="No projects yet"
                description="Create your first development project to start managing units and sales."
                action={{ label: 'Create Project', onClick: () => router.push('/dashboard/developer/projects?new=1') }} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projects.map(p => {
                  const sold      = parseInt(p.soldUnits ?? 0);
                  const total     = parseInt(p.totalUnits ?? 1);
                  const pct       = Math.round((sold / total) * 100);
                  const sym       = p.currency === 'NGN' ? '₦' : p.currency === 'GHS' ? '₵' : '£';
                  return (
                    <Link key={p.id} href={`/dashboard/developer/units?project=${p.id}`}>
                      <div className="card p-5 cursor-pointer hover:shadow-md transition-all">
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div>
                            <h3 className="font-bold text-slate-900">{p.name}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">{p.city} · {p.type}</p>
                          </div>
                          <Badge color={p.status === 'selling' ? 'green' : p.status === 'planning' ? 'blue' : 'slate'}>
                            {p.status}
                          </Badge>
                        </div>
                        {/* Sell-through bar */}
                        <div className="mb-3">
                          <div className="flex justify-between text-xs text-slate-500 mb-1">
                            <span>{sold} sold of {total} units</span>
                            <span className="font-semibold text-slate-700">{pct}%</span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-teal-500 to-teal-400 rounded-full transition-all"
                              style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-500">
                            {p.availableUnits ?? 0} available · {p.reservedUnits ?? 0} reserved
                          </span>
                          {p.revenueCollected > 0 && (
                            <span className="font-bold text-green-600">
                              {sym}{parseFloat(p.revenueCollected).toLocaleString()} collected
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Pipeline view */}
        {view === 'pipeline' && (
          <div className="overflow-x-auto">
            {['enquiry','reservation','deposit','exchange','legal','completion'].map(stage => {
              const stageItems = pipelineItems.filter(i => i.stage === stage);
              return (
                <div key={stage} className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`badge ${STAGE_COLORS[stage] ?? 'badge-slate'}`}>{stage}</span>
                    <span className="text-xs text-slate-400">{stageItems.length} unit{stageItems.length !== 1 ? 's' : ''}</span>
                  </div>
                  {stageItems.length === 0 ? (
                    <p className="text-xs text-slate-400 pl-2">None</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {stageItems.map(item => (
                        <div key={item.id} className="card p-3">
                          <p className="font-semibold text-sm text-slate-900">Unit {item.unitNumber}</p>
                          <p className="text-xs text-slate-500 mt-0.5">Floor {item.floor} · {item.bedrooms} bed</p>
                          <p className="text-sm font-bold text-teal-700 mt-1">
                            £{Number(item.price).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

      </div>
    </DashboardShell>
  );
}
