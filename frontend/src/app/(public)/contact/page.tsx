'use client';

import { useState } from 'react';
import { useSeo } from '@/lib/use-seo';
import { submitContactMessage } from '@/lib/api';

export default function ContactPage() {
  useSeo({
    title: 'Contact Us — Sales & Support',
    description: 'Get in touch with the NextRoof team. We respond within 2 business hours via live chat, email or phone. Sales and support for 6 markets.',
    path: '/contact',
    focusKeyphrase: 'contact NextRoof',
    keywords: ['contact NextRoof', 'NextRoof support', 'property platform support', 'customer service', 'live chat support', 'NextRoof sales'],
  });
  const [form, setForm] = useState({ name: '', email: '', company: '', message: '' });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  return (
    <main className="sec">
      <div className="w">
        <div className="text-center mb-14">
          <p className="text-sm font-semibold text-[rgb(var(--nr-teal))] uppercase tracking-widest mb-3">Contact</p>
          <h1 className="text-4xl font-extrabold text-slate-900 mb-4">Get in touch</h1>
          <p className="text-lg text-slate-600 max-w-xl mx-auto">We&apos;d love to hear from you. Our team responds within 2 business hours.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-10 max-w-4xl mx-auto">
          <div className="space-y-6">
            {[
              ['General enquiries', 'hello@nextroof.co.uk', 'text-[rgb(var(--nr-teal))]'],
              ['Technical support', 'support@nextroof.co.uk', 'text-blue-600'],
              ['Sales & partnerships', 'sales@nextroof.co.uk', 'text-purple-600']
            ].map(([t, e, c]) => (
              <div key={t as string} className="card p-5">
                <p className="font-semibold text-slate-900">{t as string}</p>
                <a href={`mailto:${e}`} className={`${c as string} font-medium text-sm hover:underline mt-1 block`}>{e as string}</a>
              </div>
            ))}
            <div className="p-6 bg-[rgb(var(--nr-navy))] text-white rounded-2xl border border-white/10">
              <p className="font-bold mb-1">UK Head Office</p>
              <p className="text-sm text-slate-300 leading-relaxed">1 Canada Square, Canary Wharf<br />London E14 5AB<br />United Kingdom</p>
            </div>
          </div>
          <form className="space-y-4 card p-6" onSubmit={async (e) => {
            e.preventDefault();
            if (!form.name || !form.email || !form.message) return;
            setSending(true); setError('');
            try {
              await submitContactMessage({
                source: 'contact', name: form.name, email: form.email,
                company: form.company || undefined, subject: 'Website enquiry', message: form.message,
              });
              setSent(true);
            } catch (err: any) {
              setError(err?.response?.data?.message ?? 'Something went wrong. Please try again or email support@nextroof.co.uk.');
            } finally {
              setSending(false);
            }
          }}>
            <h2 className="font-bold text-slate-900 text-lg mb-2">Send us a message</h2>
            {sent ? (
              <div className="alert alert-success p-6">
                <p className="font-semibold">Message sent!</p>
                <p className="text-sm mt-1 opacity-80">We&apos;ll get back to you within 1 business day.</p>
              </div>
            ) : (
              <>
                {error && <div className="alert alert-error p-4 text-sm">{error}</div>}
                <div>
                  <label className="label">Your name</label>
                  <input className="input" placeholder="John Doe" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Email address</label>
                  <input type="email" className="input" placeholder="john@example.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Company (optional)</label>
                  <input className="input" placeholder="Agency or company name" value={form.company} onChange={e => setForm(f => ({ ...f, company: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Message</label>
                  <textarea className="textarea" rows={4} placeholder="How can we help?" value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} />
                </div>
                <button type="submit" disabled={!form.name || !form.email || !form.message || sending} className="btn btn-teal w-full justify-center">
                  {sending ? 'Sending…' : 'Send message'}
                </button>
              </>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}
