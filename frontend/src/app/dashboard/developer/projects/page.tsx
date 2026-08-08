'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Building, MapPin, Calendar, Package, X, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState } from '@/components/ui/index';
import { listDeveloperProjects, createDeveloperProject, updateDeveloperProject } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import Link from 'next/link';

const STATUS_OPTIONS = ['planning','approved','under_construction','selling','sold_out','completed'];
const TYPE_OPTIONS   = ['residential','mixed_use','commercial','affordable','luxury','student'];

const BLANK = { name:'', type:'residential', status:'planning', city:'', country:'GB', description:'', totalUnits:0, currency:'GBP', completionDate:'', launchDate:'' };

export default function DeveloperProjectsPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [form,  setForm]  = useState({ ...BLANK });
  const [editId, setEditId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');

  const { data, isLoading } = useQuery({
    queryKey: ['dev-projects', statusFilter],
    queryFn: () => listDeveloperProjects({ status: statusFilter !== 'all' ? statusFilter : undefined, limit: 50 }),
    staleTime: 30_000,
  });
  const projects: any[] = data?.results ?? [];

  const create = useMutation({
    mutationFn: (dto: any) => createDeveloperProject(dto),
    onSuccess: () => { toast.success('Project created'); qc.invalidateQueries({ queryKey: ['dev-projects'] }); setModal(null); setForm({ ...BLANK }); },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Create failed'),
  });
  const update = useMutation({
    mutationFn: (dto: any) => updateDeveloperProject(editId!, dto),
    onSuccess: () => { toast.success('Project updated'); qc.invalidateQueries({ queryKey: ['dev-projects'] }); setModal(null); },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Update failed'),
  });

  const openEdit = (p: any) => {
    setEditId(p.id);
    setForm({ name: p.name, type: p.type, status: p.status, city: p.city ?? '', country: p.country ?? 'GB', description: p.description ?? '', totalUnits: p.totalUnits ?? 0, currency: p.currency ?? 'GBP', completionDate: p.completionDate?.slice(0,10) ?? '', launchDate: p.launchDate?.slice(0,10) ?? '' });
    setModal('edit');
  };

  const handleSubmit = () => {
    if (!form.name.trim()) { toast.error('Project name required'); return; }
    modal === 'create' ? create.mutate(form) : update.mutate(form);
  };

  const field = (key: keyof typeof BLANK, label: string, type = 'text', opts?: string[]) => (
    <div key={key}>
      <label className="label">{label}</label>
      {opts ? (
        <select className="select w-full" value={(form as any)[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}>
          {opts.map(o => <option key={o} value={o}>{o.replace(/_/g,' ').replace(/\b\w/g, c => c.toUpperCase())}</option>)}
        </select>
      ) : (
        <input type={type} className="input w-full" value={(form as any)[key] ?? ''}
          onChange={e => setForm(f => ({ ...f, [key]: type === 'number' ? parseInt(e.target.value) || 0 : e.target.value }))} />
      )}
    </div>
  );

  return (
    <DashboardShell title="Development Projects" subtitle="Manage your new-build portfolios">
      <div className="page-container max-w-5xl space-y-5">

        {/* Controls */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="tabs-scroll">
            {['all', ...STATUS_OPTIONS].map(s => (
              <button key={s} onClick={() => setStatusFilter(s)} className={statusFilter === s ? 'tab-scroll-active' : 'tab-scroll'}>
                {s === 'all' ? 'All' : s.replace(/_/g,' ')}
              </button>
            ))}
          </div>
          <button onClick={() => { setModal('create'); setForm({ ...BLANK }); }} className="btn-teal btn-sm gap-2">
            <Plus className="w-4 h-4" /> New Project
          </button>
        </div>

        {/* Project list */}
        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
        ) : projects.length === 0 ? (
          <EmptyState icon={<Building className="w-8 h-8" />} title="No projects"
            description="Create your first development project." />
        ) : (
          <div className="space-y-3">
            {projects.map(p => {
              const sold      = parseInt(p.soldUnits ?? 0);
              const total     = parseInt(p.totalUnits ?? 1);
              const avail     = parseInt(p.availableUnits ?? 0);
              const pct       = total > 0 ? Math.round((sold / total) * 100) : 0;
              const sym       = p.currency === 'NGN' ? '₦' : p.currency === 'GHS' ? '₵' : '£';
              return (
                <div key={p.id} className="card p-5">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <h3 className="font-bold text-slate-900">{p.name}</h3>
                        <Badge color={p.status === 'selling' ? 'green' : p.status === 'planning' ? 'blue' : p.status === 'under_construction' ? 'amber' : 'slate'}>
                          {p.status?.replace(/_/g,' ')}
                        </Badge>
                        <span className="text-xs text-slate-400 capitalize">{p.type?.replace(/_/g,' ')}</span>
                      </div>
                      {p.city && (
                        <p className="flex items-center gap-1 text-xs text-slate-500 mb-2">
                          <MapPin className="w-3 h-3" />{p.city}, {p.country}
                        </p>
                      )}
                      {total > 0 && (
                        <div className="mb-2 max-w-xs">
                          <div className="flex justify-between text-xs text-slate-500 mb-1">
                            <span>{sold}/{total} sold · {avail} available</span>
                            <span className="font-semibold">{pct}%</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-teal-500 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )}
                      <div className="flex items-center gap-4 flex-wrap">
                        {p.completionDate && (
                          <span className="flex items-center gap-1 text-xs text-slate-500">
                            <Calendar className="w-3 h-3" />Completion: {new Date(p.completionDate).toLocaleDateString('en-GB', { month:'short', year:'numeric' })}
                          </span>
                        )}
                        {p.minPrice && (
                          <span className="text-xs font-semibold text-teal-700">
                            From {sym}{Number(p.minPrice).toLocaleString()}
                            {p.maxPrice ? ` – ${sym}${Number(p.maxPrice).toLocaleString()}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Link href={`/dashboard/developer/units?project=${p.id}`} className="btn-secondary btn-sm gap-1">
                        <Package className="w-3.5 h-3.5" />Units
                      </Link>
                      <button onClick={() => openEdit(p)} className="btn-ghost btn-sm">Edit</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Create / Edit modal */}
        {modal && (
          <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setModal(null); }}>
            <div className="modal max-h-[90vh] overflow-y-auto">
              <div className="modal-drag-handle" />
              <div className="px-5 pb-6 space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-lg text-slate-900">{modal === 'create' ? 'New Project' : 'Edit Project'}</h3>
                  <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"><X className="w-4 h-4" /></button>
                </div>
                {field('name',           'Project name')}
                {field('type',           'Type',         'select', TYPE_OPTIONS)}
                {field('status',         'Status',       'select', STATUS_OPTIONS)}
                {field('city',           'City')}
                {field('country',        'Country')}
                {field('totalUnits',     'Total units',  'number')}
                {field('currency',       'Currency',     'select', ['GBP','NGN','GHS','KES','ZAR','AED'])}
                {field('completionDate', 'Completion date', 'date')}
                {field('launchDate',     'Launch date',    'date')}
                <div>
                  <label className="label">Description</label>
                  <textarea className="input w-full min-h-[80px] resize-none" value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
                </div>
                <button onClick={handleSubmit} disabled={create.isPending || update.isPending} className="btn-teal w-full gap-2">
                  {(create.isPending || update.isPending) ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : modal === 'create' ? 'Create Project' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
