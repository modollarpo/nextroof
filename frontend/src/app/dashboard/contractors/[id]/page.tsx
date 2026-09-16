'use client';

import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Phone, Mail, Star, Wrench, MapPin, Shield, Briefcase, Clock, CheckCircle } from 'lucide-react';
import { api } from '@/lib/api/index';
import { getMaintenanceRequests } from '@/lib/api/index';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Alert, EmptyState, Modal, Badge, Button } from '@/components/ui/index';
import { toast } from 'react-hot-toast';
import { useAuthStore } from '@/stores/auth.store';

const STATUS_BADGE: Record<string, string> = {
  open:         'badge-amber',
  in_progress:  'badge-blue',
  completed:    'badge-green',
  cancelled:    'badge-red',
};

const URGENCY_BADGE: Record<string, string> = {
  emergency:  'badge-red',
  high:       'badge-amber',
  medium:     'badge-blue',
  standard:   'badge-slate',
  low:        'badge-slate',
};

export default function ContractorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const user = useAuthStore(s => s.user);
  const isAgentOrAdmin = ['agent','property_manager','admin','super_admin'].includes(user?.role ?? '');
  const [assignOpen, setAssignOpen] = useState(false);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDesc, setJobDesc] = useState('');

  const { data: contractor, isLoading, error } = useQuery({
    queryKey: ['contractor', id],
    queryFn: async () => { const r = await api.get(`/contractors/${id}`); return r.data; },
  });

  const { data: jobsData } = useQuery({
    queryKey: ['contractor-jobs', id],
    queryFn: async () => {
      if (isAgentOrAdmin) {
        const r = await api.get('/tenancies/maintenance/all');
        return r.data;
      }
      const r = await api.get(`/jobs?contractorId=${id}`);
      return r.data;
    },
    enabled: !!contractor,
  });

  const jobs = isAgentOrAdmin
    ? (Array.isArray(jobsData) ? jobsData.filter((j: any) => j.contractorId === id) : [])
    : (Array.isArray(jobsData?.results) ? jobsData.results : Array.isArray(jobsData) ? jobsData : []);

  const assignMutation = useMutation({
    mutationFn: async () => {
      const job = await api.post('/jobs', {
        title: jobTitle,
        description: jobDesc,
        category: 'general_repair',
        urgency: 'routine',
        currency: contractor?.currency || 'GBP',
        propertyId: contractor?.propertyId || '00000000-0000-0000-0000-000000000000',
      });
      await api.post(`/jobs/${job.data.id}/assign`, { contractorId: id });
      return job.data;
    },
    onSuccess: () => {
      toast.success('Job created and assigned');
      setAssignOpen(false);
      setJobTitle('');
      setJobDesc('');
      qc.invalidateQueries({ queryKey: ['contractor-jobs', id] });
    },
    onError: () => toast.error('Failed to create job'),
  });

  if (isLoading) return <DashboardShell><div className="flex justify-center p-20"><Spinner size="lg" /></div></DashboardShell>;
  if (error || !contractor) return <DashboardShell><div className="page-container"><Alert variant="error">Contractor not found</Alert></div></DashboardShell>;

  const c = contractor;
  const displayName = c.businessName || `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim() || 'Contractor';
  const initials = displayName.split(' ').map((s: string) => s[0]).join('').toUpperCase().slice(0, 2);

  return (
    <DashboardShell title={displayName}>
      <div className="page-container">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Profile sidebar */}
          <div className="space-y-4">
            <div className="card p-6 text-center">
              <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4"
                style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
                {initials}
              </div>
              <h2 className="text-base font-bold text-slate-900">{displayName}</h2>
              {c.city && <p className="text-sm text-slate-500 mt-0.5 flex items-center justify-center gap-1"><MapPin className="w-3 h-3" />{c.city}{c.postcode ? `, ${c.postcode}` : ''}</p>}

              {c.trades?.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5 mt-3">
                  {c.trades.map((t: string) => <span key={t} className="badge badge-teal capitalize">{t.replace('_', ' ')}</span>)}
                </div>
              )}

              <div className="flex items-center justify-center gap-2 mt-3">
                <Badge color={c.status === 'verified' || c.status === 'active' ? 'green' : c.status === 'pending_verification' ? 'amber' : 'slate'} className="capitalize">{c.status?.replace('_', ' ')}</Badge>
                {c.rating && (
                  <span className="flex items-center gap-1 text-sm text-slate-600 font-medium">
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                    {Number(c.rating).toFixed(1)} ({c.ratingCount ?? 0})
                  </span>
                )}
              </div>

              <div className="mt-5 space-y-2">
                {c.phone && (
                  <a href={`tel:${c.phone}`} className="btn btn-secondary w-full justify-center gap-2 btn-sm">
                    <Phone className="w-4 h-4" /> {c.phone}
                  </a>
                )}
                {c.email && (
                  <a href={`mailto:${c.email}`} className="btn btn-secondary w-full justify-center gap-2 btn-sm">
                    <Mail className="w-4 h-4" /> Email
                  </a>
                )}
              </div>
            </div>

            {/* Stats */}
            <div className="card p-4 grid grid-cols-2 gap-4">
              <div className="text-center">
                <p className="stat-value text-lg">{c.jobsCompleted ?? 0}</p>
                <p className="stat-label">Jobs done</p>
              </div>
              <div className="text-center">
                <p className="stat-value text-lg">{c.ratingCount ?? 0}</p>
                <p className="stat-label">Reviews</p>
              </div>
              {c.hourlyRate && (
                <div className="text-center col-span-2">
                  <p className="stat-value text-lg">{c.currency === 'NGN' ? '₦' : '£'}{c.hourlyRate}/hr</p>
                  <p className="stat-label">Hourly rate</p>
                </div>
              )}
            </div>

            {/* Insurance */}
            {c.insuranceRef && (
              <div className="card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="w-4 h-4 text-teal-600" />
                  <span className="text-xs font-semibold text-slate-900 uppercase tracking-wide">Insurance</span>
                </div>
                <p className="text-sm text-slate-700">Ref: {c.insuranceRef}</p>
                {c.insuranceExpiry && <p className="text-xs text-slate-500">Expires {new Date(c.insuranceExpiry).toLocaleDateString('en-GB')}</p>}
              </div>
            )}

            {/* Bio */}
            {c.bio && (
              <div className="card p-4">
                <p className="text-sm text-slate-600 leading-relaxed">{c.bio}</p>
              </div>
            )}

            {/* Actions */}
            <Button variant="primary" className="w-full" onClick={() => setAssignOpen(true)}>
              <Wrench className="w-4 h-4" /> Create & assign job
            </Button>
          </div>

          {/* Main */}
          <div className="lg:col-span-2 space-y-6">
            {/* Active jobs */}
            <div className="card">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
                <h3 className="section-title">Jobs & Maintenance</h3>
                <span className="badge badge-slate">{jobs.length}</span>
              </div>
              {!jobs?.length ? (
                <EmptyState title="No jobs assigned" description="Assign a job to this contractor to get started" />
              ) : (
                <div className="table-container rounded-none border-0">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Request</th>
                        <th>Category</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {jobs.map((job: any) => (
                        <tr key={job.id}>
                          <td className="font-medium text-slate-900">{job.title}</td>
                          <td className="capitalize text-xs text-slate-500">{job.category?.replace('_', ' ')}</td>
                          <td><span className={`badge capitalize ${URGENCY_BADGE[job.urgency] ?? 'badge-slate'}`}>{job.urgency}</span></td>
                          <td><span className={`badge capitalize ${STATUS_BADGE[job.status] ?? 'badge-slate'}`}>{job.status?.replace('_', ' ')}</span></td>
                          <td className="text-xs text-slate-500">{new Date(job.reportedAt ?? job.createdAt).toLocaleDateString('en-GB')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Verified badge */}
            {c.verifiedAt && (
              <div className="card p-5 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Verified Contractor</p>
                  <p className="text-xs text-slate-500">Verified on {new Date(c.verifiedAt).toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Assign job modal */}
      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Create & assign job"
        description={`Assign a new job to ${displayName}`}
        footer={
          <button onClick={() => assignMutation.mutate()} disabled={assignMutation.isPending || !jobTitle}
            className="btn btn-teal w-full justify-center">
            {assignMutation.isPending ? 'Creating…' : 'Create & assign'}
          </button>
        }>
        <div className="space-y-4">
          <div>
            <label className="label">Job title</label>
            <input className="input" value={jobTitle} onChange={e => setJobTitle(e.target.value)} placeholder="e.g. Fix leaking tap in kitchen" />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="textarea" rows={3} value={jobDesc} onChange={e => setJobDesc(e.target.value)} placeholder="Describe the work needed…" />
          </div>
        </div>
      </Modal>
    </DashboardShell>
  );
}
