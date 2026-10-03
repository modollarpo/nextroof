'use client';

import { useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.nextroof.co.uk/api/v1';

interface LeadMagnetGateProps {
  source: string;
  title: string;
  description: string;
  icon: string;
  children: React.ReactNode;
}

export function LeadMagnetGate({ source, title, description, icon, children }: LeadMagnetGateProps) {
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setStatus('loading');
    try {
      const r = await fetch(`${API}/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, firstName: firstName || undefined, source }),
      });
      const data = await r.json();
      if (data.status === 'already_subscribed') {
        setMessage("You're already subscribed! Check your inbox for the download link.");
      } else {
        setMessage("Check your inbox — your download link is on its way!");
      }
      setStatus('success');
    } catch {
      setMessage('Something went wrong. Please try again.');
      setStatus('error');
    }
  };

  if (status === 'success') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0B1F33] via-[#0C3B52] to-[#0E7490] flex items-center justify-center px-4">
        <div className="max-w-lg w-full text-center">
          <div className="text-6xl mb-6">{icon}</div>
          <h1 className="text-3xl font-extrabold text-white mb-4">{title}</h1>
          <p className="text-[#2DD4BF] text-lg font-semibold mb-8">{message}</p>
          <a href="/blog" className="inline-flex items-center gap-2 text-white/70 hover:text-white text-sm transition-colors">
            &larr; Back to blog
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0B1F33] via-[#0C3B52] to-[#0E7490] flex items-center justify-center px-4">
      <div className="max-w-lg w-full">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="p-8 text-center border-b border-slate-100">
            <div className="text-5xl mb-4">{icon}</div>
            <h1 className="text-2xl font-extrabold text-slate-900 mb-2">{title}</h1>
            <p className="text-slate-500 text-sm">{description}</p>
          </div>
          <form onSubmit={handleSubmit} className="p-8 space-y-4">
            <div>
              <label htmlFor="firstName" className="block text-sm font-medium text-slate-700 mb-1">First name (optional)</label>
              <input
                id="firstName"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ada"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E7490] focus:ring-1 focus:ring-[#0E7490]"
              />
            </div>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">Email address *</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E7490] focus:ring-1 focus:ring-[#0E7490]"
              />
            </div>
            {status === 'error' && <p className="text-red-500 text-sm">{message}</p>}
            <button
              type="submit"
              disabled={status === 'loading'}
              className="w-full py-3 bg-[#0E7490] hover:bg-[#0C3B52] text-white font-bold text-sm rounded-xl transition-colors disabled:opacity-50"
            >
              {status === 'loading' ? 'Sending...' : 'Get the free download'}
            </button>
            <p className="text-xs text-slate-500 text-center">No spam. Unsubscribe anytime.</p>
          </form>
        </div>
        <div className="mt-6">
          {children}
        </div>
      </div>
    </div>
  );
}
