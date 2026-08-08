'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Hammer, Star, Wrench, MapPin, Phone, Mail, BadgeCheck,
  Loader2, PlayCircle, CheckCircle2, CalendarClock, Banknote, FileText,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Badge, EmptyState } from '@/components/ui/index';
import { useAuthStore } from '@/stores/auth.store';
import {
  getMyContractorProfile, createContractorProfile, getMyJobs,
  acceptJob, startJob, completeJob,
} from '@/lib/api/index';

const STATUS_BADGES: Record<string, { label: string; color: string }> = {
  assigned:    { label: 'Assigned',   color: 'blue' },
  accepted:    { label: 'Accepted',   color: 'green' },
  in_progress: { label: 'In Progress', color: 'amber' },
  completed:   { label: 'Completed',  color: 'green' },
  paid:        { label: 'Paid',       color: 'green' },
  created:     { label: 'Open',       color: 'slate' },
};

const TRADE_OPTIONS = ['Plumbing', 'Electrical', 'Carpentry', 'Painting', 'Roofing', 'Heating', 'Landscaping', 'General'];

function RegisterForm({ onDone }: { onDone: () => void }) {
  const user = useAuthStore(s => s.user);
  const [form, setForm] = useState({
    businessName: '', phone: '', email: user?.email ?? '',
    addressLine1: '', city: '', postcode: '', countryCode: 'GB',
    trades: [] as string[], regionCodes: ['GB-ENG'],
    bio: '', hourlyRate: 0 as number, currency: 'GBP', lat: 51.5074, lon: -0.1278,
  });
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: createContractorProfile,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['contractor-profile'] }); onDone(); },
    onError: (err: any) => setError(err.response?.data?.message ?? 'Could not save profile. Please try again.'),
  });

  const toggleTrade = (t: string) =>
    setForm(f => ({ ...f, trades: f.trades.includes(t) ? f.trades.filter(x => x !== t) : [...f.trades, t] }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.trades.length === 0) { setError('Select at least one trade'); return; }
    create.mutate(form as any);
  };

  const input = 'input';
  const label = 'label';

  return (
    <div className="max-w-2xl">
      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <Hammer className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Join the contractor network</h2>
            <p className="text-xs text-slate-500 mt-0.5">Create your profile to receive and complete jobs</p>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={label} htmlFor="businessName">Business name</label>
              <input id="businessName" className={input} required value={form.businessName}
                onChange={e => setForm(f => ({ ...f, businessName: e.target.value }))} placeholder="e.g. BrightFix Plumbing" />
            </div>
            <div>
              <label className={label} htmlFor="phone">Phone</label>
              <input id="phone" className={input} required value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className={label}>Trades</label>
            <div className="flex flex-wrap gap-2">
              {TRADE_OPTIONS.map(t => (
                <button key={t} type="button" onClick={() => toggleTrade(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                    form.trades.includes(t)
                      ? 'bg-teal-50 text-teal-700 border-teal-200'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={label} htmlFor="addressLine1">Address line 1</label>
              <input id="addressLine1" className={input} required value={form.addressLine1}
                onChange={e => setForm(f => ({ ...f, addressLine1: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={label} htmlFor="city">City</label>
                <input id="city" className={input} required value={form.city}
                  onChange={e => setForm(f => ({ ...f, city: e.target.value }))} />
              </div>
              <div>
                <label className={label} htmlFor="postcode">Postcode</label>
                <input id="postcode" className={input} required value={form.postcode}
                  onChange={e => setForm(f => ({ ...f, postcode: e.target.value }))} />
              </div>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={label} htmlFor="hourlyRate">Hourly rate (£)</label>
              <input id="hourlyRate" type="number" min="0" step="0.5" className={input} value={form.hourlyRate || ''}
                onChange={e => setForm(f => ({ ...f, hourlyRate: Number(e.target.value) }))} />
            </div>
            <div>
              <label className={label} htmlFor="bio">Bio (optional)</label>
              <input id="bio" className={input} value={form.bio}
                onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} placeholder="Tell agencies about your work" />
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button type="submit" disabled={create.isPending} className="btn-primary w-full">
            {create.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : 'Create profile'}
          </button>
        </form>
      </div>
    </div>
  );
}

function ProfileCard({ profile }: { profile: any }) {
  const verified = profile.status === 'active';
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-navy to-teal text-white flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
            <Hammer className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{profile.businessName}</h2>
              {verified ? <BadgeCheck className="w-5 h-5 text-teal-600" /> : <Badge color="amber">Pending verification</Badge>}
            </div>
            <p className="text-xs text-slate-500 mt-1">{profile.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-center">
          <div>
            <p className="text-xl font-bold text-slate-900">{profile.rating ? Number(profile.rating).toFixed(1) : '—'}</p>
            <p className="text-[10px] text-slate-400 uppercase tracking-wide flex items-center gap-0.5 justify-center">
              <Star className="w-3 h-3 text-amber-400 fill-amber-400" /> Rating
            </p>
          </div>
          <div>
            <p className="text-xl font-bold text-slate-900">{profile.jobsCompleted ?? 0}</p>
            <p className="text-[10px] text-slate-400 uppercase tracking-wide">Jobs done</p>
          </div>
          <div>
            <p className="text-xl font-bold text-slate-900">{profile.hourlyRate ? `£${profile.hourlyRate}` : '—'}</p>
            <p className="text-[10px] text-slate-400 uppercase tracking-wide">Hourly</p>
          </div>
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs text-slate-600">
        <span className="flex items-center gap-1.5"><Wrench className="w-3.5 h-3.5 text-teal-600" /> {profile.trades?.join(', ') ?? '—'}</span>
        {profile.city && <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-teal-600" /> {profile.city} {profile.postcode}</span>}
        {profile.phone && <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-teal-600" /> {profile.phone}</span>}
        {profile.bio && <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5 text-teal-600" /> {profile.bio}</span>}
      </div>
    </div>
  );
}

function JobsSection() {
  const { data, isLoading } = useQuery({ queryKey: ['contractor-jobs'], queryFn: () => getMyJobs() });
  const queryClient = useQueryClient();
  const [completing, setCompleting] = useState<string | null>(null);
  const [costMap, setCostMap] = useState<Record<string, number>>({});

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['contractor-jobs'] });

  const act = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'accept' | 'start' }) =>
      action === 'accept' ? acceptJob(id) : startJob(id),
    onSuccess: refresh,
  });

  const complete = useMutation({
    mutationFn: async ({ id, actualCost }: { id: string; actualCost: number }) =>
      completeJob(id, { actualCost: actualCost || undefined, notes: 'Completed' }),
    onSuccess: () => { setCompleting(null); refresh(); },
  });

  if (isLoading) return <div className="p-10 text-center"><Spinner /></div>;
  const jobs = Array.isArray(data) ? data : [];

  if (jobs.length === 0) {
    return (
      <div className="card p-10">
        <EmptyState
          icon={<Hammer className="w-6 h-6" />}
          title="No jobs yet"
          description="When an agency assigns you a job it will appear here. Keep an eye on notifications."
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {jobs.map((job: any) => {
        const badge = STATUS_BADGES[job.status] ?? { label: job.status, color: 'slate' };
        return (
          <div key={job.id} className="card p-5">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900">{job.title}</h3>
                  <Badge color={badge.color as any}>{badge.label}</Badge>
                </div>
                <p className="text-sm text-slate-500 mt-1 line-clamp-2">{job.description}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1"><Wrench className="w-3.5 h-3.5 text-slate-400" /> {job.category}</span>
                  <span className="flex items-center gap-1"><CalendarClock className="w-3.5 h-3.5 text-slate-400" /> {job.urgency}</span>
                  {job.budgetMax != null && (
                    <span className="flex items-center gap-1"><Banknote className="w-3.5 h-3.5 text-slate-400" /> Budget up to £{Number(job.budgetMax).toLocaleString()}</span>
                  )}
                  {job.preferredDate && (
                    <span>Preferred: {new Date(job.preferredDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {job.status === 'assigned' && (
                  <button onClick={() => act.mutate({ id: job.id, action: 'accept' })} disabled={act.isPending}
                    className="btn btn-primary btn-sm gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Accept
                  </button>
                )}
                {job.status === 'accepted' && (
                  <button onClick={() => act.mutate({ id: job.id, action: 'start' })} disabled={act.isPending}
                    className="btn btn-primary btn-sm gap-1">
                    <PlayCircle className="w-4 h-4" /> Start Job
                  </button>
                )}
                {job.status === 'in_progress' && (
                  <div className="flex items-center gap-2">
                    <input type="number" min="0" step="0.01" placeholder="Cost £" value={costMap[job.id] ?? ''}
                      onChange={e => setCostMap(m => ({ ...m, [job.id]: Number(e.target.value) }))}
                      className="input !w-28 !py-2 text-sm" />
                    <button onClick={() => { setCompleting(job.id); complete.mutate({ id: job.id, actualCost: costMap[job.id] ?? 0 }); }}
                      disabled={complete.isPending && completing === job.id}
                      className="btn btn-primary btn-sm gap-1">
                      {complete.isPending && completing === job.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} Complete
                    </button>
                  </div>
                )}
                {job.status === 'completed' && <Badge color="green">Awaiting payment</Badge>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ContractorDashboardPage() {
  const user = useAuthStore(s => s.user);

  const { data: profile, isLoading, isError, refetch } = useQuery({
    queryKey: ['contractor-profile'],
    queryFn: getMyContractorProfile,
    retry: false,
  });

  if (user?.role !== 'contractor') {
    return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;
  }

  if (isLoading) {
    return <DashboardShell title="Contractor" subtitle="Your work hub"><div className="p-20 text-center"><Spinner /></div></DashboardShell>;
  }

  const needsRegistration = isError || !profile;

  return (
    <DashboardShell title="Contractor" subtitle={needsRegistration ? 'Get set up to receive jobs' : 'Your work hub'}>
      <div className="page-container space-y-6">
        {needsRegistration ? (
          <RegisterForm onDone={() => refetch()} />
        ) : (
          <>
            <ProfileCard profile={profile} />
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-slate-900">My Jobs</h2>
                <Badge color="slate">{profile.status === 'active' ? 'Active profile' : 'Pending verification'}</Badge>
              </div>
              <JobsSection />
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
