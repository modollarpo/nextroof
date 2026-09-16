'use client';

import { useState } from 'react';
import { MapPin, Clock, ChevronRight, X, Briefcase } from 'lucide-react';
import { useSeo } from '@/lib/use-seo';
import { submitContactMessage } from '@/lib/api';

const ROLES = [
  { id: '1', title: 'Senior Backend Engineer',   dept: 'Engineering',  location: 'Lagos / Remote', type: 'Full-time', team: 'Platform' },
  { id: '2', title: 'Product Manager — AI',       dept: 'Product',       location: 'London / Remote', type: 'Full-time', team: 'Kiki AI' },
  { id: '3', title: 'Frontend Engineer (React)',  dept: 'Engineering',  location: 'Nairobi / Remote', type: 'Full-time', team: 'Consumer' },
  { id: '4', title: 'Sales Lead — East Africa',   dept: 'Sales',         location: 'Nairobi', type: 'Full-time', team: 'Growth' },
  { id: '5', title: 'Compliance Analyst',          dept: 'Legal',         location: 'Accra / London', type: 'Full-time', team: 'Compliance' },
  { id: '6', title: 'Head of Marketing — MENA',   dept: 'Marketing',     location: 'Remote', type: 'Full-time', team: 'Growth' },
  { id: '7', title: 'Data Scientist',              dept: 'Data',          location: 'Remote', type: 'Full-time', team: 'Kiki AI' },
  { id: '8', title: 'Account Executive — UK',     dept: 'Sales',         location: 'London', type: 'Full-time', team: 'Sales' },
];

const DEPTS = ['All', ...Array.from(new Set(ROLES.map(r => r.dept)))];

const DEPT_COLORS: Record<string, string> = {
  Engineering: 'badge-blue',
  Product:     'badge-purple',
  Sales:       'badge-amber',
  Legal:       'badge-navy',
  Marketing:   'badge-teal',
  Data:        'badge-teal',
};

const PERKS = [
  { icon: '', title: 'Fully remote-first',     desc: 'Work from anywhere in our 6 regions' },
  { icon: '', title: 'Equity package',           desc: 'Own a piece of what you help build' },
  { icon: '', title: 'Healthcare',               desc: 'Comprehensive cover for you and family' },
  { icon: '', title: 'Learning budget',          desc: '£2,000/year for courses and conferences' },
  { icon: '', title: 'Generous leave',           desc: '25 days + public holidays + birthday' },
  { icon: '', title: 'Home office setup',        desc: 'MacBook + £500 home office allowance' },
];

interface ApplyModalProps {
  role: (typeof ROLES)[0];
  onClose: () => void;
}

function ApplyModal({ role, onClose }: ApplyModalProps) {
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', linkedin: '', message: '' });

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
      <div className="modal sm:max-w-lg w-full">
        <div className="modal-drag-handle sm:hidden" />
        <div className="flex items-start justify-between px-6 pt-4 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Apply: {role.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{role.dept} · {role.location}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">
          {submitted ? (
            <div className="text-center py-6">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">✓</span>
              </div>
              <p className="text-base font-semibold text-slate-900 mb-1">Application received!</p>
              <p className="text-sm text-slate-500">We review all applications within 5 business days.</p>
              <button onClick={onClose} className="btn btn-secondary btn-sm mt-4">Close</button>
            </div>
          ) : (
            <div className="space-y-4">
              {error && <div className="alert alert-error p-4 text-sm">{error}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Full name</label>
                  <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Jane Doe" />
                </div>
                <div>
                  <label className="label">Email</label>
                  <input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="jane@example.com" />
                </div>
              </div>
              <div>
                <label className="label">LinkedIn / Portfolio URL</label>
                <input className="input" value={form.linkedin} onChange={e => setForm(f => ({ ...f, linkedin: e.target.value }))} placeholder="https://linkedin.com/in/…" />
              </div>
              <div>
                <label className="label">Why NextRoof? <span className="text-slate-500 font-normal">(optional)</span></label>
                <textarea className="textarea" rows={3} value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} placeholder="Tell us why you'd be a great fit…" />
              </div>
              <button
                onClick={async () => {
                  if (!form.name || !form.email) return;
                  setSending(true); setError('');
                  try {
                    await submitContactMessage({
                      source: 'careers', name: form.name, email: form.email,
                      subject: `Application: ${role.title} (${role.location})`,
                      message: [
                        `Role: ${role.title}`,
                        `Department: ${role.dept} · Location: ${role.location}`,
                        `LinkedIn/Portfolio: ${form.linkedin || 'N/A'}`,
                        '',
                        form.message || 'No additional message.',
                      ].join('\n'),
                    });
                    setSubmitted(true);
                  } catch (err: any) {
                    setError(err?.response?.data?.message ?? 'Something went wrong. Please email careers@nextroof.co.uk instead.');
                  } finally {
                    setSending(false);
                  }
                }}
                disabled={!form.name || !form.email || sending}
                className="btn btn-teal w-full justify-center"
              >
                {sending ? 'Submitting…' : 'Submit application'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CareersPage() {
  useSeo({
    title: 'Careers at NextRoof — Proptech Jobs',
    description: 'Join the team building the future of property technology. Explore engineering, product and commercial roles across 6 markets.',
    path: '/careers',
    focusKeyphrase: 'proptech careers',
    keywords: ['proptech careers', 'property technology jobs', 'NextRoof careers', 'real estate startup jobs', 'remote proptech jobs', 'jobs at NextRoof'],
  });

  const [dept, setDept] = useState('All');
  const [applying, setApplying] = useState<(typeof ROLES)[0] | null>(null);

  const filtered = dept === 'All' ? ROLES : ROLES.filter(r => r.dept === dept);

  return (
    <div className="animate-fade-in">
      {/* Hero */}
      <section className="bg-[rgb(var(--nr-navy))] py-20 text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <p className="text-sm font-semibold text-[rgb(var(--nr-teal-light))] uppercase tracking-widest mb-4">Careers</p>
          <h1 className="text-4xl font-bold mb-4">Build the future of property</h1>
          <p className="text-white/60 text-lg">
            Join a mission-driven team transforming real estate across 6 global markets.
            {' '}<span className="text-white font-medium">{ROLES.length} open roles</span> right now.
          </p>
        </div>
      </section>

      {/* Perks */}
      <section className="border-b border-slate-100 py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
          {PERKS.map(({ icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3 p-4 rounded-2xl hover:bg-slate-50 transition-colors">
              <span className="text-2xl flex-shrink-0">{icon}</span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{title}</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-slate-900">Open positions</h2>
          <span className="text-sm text-slate-500">{filtered.length} role{filtered.length !== 1 ? 's' : ''}</span>
        </div>

        {/* Department filter */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide mb-8">
          {DEPTS.map(d => (
            <button key={d} onClick={() => setDept(d)}
              className={`px-4 py-2 text-sm font-medium rounded-full border whitespace-nowrap transition-all ${
                dept === d ? 'bg-[rgb(var(--nr-navy))] text-white border-transparent' : 'border-slate-200 text-slate-600 hover:border-slate-300'
              }`}>
              {d}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {filtered.map(role => (
            <div key={role.id} className="card-hover p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[rgb(var(--nr-navy)/0.06)] flex items-center justify-center flex-shrink-0">
                    <Briefcase className="w-5 h-5 text-[rgb(var(--nr-navy))]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{role.title}</h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <span className={`badge ${DEPT_COLORS[role.dept] ?? 'badge-slate'}`}>{role.dept}</span>
                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="w-3 h-3" />{role.location}
                      </div>
                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        <Clock className="w-3 h-3" />{role.type}
                      </div>
                    </div>
                  </div>
                </div>
                <button onClick={() => setApplying(role)}
                  className="btn btn-primary btn-sm flex-shrink-0 gap-1.5">
                  Apply <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {applying && <ApplyModal role={applying} onClose={() => setApplying(null)} />}
    </div>
  );
}
