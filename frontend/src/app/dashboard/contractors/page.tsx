'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Star, MapPin, CheckCircle, Plus } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState, Tabs, PageHeader } from '@/components/ui/index';
import { getJobs, getNearbyContractors } from '@/lib/api/index';

export default function ContractorsPage() {
  const [tab, setTab] = useState('jobs');

  const { data: jobs, isLoading: jobsLoading, error: jobsError } = useQuery({
    queryKey: ['jobs'],
    queryFn: getJobs,
    enabled: tab === 'jobs',
  });

  const { data: contractors, isLoading: conLoading } = useQuery({
    queryKey: ['contractors'],
    queryFn: () => getNearbyContractors(51.5, -0.1, 20),
    enabled: tab === 'contractors',
  });

  if (jobsError) return <DashboardShell title="Contractors & Jobs"><div className="page-container"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(jobsError as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  const urgencyColor: Record<string,any> = { emergency:'red', urgent:'amber', routine:'green' };
  const jobStatusColor: Record<string,any> = { created:'slate', assigned:'blue', accepted:'blue', in_progress:'purple', completed:'amber', verified:'green', paid:'green' };

  return (
    <DashboardShell title="Contractors & Jobs">
      <div className="page-container">
        <PageHeader actions={<Link href="/dashboard/maintenance?new=1" className="btn-primary"><Plus className="w-4 h-4" />New Job</Link>} />
        <Tabs tabs={[{ key:'jobs', label:'Jobs' }, { key:'contractors', label:'Contractors' }]} active={tab} onChange={setTab} />
        {tab === 'jobs' && (
          <div className="table-container">
            <table className="table">
              <thead><tr><th>Job</th><th>Property</th><th>Urgency</th><th>Contractor</th><th>Cost</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {jobsLoading ? [...Array(3)].map((_,i) => <tr key={i}><td colSpan={7}><div className="skeleton h-10 rounded m-1"/></td></tr>) :
                 (jobs?.results ?? []).length ? (jobs.results ?? []).map((j: any) => (
                  <tr key={j.id}>
                    <td><p className="font-medium">{j.title}</p><p className="text-xs text-slate-500 capitalize">{j.category}</p></td>
                    <td className="text-sm text-slate-600">{j.property?.addressLine1 ?? '—'}</td>
                    <td><Badge color={urgencyColor[j.urgency] ?? 'slate'}>{j.urgency}</Badge></td>
                    <td className="text-sm">{j.contractor?.businessName ?? <span className="text-slate-400">Unassigned</span>}</td>
                    <td className="tabular-nums text-sm">{j.actualCost ? `${j.currency} ${Number(j.actualCost).toLocaleString()}` : '—'}</td>
                    <td><Badge color={jobStatusColor[j.status] ?? 'slate'}>{j.status.replace(/_/g,' ')}</Badge></td>
                    <td><Link href="/dashboard/maintenance" className="btn-ghost btn-sm">View</Link></td>
                  </tr>
                )) : <tr><td colSpan={7}><EmptyState title="No jobs yet" /></td></tr>}
              </tbody>
            </table>
          </div>
        )}
        {tab === 'contractors' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {conLoading ? [...Array(6)].map((_,i) => <div key={i} className="skeleton h-40 rounded-xl"/>) :
             (contractors?.results ?? []).map((c: any) => (
              <div key={c.id} className="card p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-semibold text-slate-900">{c.businessName}</p>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3"/>{c.city}</p>
                  </div>
                  {c.status === 'verified' && <CheckCircle className="w-5 h-5 text-green-500 shrink-0"/>}
                </div>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {(c.trades ?? []).slice(0,3).map((t: string) => <Badge key={t} color="blue">{t}</Badge>)}
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1 text-amber-500"><Star className="w-4 h-4 fill-current"/>{c.rating?.toFixed(1) ?? '—'} <span className="text-slate-400">({c.ratingCount})</span></span>
                  {c.hourlyRate && <span className="text-slate-600">{c.currency} {c.hourlyRate}/hr</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
