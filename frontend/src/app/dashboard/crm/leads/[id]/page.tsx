'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Phone, Mail, MessageSquare, Calendar, Edit3,
  Plus, Clock, ArrowRight,
  Sparkles, FileText, Eye, Tag,
} from 'lucide-react';
import Link from 'next/link';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Spinner, Alert, EmptyState, Modal } from '@/components/ui/index';
import { getLead, moveLeadStage, scheduleViewing, api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const STAGES = [
  { key: 'new',         label: 'New',         color: 'badge-slate' },
  { key: 'contacted',   label: 'Contacted',   color: 'badge-blue' },
  { key: 'qualified',   label: 'Qualified',   color: 'badge-purple' },
  { key: 'proposal',    label: 'Proposal',    color: 'badge-amber' },
  { key: 'negotiation', label: 'Negotiation', color: 'badge-red' },
  { key: 'won',         label: 'Won ✓',       color: 'badge-green' },
  { key: 'lost',        label: 'Lost',        color: 'badge-slate' },
];

const ACTIVITY_ICONS: Record<string, any> = {
  call:       Phone,
  email:      Mail,
  viewing:    Eye,
  note:       FileText,
  stage:      ArrowRight,
  offer:      Tag,
  document:   FileText,
  whatsapp:   MessageSquare,
};

function ScoreRing({ score }: { score: number }) {
  const r     = 20;
  const circ  = 2 * Math.PI * r;
  const dash  = (score / 100) * circ;
  const color = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#94a3b8';
  return (
    <svg width={56} height={56} className="-rotate-90">
      <circle cx={28} cy={28} r={r} fill="none" stroke="#f1f5f9" strokeWidth={5} />
      <circle cx={28} cy={28} r={r} fill="none" stroke={color} strokeWidth={5}
        strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 0.6s ease' }} />
      <text x={28} y={28} className="rotate-90" fill={color}
        style={{ transform: 'rotate(90deg)', transformOrigin: '28px 28px', fontSize: 11, fontWeight: 700, dominantBaseline: 'middle', textAnchor: 'middle' }}>
        {score}
      </text>
    </svg>
  );
}

function ViewingModal({ leadId, onClose }: { leadId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [type, setType] = useState('in_person');
  const [notes, setNotes] = useState('');

  const { mutate, isPending } = useMutation({
    mutationFn: () => scheduleViewing({ leadId, date: `${date}T${time}`, type, notes }),
    onSuccess: () => {
      toast.success('Viewing scheduled!');
      qc.invalidateQueries({ queryKey: ['lead', leadId] });
      onClose();
    },
    onError: () => toast.error('Failed to schedule viewing'),
  });

  return (
    <Modal title="Schedule Viewing" onClose={onClose} open={true}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Date</label>
            <input type="date" className="input" value={date} onChange={e => setDate(e.target.value)}
              min={new Date().toISOString().slice(0, 10)} />
          </div>
          <div>
            <label className="label">Time</label>
            <input type="time" className="input" value={time} onChange={e => setTime(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label">Type</label>
          <select className="select" value={type} onChange={e => setType(e.target.value)}>
            <option value="in_person">In person</option>
            <option value="virtual">Virtual</option>
            <option value="drive_by">Drive-by</option>
          </select>
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea className="textarea" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any notes for the viewing…" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="btn btn-secondary">Cancel</button>
          <button onClick={() => mutate()} disabled={!date || isPending} className="btn btn-primary gap-2">
            {isPending && <Spinner size="sm" />} Schedule
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default function LeadDetailPage() {
  const { id }          = useParams<{ id: string }>();
  const router          = useRouter();
  const qc              = useQueryClient();
  const [activeTab, setActiveTab] = useState('activity');
  const [showViewing,   setShowViewing]   = useState(false);
  const [noteText,      setNoteText]      = useState('');
  const [addingNote,    setAddingNote]    = useState(false);

  const { data: lead, isLoading, error } = useQuery({
    queryKey: ['lead', id],
    queryFn: () => getLead(id),
    staleTime: 30_000,
  });

  const stageMut = useMutation({
    mutationFn: (stage: string) => moveLeadStage(id, stage),
    onSuccess: () => { toast.success('Stage updated'); qc.invalidateQueries({ queryKey: ['lead', id] }); },
  });

  const noteMut = useMutation({
    mutationFn: () => (api as any).post(`/crm/leads/${id}/notes`, { content: noteText, type: 'note' }),
    onSuccess: () => { toast.success('Note added'); setNoteText(''); setAddingNote(false); qc.invalidateQueries({ queryKey: ['lead', id] }); },
    onError: () => toast.error('Failed to add note'),
  });

  if (isLoading) return (
    <DashboardShell title="Lead">
      <div className="page-container space-y-4">
        {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}
      </div>
    </DashboardShell>
  );

  if (!lead) return (
    <DashboardShell title="Lead">
      <Alert variant="error">Lead not found</Alert>
    </DashboardShell>
  );

  const l         = lead as any;
  const stage     = STAGES.find(s => s.key === l.stage) ?? STAGES[0];
  const activities = l.activities ?? [];
  const viewings   = l.viewings   ?? [];

  const TABS = [
    { id: 'activity',  label: 'Activity',  count: activities.length },
    { id: 'viewings',  label: 'Viewings',  count: viewings.length },
    { id: 'details',   label: 'Details' },
  ];

  return (
    <DashboardShell title={`${l.client?.firstName ?? ''} ${l.client?.lastName ?? ''}`} subtitle="Lead">
      <div className="page-container space-y-5">

        {/* ── Header card ─────────────────────────────────── */}
        <div className="card p-5">
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            {/* Avatar */}
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold text-xl flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
              {`${l.client?.firstName?.[0] ?? ''}${l.client?.lastName?.[0] ?? ''}`.toUpperCase() || '?'}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-slate-900">{l.client?.firstName} {l.client?.lastName}</h2>
                <span className={`badge ${stage.color}`}>{stage.label}</span>
              </div>
              <div className="flex items-center gap-3 mt-1 flex-wrap text-sm text-slate-500">
                {l.client?.email && <a href={`mailto:${l.client.email}`} className="flex items-center gap-1 hover:text-teal-600"><Mail className="w-3.5 h-3.5" />{l.client.email}</a>}
                {l.client?.phone && <a href={`tel:${l.client.phone}`} className="flex items-center gap-1 hover:text-teal-600"><Phone className="w-3.5 h-3.5" />{l.client.phone}</a>}
              </div>
              <div className="flex items-center gap-2 mt-2 flex-wrap text-xs text-slate-500">
                <span className="capitalize">{l.intent ?? 'buy'}</span>
                <span>·</span>
                <span>{l.region ?? '—'}</span>
                {l.timeline && <><span>·</span><span className="capitalize">{l.timeline.replace(/_/g, ' ')}</span></>}
                {l.source && <><span>·</span><span className="capitalize">via {l.source.replace(/_/g, ' ')}</span></>}
              </div>
            </div>

            {/* Score ring + actions */}
            <div className="flex items-center gap-3 flex-shrink-0">
              <div className="text-center">
                <ScoreRing score={l.score ?? 0} />
                <p className="text-[10px] text-slate-500 mt-0.5">Score</p>
              </div>

              <div className="flex flex-col gap-2">
                <button onClick={() => setShowViewing(true)} className="btn btn-secondary btn-sm gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Schedule
                </button>
                <Link href={`/dashboard/crm/leads/${id}`} className="btn btn-secondary btn-sm gap-1.5">
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </Link>
              </div>
            </div>
          </div>

          {/* Budget bar */}
          {(l.budget || l.budgetMin) && (
            <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Budget',       value: l.budget ? `${l.budgetCurrency ?? '£'} ${Number(l.budget).toLocaleString()}` : '—' },
                { label: 'Min budget',   value: l.budgetMin ? `${l.budgetCurrency ?? '£'} ${Number(l.budgetMin).toLocaleString()}` : '—' },
                { label: 'Bedrooms',     value: l.minBeds ? `${l.minBeds}${l.maxBeds ? '–' + l.maxBeds : '+'}` : '—' },
                { label: 'Created',      value: l.createdAt ? new Date(l.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—' },
              ].map(({ label, value }) => (
                <div key={label} className="stat-card py-3">
                  <p className="stat-value text-base">{value}</p>
                  <p className="stat-label">{label}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Stage pipeline ───────────────────────────────── */}
        <div className="card p-4">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Move Stage</p>
          <div className="flex gap-1.5 flex-wrap">
            {STAGES.map(s => (
              <button key={s.key}
                onClick={() => s.key !== l.stage && stageMut.mutate(s.key)}
                disabled={stageMut.isPending}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                  s.key === l.stage
                    ? 'border-[rgb(var(--nr-teal))] bg-teal-50 text-teal-700 ring-2 ring-teal-200'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Kiki insight ─────────────────────────────────── */}
        <div className="flex gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
          <Sparkles className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-amber-700 mb-0.5">Kiki AI</p>
            <p className="text-xs text-amber-700 leading-relaxed">
              {(l.score ?? 0) >= 70
                ? `Hot lead! ${l.client?.firstName} has a ${l.timeline === 'asap' ? 'very urgent' : 'active'} timeline. Recommend booking a viewing within 48 hours.`
                : `This lead has ${viewings.length} viewings scheduled. ${viewings.length === 0 ? 'No viewings yet — consider reaching out to progress.' : 'Good engagement — keep nurturing.'}`}
            </p>
          </div>
        </div>

        {/* ── Tabs ─────────────────────────────────────────── */}
        <div className="tabs-scroll">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={t.id === activeTab ? 'tab-scroll-active' : 'tab-scroll'}>
              {t.label}
              {t.count != null && t.count > 0 && (
                <span className="ml-1.5 w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold inline-flex items-center justify-center">
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── Activity tab ─────────────────────────────────── */}
        {activeTab === 'activity' && (
          <div className="space-y-4 animate-fade-in">
            {/* Add note */}
            {addingNote ? (
              <div className="card p-4 space-y-3">
                <textarea className="textarea" rows={3} value={noteText} onChange={e => setNoteText(e.target.value)} placeholder="Add a note…" autoFocus />
                <div className="flex gap-2 justify-end">
                  <button onClick={() => { setAddingNote(false); setNoteText(''); }} className="btn btn-secondary btn-sm">Cancel</button>
                  <button onClick={() => noteMut.mutate()} disabled={!noteText.trim() || noteMut.isPending} className="btn btn-primary btn-sm gap-1.5">
                    {noteMut.isPending && <Spinner size="sm" />} Save Note
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={() => setAddingNote(true)} className="btn btn-secondary btn-sm gap-1.5 w-full justify-center">
                <Plus className="w-4 h-4" /> Add Note
              </button>
            )}

            {/* Timeline */}
            {activities.length === 0 ? (
              <EmptyState icon={<Clock className="w-8 h-8" />} title="No activity yet" description="Actions you take will appear here" />
            ) : (
              <div className="relative pl-6">
                <div className="absolute left-[9px] top-2 bottom-2 w-0.5 bg-slate-200 rounded-full" />
                {activities.map((a: any, i: number) => {
                  const Icon = ACTIVITY_ICONS[a.type] ?? FileText;
                  return (
                    <div key={a.id ?? i} className="relative mb-5 last:mb-0">
                      <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-white border-2 border-slate-300 flex items-center justify-center">
                        <Icon className="w-2.5 h-2.5 text-slate-500" />
                      </div>
                      <div className="card p-3.5">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-slate-700 capitalize">{a.type?.replace(/_/g, ' ')}</span>
                          <span className="text-[10px] text-slate-500">{a.createdAt ? new Date(a.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span>
                        </div>
                        {a.content && <p className="text-sm text-slate-600 leading-relaxed">{a.content}</p>}
                        {a.agentName && <p className="text-xs text-slate-500 mt-1">by {a.agentName}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Viewings tab ─────────────────────────────────── */}
        {activeTab === 'viewings' && (
          <div className="space-y-3 animate-fade-in">
            <button onClick={() => setShowViewing(true)} className="btn btn-primary btn-sm gap-1.5">
              <Plus className="w-4 h-4" /> Schedule Viewing
            </button>
            {viewings.length === 0 ? (
              <EmptyState icon={<Eye className="w-8 h-8" />} title="No viewings scheduled" description="Click 'Schedule Viewing' to book one" />
            ) : (
              viewings.map((v: any) => (
                <div key={v.id} className="card p-4 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-900">
                        {v.date ? new Date(v.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      </p>
                      <span className="text-xs text-slate-500">{v.date ? new Date(v.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                      <span className={`badge ${v.status === 'completed' ? 'badge-green' : v.status === 'cancelled' ? 'badge-red' : 'badge-blue'} capitalize`}>{v.status ?? 'scheduled'}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 capitalize">{v.type?.replace(/_/g, ' ') ?? 'In person'}</p>
                    {v.propertyAddress && <p className="text-xs text-slate-500 mt-0.5">{v.propertyAddress}</p>}
                    {v.notes && <p className="text-xs text-slate-500 mt-1">{v.notes}</p>}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ── Details tab ──────────────────────────────────── */}
        {activeTab === 'details' && (
          <div className="card p-5 animate-fade-in">
            <h3 className="section-title mb-4">Lead Details</h3>
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
              {[
                ['Lead ID',           l.id],
                ['Intent',            l.intent],
                ['Source',            l.source?.replace(/_/g, ' ')],
                ['Region',            l.region],
                ['Property types',    l.propertyTypes?.join(', ') || '—'],
                ['Bedrooms',          l.minBeds ? `${l.minBeds}${l.maxBeds ? '–' + l.maxBeds : '+'}` : '—'],
                ['Budget currency',   l.budgetCurrency],
                ['Timeline',          l.timeline?.replace(/_/g, ' ')],
                ['Must-haves',        l.mustHaves || '—'],
                ['Nice-to-haves',     l.niceToHaves || '—'],
                ['Follow-up date',    l.followUpDate ? new Date(l.followUpDate).toLocaleDateString('en-GB') : '—'],
                ['Follow-up method',  l.followUpMethod],
                ['Agent notes',       l.agentNotes || '—'],
                ['Last updated',      l.updatedAt ? new Date(l.updatedAt).toLocaleDateString('en-GB') : '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-0.5">{label}</p>
                  <p className="text-slate-800 capitalize">{value ?? '—'}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showViewing && <ViewingModal leadId={id} onClose={() => setShowViewing(false)} />}
    </DashboardShell>
  );
}
