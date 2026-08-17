'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { FileText, Download } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState, Pagination, PageHeader } from '@/components/ui/index';
import { getContracts } from '@/lib/api/index';
import { useState } from 'react';

const statusColor: Record<string,any> = { draft:'slate', pending_signatures:'amber', executed:'green', void:'red' };

export default function ContractsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useQuery({
    queryKey: ['contracts', page],
    queryFn: () => getContracts({ page }),
  });

  if (error) return <DashboardShell title="Contracts"><div className="page-container"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(error as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  const contracts = data?.results ?? [];

  return (
    <DashboardShell title="Contracts">
      <div className="page-container">
        <PageHeader subtitle={`${data?.total ?? 0} contracts`} actions={<Link href="/dashboard/contracts/new" className="btn-primary"><FileText className="w-4 h-4" />New Contract</Link>} />
        <div className="table-container">
          <table className="table">
            <thead><tr><th>Type</th><th>Parties</th><th>Region</th><th>Status</th><th>Created</th><th></th></tr></thead>
            <tbody>
              {isLoading ? [...Array(4)].map((_,i) => <tr key={i}><td colSpan={6}><div className="skeleton h-10 rounded m-1"/></td></tr>) :
               contracts.length ? contracts.map((c: any) => (
                <tr key={c.id}>
                   <td><div className="flex items-center gap-2"><FileText className="w-4 h-4 text-blue-500"/><span className="font-medium uppercase text-xs">{c.type}</span></div></td>
                   <td>{c.parties?.length ?? 0} parties</td>
                   <td><Badge color="blue">{c.region}</Badge></td>
                  <td><Badge color={statusColor[c.status] ?? 'slate'}>{c.status.replace(/_/g,' ')}</Badge></td>
                  <td className="text-slate-500 text-sm">{new Date(c.createdAt).toLocaleDateString('en-GB')}</td>
                  <td>
                    <div className="flex gap-2">
                      <Link href={`/dashboard/contracts/${c.id}`} className="btn-ghost btn-sm">View</Link>
                      {c.documentUrl && <a href={c.documentUrl} target="_blank" className="btn-ghost btn-sm"><Download className="w-3.5 h-3.5"/></a>}
                    </div>
                  </td>
                </tr>
              )) : <tr><td colSpan={6}><EmptyState title="No contracts yet" description="Create your first contract to get started" /></td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={page} total={data?.total ?? 0} limit={20} onPageChange={setPage} />
      </div>
    </DashboardShell>
  );
}
