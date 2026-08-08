'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Shield, Check, Info } from 'lucide-react';
import { useCookieConsent, CookieCategory } from '@/components/consent/CookieConsentContext';
import { useSeo } from '@/lib/use-seo';

const CATEGORIES: { key: CookieCategory; label: string; required?: boolean; desc: string; details: string; examples: string[] }[] = [
  {
    key: 'essential',
    label: 'Strictly Necessary Cookies',
    required: true,
    desc: 'These cookies are essential for the platform to function properly. They enable core features like authentication, security, and load balancing.',
    details: 'Without these cookies, the platform cannot function. They are set in response to actions you take, such as logging in, setting privacy preferences, or filling in forms.',
    examples: [
      'nr_session — Authentication session token (Session)',
      'nr_refresh — JWT refresh token for persistent login (30 days)',
      'nr_csrf — CSRF protection token (Session)',
      'nr_consent — Your cookie consent preferences (1 year)',
    ],
  },
  {
    key: 'functional',
    label: 'Functional Cookies',
    desc: 'These cookies remember your preferences to provide a more personalised experience.',
    details: 'If you do not allow these cookies, some or all of these services may not function properly. Your preferences will not be saved across sessions.',
    examples: [
      'nr_prefs — Sidebar state, theme, layout preferences (1 year)',
      'nr_market — Your selected market: UK, NG, GH, KE, ZA, UAE (1 year)',
      'nr_lang — Language preference (1 year)',
      'nr_recent — Recently viewed properties (30 days)',
    ],
  },
  {
    key: 'analytics',
    label: 'Analytics & Performance Cookies',
    desc: 'These cookies help us understand how visitors interact with the platform by collecting anonymous usage data.',
    details: 'All data is aggregated and anonymised. We use this information to improve the platform, fix bugs, and understand which features are most useful.',
    examples: [
      '_nr_analytics — Anonymous usage analytics (2 years)',
      'Performance metrics: page load times, feature usage, error rates',
      'Navigation patterns: which pages are visited, user flows',
      'Device information: browser type, screen size, OS (all anonymised)',
    ],
  },
  {
    key: 'marketing',
    label: 'Marketing & Advertising Cookies',
    desc: 'These cookies are used to deliver relevant advertisements and track the effectiveness of marketing campaigns.',
    details: 'They are set by third-party advertising partners and may be used to build a profile of your interests across websites. If you do not allow these cookies, you will not experience targeted advertising.',
    examples: [
      'Social media tracking pixels (Facebook, Instagram, LinkedIn)',
      'Retargeting cookies for ad personalisation',
      'Campaign attribution and conversion tracking',
      'Cross-site tracking for remarketing (GDPR consent required)',
    ],
  },
];

export default function CookiePreferencesPage() {
  useSeo({
    title: 'Cookie Preferences',
    description: 'Manage your cookie consent preferences for the NextRoof platform. Control analytics, marketing and functional cookies.',
    path: '/cookies/preferences',
    focusKeyphrase: 'cookie preferences',
    keywords: ['cookie preferences', 'cookie consent', 'GDPR cookies', 'manage cookies', 'privacy settings'],
  });

  const { consent, setCategory, savePreferences, resetConsent } = useCookieConsent();
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    savePreferences();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
      {/* Header */}
      <Link href="/cookies" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-teal-600 transition-colors mb-6">
        <ArrowLeft className="w-4 h-4" />
        Back to Cookie Policy
      </Link>

      <div className="flex items-start gap-4 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center shrink-0">
          <Shield className="w-6 h-6 text-teal-600" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Cookie Preferences</h1>
          <p className="text-sm text-slate-500 mt-1">Manage how NextRoof uses cookies on your device</p>
        </div>
      </div>

      {/* Status banner */}
      {saved && (
        <div className="mb-6 p-4 rounded-xl bg-green-50 border border-green-200 flex items-center gap-2">
          <Check className="w-5 h-5 text-green-600" />
          <p className="text-sm font-medium text-green-800">Your cookie preferences have been saved.</p>
        </div>
      )}

      {/* Info box */}
      <div className="mb-8 p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-3">
        <Info className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
        <div className="text-sm text-blue-800">
          <p className="font-semibold mb-1">Your choices are remembered for 1 year</p>
          <p>You can change your preferences at any time by revisiting this page or clicking &ldquo;Cookie Settings&rdquo; in the footer.</p>
        </div>
      </div>

      {/* Category toggles */}
      <div className="space-y-4">
        {CATEGORIES.map(cat => {
          const isEnabled = cat.required || (consent?.[cat.key] ?? false);
          return (
            <div key={cat.key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-2">
                    <h2 className="text-base font-semibold text-slate-900">{cat.label}</h2>
                    {cat.required && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-green-700 bg-green-50 px-2 py-0.5 rounded-full border border-green-200">
                        Always Active
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mb-3">{cat.desc}</p>
                  <p className="text-xs text-slate-500 mb-3">{cat.details}</p>
                  <div className="space-y-1.5">
                    {cat.examples.map(ex => (
                      <div key={ex} className="flex items-start gap-2 text-xs text-slate-500">
                        <span className="w-1 h-1 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                        <code className="font-mono text-[11px]">{ex}</code>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="pt-1">
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      disabled={cat.required}
                      onChange={e => setCategory(cat.key, e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:ring-2 peer-focus:ring-teal/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-teal disabled:opacity-60 disabled:cursor-not-allowed shadow-inner" />
                  </label>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mt-8 pt-6 border-t border-slate-200">
        <button
          onClick={() => { resetConsent(); }}
          className="text-sm text-slate-500 hover:text-red-600 transition-colors underline underline-offset-2"
        >
          Reset All Preferences
        </button>
        <div className="flex items-center gap-3">
          <Link
            href="/cookies"
            className="px-5 py-2.5 rounded-lg text-sm font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 transition-colors"
          >
            Cookie Policy
          </Link>
          <button
            onClick={handleSave}
            className="px-6 py-2.5 rounded-lg bg-teal text-white text-sm font-semibold hover:bg-teal-light transition-colors shadow-sm"
          >
            Save Preferences
          </button>
        </div>
      </div>
    </main>
  );
}
