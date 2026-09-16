'use client';

import { useState } from 'react';
import { Search, ChevronDown, ChevronUp, MessageSquare, Mail, Phone } from 'lucide-react';
import { useSeo } from '@/lib/use-seo';
import { submitContactMessage } from '@/lib/api';

const FAQS = [
  {
    category: 'Getting started',
    items: [
      { q: 'How do I list my property on NextRoof?', a: 'Register as an agent or landlord, then use the "New Listing" wizard from your dashboard. You\'ll be guided through adding property details, photos, and pricing. Your listing can be published immediately or saved as a draft.' },
      { q: 'Which countries does NextRoof operate in?', a: 'NextRoof currently operates in the United Kingdom, Nigeria, Ghana, Kenya, South Africa, and the United States. Each region has a localised compliance engine and supports local currencies and payment methods.' },
      { q: 'Is NextRoof free to use?', a: 'Searching and browsing properties is always free. For agents and landlords, we offer a Free tier with basic features, a Professional tier for active property managers, and an Enterprise tier for agencies with large portfolios.' },
    ],
  },
  {
    category: 'Payments & Wallet',
    items: [
      { q: 'How does the NextRoof wallet work?', a: 'Your wallet lets you receive rent payments, hold funds in your local currency, and send transfers. Top up via card or bank transfer, then use it to pay or receive rent directly without leaving the platform.' },
      { q: 'What payment methods are supported?', a: 'We support Stripe (GB/US), Flutterwave and Paystack (NG/GH), M-Pesa (KE), and Peach Payments (ZA). All transactions are secured and verified.' },
      { q: 'How do Diaspora FX transfers work?', a: 'Our Diaspora FX feature lets you transfer money from abroad to pay rent or invest in property. We use real-time exchange rates via Flutterwave, Wise, and Rapyd, with full FCA compliance.' },
    ],
  },
  {
    category: 'Contracts & Legal',
    items: [
      { q: 'Are NextRoof contracts legally binding?', a: 'Yes. All contracts are generated from jurisdiction-specific templates (AST for England, Section 6 for Scotland, etc.), signed digitally using legally recognised e-signatures, and anchored to the Polygon blockchain for tamper-proof verification.' },
      { q: 'How do I verify a contract\'s authenticity?', a: 'Each contract has a unique document hash stored on the Polygon blockchain. You can verify any contract on the Blockchain page in your dashboard by entering the document hash.' },
    ],
  },
  {
    category: 'AI Features',
    items: [
      { q: 'How accurate is Kiki AI\'s property valuation?', a: 'Kiki\'s Automated Valuation Model (AVM) achieves 98.3% accuracy within 5% of market value across our markets. It analyses recent comparables, market trends, property features, and local demand signals.' },
      { q: 'What does the fraud detection system check?', a: 'Kiki scans listings for price anomalies, duplicate listings under different names, mismatched property descriptions vs. photos (using Vision AI), and suspicious transaction patterns.' },
    ],
  },
];

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-100 last:border-0">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-start justify-between gap-4 py-4 text-left hover:text-[rgb(var(--nr-teal))] transition-colors group"
      >
        <span className="text-sm font-medium text-slate-800 group-hover:text-[rgb(var(--nr-teal))] transition-colors">{q}</span>
        {open
          ? <ChevronUp className="w-4 h-4 text-[rgb(var(--nr-teal))] flex-shrink-0 mt-0.5" />
          : <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />}
      </button>
      {open && (
        <div className="pb-4 animate-fade-in">
          <p className="text-sm text-slate-600 leading-relaxed">{a}</p>
        </div>
      )}
    </div>
  );
}

export default function HelpPage() {
  useSeo({
    title: 'Help Centre & Support',
    description: 'Guides, FAQs and support for buying, selling, renting and managing property with NextRoof. Get answers in minutes, 24/7.',
    path: '/help',
    focusKeyphrase: 'help centre',
    keywords: ['help centre', 'customer support', 'property FAQs', 'NextRoof support', 'contact us', 'how to use NextRoof', 'property management guide'],
  });

  const [search, setSearch] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });

  const filtered = FAQS.map(cat => ({
    ...cat,
    items: cat.items.filter(
      item => !search || item.q.toLowerCase().includes(search.toLowerCase()) || item.a.toLowerCase().includes(search.toLowerCase())
    ),
  })).filter(cat => cat.items.length > 0);

  return (
    <div className="animate-fade-in">
      {/* Hero */}
      <section className="relative flex flex-col min-h-[50vh] lg:min-h-[60vh] overflow-hidden -mt-20 pt-20">
        <div className="absolute inset-0 bg-[rgb(var(--nr-navy))]">
          {/* Subtle geometric pattern overlay */}
          <div className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage: `
                linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)
              `,
              backgroundSize: '60px 60px',
            }}
          />
          {/* Radial glow */}
          <div className="absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse 80% 60% at 50% 50%, rgba(14,116,144,0.3) 0%, transparent 70%)',
            }}
          />
          {/* Animated gradient orbs */}
          <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl animate-pulse"
            style={{
              background: 'radial-gradient(circle, #14B8A6, transparent)',
            }}
          />
          <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl animate-pulse"
            style={{
              background: 'radial-gradient(circle, #0E7490, transparent)',
              animationDelay: '2s',
            }}
          />
        </div>
        <div className="relative z-10 w-full max-w-xl mx-auto px-4 sm:px-6 text-white text-center my-auto pt-8">
          <h1 className="text-3xl font-bold mb-3">How can we help?</h1>
          <p className="text-white/60 mb-6">Search our knowledge base or browse by category</p>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search questions…"
              className="input pl-11 w-full rounded-2xl"
            />
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        {filtered.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-500">No results for &quot;{search}&quot;</p>
          </div>
        ) : (
          <div className="space-y-10">
            {filtered.map(cat => (
              <div key={cat.category}>
                <h2 className="text-lg font-bold text-slate-900 mb-4">{cat.category}</h2>
                <div className="card divide-y divide-slate-100 px-5">
                  {cat.items.map(item => <FAQItem key={item.q} {...item} />)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Contact */}
      <section className="bg-[rgb(var(--surface-subtle))] py-16 border-t border-slate-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="grid md:grid-cols-2 gap-12">
            {/* Contact channels */}
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Still need help?</h2>
              <p className="text-slate-500 mb-8">Our support team is available Mon–Fri 9am–6pm GMT.</p>
              <div className="space-y-4">
                {[
                  { icon: MessageSquare, label: 'Live chat', desc: 'Typical response: under 2 minutes', action: 'Start chat', href: '#contact-form' },
                  { icon: Mail,          label: 'Email',     desc: 'support@nextroof.co.uk',           action: 'Send email', href: 'mailto:support@nextroof.co.uk' },
                  { icon: Phone,         label: 'Phone',     desc: '+44 (0)20 1234 5678',            action: 'Call us',    href: 'tel:+442012345678' },
                ].map(({ icon: Icon, label, desc, action, href }) => (
                  <div key={label} className="card p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-[rgb(var(--nr-teal))] flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{label}</p>
                      <p className="text-xs text-slate-500">{desc}</p>
                    </div>
                    <a href={href} className="btn btn-secondary btn-sm flex-shrink-0">{action}</a>
                  </div>
                ))}
              </div>
            </div>

            {/* Contact form */}
            <div id="contact-form">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Send us a message</h3>
              {sent ? (
                <div className="alert alert-success p-6">
                  <p className="font-semibold">Message sent! ✓</p>
                  <p className="text-sm mt-1 opacity-80">We&apos;ll get back to you within 1 business day.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {error && <div className="alert alert-error p-4 text-sm">{error}</div>}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Name</label>
                      <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Your name" />
                    </div>
                    <div>
                      <label className="label">Email</label>
                      <input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@example.com" />
                    </div>
                  </div>
                  <div>
                    <label className="label">Subject</label>
                    <input className="input" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} placeholder="How can we help?" />
                  </div>
                  <div>
                    <label className="label">Message</label>
                    <textarea className="textarea" rows={4} value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} placeholder="Describe your issue or question…" />
                  </div>
                  <button
                    onClick={async () => {
                      if (!form.name || !form.email || !form.message) return;
                      setSending(true); setError('');
                      try {
                        await submitContactMessage({
                          source: 'help', name: form.name, email: form.email,
                          subject: form.subject || 'Support request', message: form.message,
                        });
                        setSent(true);
                      } catch (err: any) {
                        setError(err?.response?.data?.message ?? 'Something went wrong. Please try again or email support@nextroof.co.uk.');
                      } finally {
                        setSending(false);
                      }
                    }}
                    disabled={!form.name || !form.email || !form.message || sending}
                    className="btn btn-teal w-full justify-center"
                  >
                    {sending ? 'Sending…' : 'Send message'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
