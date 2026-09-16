'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { Grid, List, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  available: { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Available' },
  reserved:  { bg: 'bg-amber-100',   text: 'text-amber-700',   label: 'Reserved'  },
  sold:      { bg: 'bg-red-100',     text: 'text-red-600',     label: 'Sold'      },
};

export default function DeveloperUnitsPage() {
  const params     = useSearchParams();
  const projectId  = params.get('project');
  const qc         = useQueryClient();
  const [viewMode, setViewMode]     = useState<'grid' | 'list'>('grid');
  const [selected, setSelected]     = useState<any>(null);
  const [filter,   setFilter]       = useState('all');

  const { data: units, isLoading } = useQuery({
    queryKey: ['dev-units', projectId],
    queryFn: () => api.get(`/developer/projects/${projectId}/units`).then(r => r.data),
    enabled: !!projectId,
    staleTime: 30_000,
  });
  const allUnits: any[] = Array.isArray(units) ? units : [];
  const filtered = filter === 'all' ? allUnits : allUnits.filter(u => u.status === filter);

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/developer/units/${id}/status`, { status }),
    onSuccess: () => { toast.success('Unit status updated'); qc.invalidateQueries({ queryKey: ['dev-units', projectId] }); setSelected(null); },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Update failed'),
  });

  const sym = allUnits[0]?.currency === 'NGN' ? '₦' : allUnits[0]?.currency === 'GHS' ? '₵' : '£';
  const totalValue = allUnits.reduce((s, u) => s + Number(u.price), 0);
  const soldValue  = allUnits.filter(u => u.status === 'sold').reduce((s, u) => s + Number(u.price), 0);

  if (!projectId) return (
    <DashboardShell title="Units" subtitle="Select a project to view units">
      <div className="page-container"><p className="text-slate-500">No project selected. Go to <a href="/dashboard/developer" className="text-teal-600 font-semibold">Developer Dashboard</a> and select a project.</p></div>
    </DashboardShell>
  );

  return (
    <DashboardShell title="Unit Inventory" subtitle="Manage unit status, reservations and sales">
      <div className="page-container max-w-6xl space-y-5">

        {/* Summary bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(['available','reserved','sold','all'] as const).map(s => {
            const count = s === 'all' ? allUnits.length : allUnits.filter(u => u.status === s).length;
            const style = STATUS_STYLE[s] ?? { bg:'bg-slate-100', text:'text-slate-600', label:'All' };
            return (
              <button key={s} onClick={() => setFilter(s)}
                className={`card p-3 text-left transition-all ${filter === s ? 'ring-2 ring-teal-500' : ''}`}>
                <p className={`text-xl font-bold ${style.text}`}>{count}</p>
                <p className="text-xs text-slate-500 capitalize">{style.label || s}</p>
              </button>
            );
          })}
        </div>

        {/* Revenue bar */}
        <div className="card p-4 flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Revenue collected</p>
            <p className="text-xl font-bold text-green-600">{sym}{soldValue.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Pipeline value</p>
            <p className="text-xl font-bold text-slate-900">{sym}{(totalValue - soldValue).toLocaleString()}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setViewMode('grid')} className={`p-2 rounded-lg ${viewMode === 'grid' ? 'bg-teal-100 text-teal-700' : 'text-slate-500 hover:bg-slate-100'}`}>
              <Grid className="w-4 h-4" />
            </button>
            <button onClick={() => setViewMode('list')} className={`p-2 rounded-lg ${viewMode === 'list' ? 'bg-teal-100 text-teal-700' : 'text-slate-500 hover:bg-slate-100'}`}>
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Grid / list */}
        {isLoading ? (
          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">
            {[...Array(24)].map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">
            {filtered.map(unit => {
              const s = STATUS_STYLE[unit.status] ?? STATUS_STYLE.available;
              return (
                <button key={unit.id} onClick={() => setSelected(unit)}
                  className={`${s.bg} ${s.text} rounded-xl p-2 text-center border-2 ${unit.status === 'available' ? 'border-emerald-200' : unit.status === 'reserved' ? 'border-amber-200' : 'border-red-200'} hover:opacity-80 transition-opacity press-scale`}>
                  <p className="font-bold text-sm">{unit.unitNumber}</p>
                  <p className="text-[10px] opacity-70">F{unit.floor ?? '—'} · {unit.bedrooms}b</p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead><tr><th>Unit</th><th>Floor</th><th>Beds</th><th>Area</th><th>Price</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {filtered.map(unit => {
                  const s = STATUS_STYLE[unit.status];
                  return (
                    <tr key={unit.id}>
                      <td className="font-semibold">{unit.unitNumber}</td>
                      <td>{unit.floor ?? '—'}</td>
                      <td>{unit.bedrooms}</td>
                      <td>{unit.floorAreaSqm ? `${unit.floorAreaSqm}m²` : '—'}</td>
                      <td className="font-semibold">{sym}{Number(unit.price).toLocaleString()}</td>
                      <td><span className={`badge ${s.bg} ${s.text} text-xs`}>{s.label}</span></td>
                      <td><button onClick={() => setSelected(unit)} className="btn-ghost btn-sm">Manage</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Unit detail modal */}
        {selected && (
          <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setSelected(null); }}>
            <div className="modal">
              <div className="modal-drag-handle" />
              <div className="px-5 pb-6">
                <h3 className="font-bold text-lg text-slate-900 mb-1">Unit {selected.unitNumber}</h3>
                <p className="text-sm text-slate-500 mb-4">Floor {selected.floor ?? '—'} · {selected.bedrooms} bed · {selected.floorAreaSqm ? `${selected.floorAreaSqm}m²` : ''}</p>
                <p className="text-2xl font-bold text-slate-900 mb-4">{sym}{Number(selected.price).toLocaleString()}</p>
                <div className="grid grid-cols-2 gap-2">
                  {selected.status === 'available' && (
                    <button onClick={() => updateStatus.mutate({ id: selected.id, status: 'reserved' })}
                      disabled={updateStatus.isPending} className="btn-teal gap-2">
                      {updateStatus.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Mark Reserved
                    </button>
                  )}
                  {selected.status === 'reserved' && (
                    <>
                      <button onClick={() => updateStatus.mutate({ id: selected.id, status: 'sold' })}
                        disabled={updateStatus.isPending} className="btn-primary gap-2">Mark Sold</button>
                      <button onClick={() => updateStatus.mutate({ id: selected.id, status: 'available' })}
                        disabled={updateStatus.isPending} className="btn-secondary">Cancel Reservation</button>
                    </>
                  )}
                  <button onClick={() => setSelected(null)} className="btn-secondary">Close</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
