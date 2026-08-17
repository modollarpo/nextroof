'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { DashboardShell } from '@/components/layout/Sidebar';
import { PageHeader, QueryBoundary, DataTable, Badge } from '@/components/ui/index';

import { useAuthStore } from '@/stores/auth.store';
import { getTenancies, getMyTenancies } from '@/lib/api/index';

export default function TenanciesPage() {
  const user = useAuthStore(s => s.user);
  const isAgency = ['agent', 'property_manager', 'admin', 'super_admin'].includes(user?.role ?? '');
  const query = useQuery({
    queryKey: ['tenancies', user?.role],
    queryFn: () => (isAgency ? getTenancies() : getMyTenancies()),
  });

  const columns = [
    {
      key: 'property',
      header: 'Property',
      render: (t: any) => (
        <>
          <p className="font-medium text-[rgb(var(--text-primary))]">{t.property?.addressLine1 || 'Unknown'}</p>
          <p className="text-xs text-[rgb(var(--text-secondary))]">{t.property?.city || '-'}</p>
        </>
      ),
    },
    {
      key: 'tenants',
      header: 'Tenant(s)',
      render: (t: any) => <span className="text-[rgb(var(--text-secondary))]">{t.tenants?.length ?? 0} tenant(s)</span>,
    },
    {
      key: 'rent',
      header: 'Rent',
      render: (t: any) => <span className="font-medium tabular-nums">{t.currency} {Number(t.monthlyRent).toLocaleString()}/mo</span>,
    },
    {
      key: 'start',
      header: 'Start',
      render: (t: any) => <span className="text-[rgb(var(--text-secondary))]">{t.startDate ? new Date(t.startDate).toLocaleDateString('en-GB') : '-'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t: any) => {
        const statusMap: Record<string, any> = { active: 'green', pending: 'blue', ended: 'slate', eviction: 'red' };
        return <Badge color={statusMap[t.status] ?? 'slate'}>{t.status}</Badge>;
      },
    },
    {
      key: 'actions',
      header: '',
      render: (t: any) => <Link href={`/dashboard/tenancies/${t.id}`} className="btn-ghost btn-sm">View</Link>,
    },
  ];

  return (
    <DashboardShell title="Tenancies">
      <div className="page-container">
        <PageHeader 
          subtitle="Manage your tenancies"
          actions={['agent','admin','super_admin'].includes(user?.role ?? '') ? <Link href="/dashboard/tenancies/new" className="btn-primary">+ New Tenancy</Link> : undefined} 
        />

        <QueryBoundary
          query={query}
          isEmpty={(data: any) => !(data?.results || data)?.length}
          emptyFallback={
            <div className="text-center text-[rgb(var(--text-faint))] py-12 bg-white rounded-xl border border-slate-200">
              No tenancies found
            </div>
          }
        >
          {(data: any) => (
            <DataTable
              columns={columns}
              data={data?.results ?? data ?? []}
              keyExtractor={(item) => item.id}
            />
          )}
        </QueryBoundary>
      </div>
    </DashboardShell>
  );
}

