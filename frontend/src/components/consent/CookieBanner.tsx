'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Shield, ChevronDown, ChevronUp } from 'lucide-react';
import { useCookieConsent, CookieCategory } from './CookieConsentContext';

const CATEGORIES: { key: CookieCategory; label: string; required?: boolean; desc: string; examples: string[] }[] = [
  {
    key: 'essential',
    label: 'Strictly Necessary',
    required: true,
    desc: 'Required for the platform to function. These cannot be disabled.',
    examples: ['Authentication sessions', 'Security tokens (CSRF)', 'Load balancing', 'Cookie consent preferences'],
  },
  {
    key: 'functional',
    label: 'Functional',
    desc: 'Remember your preferences to personalise your experience.',
    examples: ['Market selection (UK, NG, GH, KE, ZA, UAE)', 'Sidebar state', 'Language preference', 'Recently viewed properties'],
  },
  {
    key: 'analytics',
    label: 'Analytics & Performance',
    desc: 'Help us understand how you use the platform so we can improve it.',
    examples: ['Page views and navigation paths', 'Feature usage metrics', 'Error tracking', 'Page load performance'],
  },
  {
    key: 'marketing',
    label: 'Marketing & Advertising',
    desc: 'Used to deliver relevant ads and measure campaign effectiveness.',
    examples: ['Retargeting pixels', 'Social media tracking', 'Ad attribution', 'Cross-site tracking for remarketing'],
  },
];

export function CookieBanner() {
  const { consent, hasInteracted, setCategory, acceptAll, rejectAll, savePreferences } = useCookieConsent();
  const [expanded, setExpanded] = useState(false);

  if (hasInteracted) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[9999] p-4 sm:p-6 pointer-events-none" role="dialog" aria-label="Cookie consent" aria-modal="false">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-2xl border border-border overflow-hidden animate-slide-up pointer-events-auto">
        {/* Main banner */}
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center shrink-0 mt-0.5">
              <Shield className="w-5 h-5 text-teal-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold text-txt mb-1">We value your privacy</h2>
              <p className="text-sm text-txt-muted leading-relaxed">
                We use cookies to provide core functionality, remember your preferences, and (with your consent) analyse usage to improve NextRoof. You can customise your choices below or{' '}
                <Link href="/cookies" className="text-teal-600 font-medium hover:underline">read our Cookie Policy</Link>.
              </p>
            </div>
          </div>

          {/* Quick action buttons */}
          <div className="flex flex-wrap items-center gap-3 mt-5 ml-14">
            <button
              onClick={acceptAll}
              className="px-5 py-2.5 min-h-[44px] rounded-lg bg-navy text-white text-sm font-semibold hover:bg-navy-mid active:scale-95 transition-all shadow-sm cursor-pointer select-none"
            >
              Accept All
            </button>
            <button
              onClick={rejectAll}
              className="px-5 py-2.5 min-h-[44px] rounded-lg bg-white text-txt-secondary text-sm font-semibold border border-border hover:bg-surface-muted active:scale-95 transition-all cursor-pointer select-none"
            >
              Reject Non-Essential
            </button>
            <button
              onClick={() => setExpanded(!expanded)}
              className="px-4 py-2.5 min-h-[44px] rounded-lg text-teal-600 text-sm font-semibold hover:bg-teal-50 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer select-none"
            >
              Customise
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Expanded preferences panel */}
        {expanded && (
          <div className="border-t border-surface-muted bg-surface-muted p-5 sm:p-6">
            <div className="space-y-4">
              {CATEGORIES.map(cat => {
                const isEnabled = cat.required || (consent?.[cat.key] ?? false);
                return (
                  <div key={cat.key} className="flex items-start gap-4 p-4 rounded-xl bg-white border border-border">
                    <div className="pt-0.5">
                      <label className="relative inline-flex items-center cursor-pointer p-1.5 -m-1.5">
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          disabled={cat.required}
                          onChange={e => setCategory(cat.key, e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-border peer-focus:ring-2 peer-focus:ring-teal/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-teal disabled:opacity-60 disabled:cursor-not-allowed" />
                      </label>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-txt">{cat.label}</h3>
                        {cat.required && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-green-700 bg-green-50 px-1.5 py-0.5 rounded">Always on</span>
                        )}
                      </div>
                      <p className="text-xs text-txt-muted mt-0.5">{cat.desc}</p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {cat.examples.map(ex => (
                          <span key={ex} className="text-[10px] px-2 py-0.5 rounded-full bg-surface-subtle text-txt-muted">{ex}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between mt-5 pt-4 border-t border-border">
              <Link href="/cookies" className="text-xs text-txt-muted hover:text-teal-600 transition-colors">
                Full Cookie Policy
              </Link>
              <button
                onClick={savePreferences}
                className="px-5 py-2.5 min-h-[44px] rounded-lg bg-teal text-white text-sm font-semibold hover:bg-teal-light active:scale-95 transition-all shadow-sm cursor-pointer select-none"
              >
                Save My Preferences
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
