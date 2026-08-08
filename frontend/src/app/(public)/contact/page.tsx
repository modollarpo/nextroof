'use client';

import { useSeo } from '@/lib/use-seo';

export default function ContactPage() {
  useSeo({
    title: 'Contact Us',
    description: 'Get in touch with the NextRoof team. We respond within 2 business hours via live chat, email or phone.',
    path: '/contact',
    focusKeyphrase: 'contact NextRoof',
    keywords: ['contact NextRoof', 'NextRoof support', 'property platform support', 'customer service', 'live chat support'],
  });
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
          <form className="space-y-4 card p-6" onSubmit={(e) => e.preventDefault()}>
            <h2 className="font-bold text-slate-900 text-lg mb-2">Send us a message</h2>
            <div>
              <label className="label">Your name</label>
              <input className="input" placeholder="John Doe" />
            </div>
            <div>
              <label className="label">Email address</label>
              <input type="email" className="input" placeholder="john@example.com" />
            </div>
            <div>
              <label className="label">Company (optional)</label>
              <input className="input" placeholder="Agency or company name" />
            </div>
            <div>
              <label className="label">Message</label>
              <textarea className="textarea" rows={4} placeholder="How can we help?" />
            </div>
            <button className="btn btn-teal w-full justify-center">Send message</button>
          </form>
        </div>
      </div>
    </main>
  );
}
