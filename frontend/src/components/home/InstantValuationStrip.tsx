'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Home as HomeIcon, ArrowRight } from 'lucide-react';

export function InstantValuationStrip() {
  const router = useRouter();
  const [postcode, setPostcode] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = postcode.trim();
    if (!q) return;
    router.push(`/sell?postcode=${encodeURIComponent(q)}`);
  }

  return (
    <section className="bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-teal-200 text-xs font-medium mb-4">
              <HomeIcon className="w-3.5 h-3.5" /> Free instant valuation
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mb-3">
              What is your home worth?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-md">
              Get an accurate, AI-powered estimate in seconds — powered by HM Land Registry
              sold prices and local market trends. No sign-up required.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-xl">
            <form onSubmit={submit} className="flex flex-col sm:flex-row items-stretch gap-3">
              <input
                type="text"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value)}
                placeholder="Enter your postcode, e.g. SW1A 1AA"
                aria-label="Postcode"
                className="flex-1 h-12 px-4 rounded-xl border border-slate-200 text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center h-12 px-5 rounded-xl bg-teal-600 text-white text-sm font-bold hover:bg-teal-700 transition-colors"
              >
                Get valuation <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
              </button>
            </form>
            <p className="mt-3 text-xs text-slate-400">
              Or <Link href="/sell" className="text-teal-600 font-semibold hover:underline">explore the full valuation tool</Link>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
