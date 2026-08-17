'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { Search, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Button } from '@/components/ui/index';
import { toast } from 'react-hot-toast';
import { getAdminModeration, moderateProperty } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';

export default function ModerationPage() {
  const user = useAuthStore(s => s.user);
  const qc = useQueryClient();
  const [filter, setFilter] = useState('pending');
  const { data, isLoading } = useQuery({ queryKey: ['admin-moderation', filter], queryFn: () => getAdminModeration({ status: filter }) });

  const moderateMut = useMutation({
    mutationFn: ({ id, action, reason }: any) => moderateProperty(id, action, reason),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-moderation'] }); toast.success('Moderation saved'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  return (
    <DashboardShell title="Content Moderation" subtitle="Review and moderate property listings">
      <div className="page-container space-y-4">
        <div className="flex items-center gap-2">
          {['pending', 'approved', 'rejected'].map(s => (
            <button key={s} onClick={() => setFilter(s)}
              className={`px-4 py-1.5 text-sm rounded-full font-medium transition-colors ${filter === s ? 'bg-teal text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >{s}</button>
          ))}
          <span className="text-xs text-slate-400 ml-auto">{data?.total ?? 0} items</span>
        </div>

        {isLoading ? <Spinner /> : (
          <div className="space-y-3">
            {data?.results?.map((item: any) => (
              <div key={item.id} className="card p-4 flex items-start gap-4">
                {item.images?.[0] && <Image src={item.images[0]} alt="" width={80} height={80} className="rounded-lg object-cover flex-shrink-0" unoptimized />}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-slate-900">{item.title}</h3>
                    {item.flags?.length > 0 && <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />}
                  </div>
                  <p className="text-sm text-slate-500 truncate">{item.description}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-slate-400">
                    <span>By {item.user?.name || item.user?.email}</span>
                    {item.price && <span>£{Number(item.price).toLocaleString()}</span>}
                    {item.flags?.length > 0 && <span className="text-amber-600 font-medium">{item.flags.length} flag(s)</span>}
                  </div>
                </div>
                {filter === 'pending' && (
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => moderateMut.mutate({ id: item.id, action: 'approve' })}
                      className="p-2 rounded-lg bg-green-50 text-green-600 hover:bg-green-100 transition-colors" title="Approve" aria-label={`Approve listing ${item.title}`}>
                      <CheckCircle className="w-5 h-5" />
                    </button>
                    <button onClick={() => { const r = prompt('Rejection reason (optional):'); moderateMut.mutate({ id: item.id, action: 'reject', reason: r || undefined }); }}
                      className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors" title="Reject" aria-label={`Reject listing ${item.title}`}>
                      <XCircle className="w-5 h-5" />
                    </button>
                  </div>
                )}
                {filter !== 'pending' && (
                  <span className={`text-xs font-medium px-2 py-1 rounded-full flex-shrink-0 self-center ${filter === 'approved' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                    {item.moderationStatus || filter}
                  </span>
                )}
              </div>
            ))}
            {(!data?.results || data.results.length === 0) && <p className="text-center text-slate-400 py-8">No {filter} items</p>}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
