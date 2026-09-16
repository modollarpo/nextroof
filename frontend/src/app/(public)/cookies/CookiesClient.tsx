'use client';

import Link from 'next/link';
import { Settings } from 'lucide-react';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';

const COOKIE_TABLE = [
  { name: 'nr_session', type: 'Essential', duration: 'Session', purpose: 'Authentication session token. Required for login and core platform functionality.', source: 'First-party' },
  { name: 'nr_refresh', type: 'Essential', duration: '30 days', purpose: 'JWT refresh token for persistent login. Allows you to remain signed in across browser sessions.', source: 'First-party' },
  { name: 'nr_csrf', type: 'Essential', duration: 'Session', purpose: 'CSRF protection token. Prevents cross-site request forgery attacks on form submissions.', source: 'First-party' },
  { name: 'nr_consent', type: 'Essential', duration: '1 year', purpose: 'Stores your cookie consent preferences so we respect your choices across visits.', source: 'First-party' },
  { name: 'nr_prefs', type: 'Functional', duration: '1 year', purpose: 'Remembers sidebar state, theme, and layout preferences for a personalised experience.', source: 'First-party' },
  { name: 'nr_market', type: 'Functional', duration: '1 year', purpose: 'Remembers your selected market (UK, NG, GH, KE, ZA, UAE) so content is relevant to your region.', source: 'First-party' },
  { name: 'nr_lang', type: 'Functional', duration: '1 year', purpose: 'Stores your language preference across the platform.', source: 'First-party' },
  { name: 'nr_recent', type: 'Functional', duration: '30 days', purpose: 'Tracks recently viewed properties so you can quickly return to them.', source: 'First-party' },
  { name: '_nr_analytics', type: 'Analytics', duration: '2 years', purpose: 'Anonymous usage analytics to improve the platform. Tracks page views, feature usage, and error rates. Requires consent.', source: 'First-party' },
  { name: 'plausible_*', type: 'Analytics', duration: 'Session', purpose: 'Privacy-first website analytics (Plausible). No personal data collected. Requires consent.', source: 'Third-party (Plausible)' },
  { name: '_fbp', type: 'Marketing', duration: '90 days', purpose: 'Facebook tracking pixel for ad attribution and retargeting. Requires consent.', source: 'Third-party (Meta)' },
  { name: '_gcl_*', type: 'Marketing', duration: '90 days', purpose: 'Google Ads conversion tracking. Requires consent.', source: 'Third-party (Google)' },
  { name: 'li_fat_id', type: 'Marketing', duration: '90 days', purpose: 'LinkedIn Insight Tag for B2B ad attribution. Requires consent.', source: 'Third-party (LinkedIn)' },
];

const TYPE_STYLES: Record<string, string> = {
  Essential:  'bg-green-50 text-green-700 border-green-200',
  Functional: 'bg-blue-50 text-blue-700 border-blue-200',
  Analytics:  'bg-amber-50 text-amber-700 border-amber-200',
  Marketing:  'bg-purple-50 text-purple-700 border-purple-200',
};

export function CookiesClient() {
  const { consent, hasInteracted } = useCookieConsent();

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
      {/* Header */}
      <div className="mb-10">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mb-2">Cookie Policy</h1>
            <p className="text-sm text-slate-500">Last updated: 14 July 2026 · NextRoof Limited</p>
          </div>
          <Link
            href="/cookies/preferences"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-50 text-teal-700 text-sm font-semibold hover:bg-teal-100 transition-colors border border-teal-200"
          >
            <Settings className="w-4 h-4" />
            Manage Preferences
          </Link>
        </div>
      </div>

      {/* Introduction */}
      <section className="mb-10">
        <p className="text-sm text-slate-600 leading-relaxed mb-4">
          NextRoof uses cookies and similar technologies to provide authentication, remember your preferences, and (with your consent) analyse usage to improve the platform. This policy explains what cookies we use, why we use them, and how you can control them.
        </p>
        <p className="text-sm text-slate-600 leading-relaxed">
          This Cookie Policy should be read alongside our{' '}
          <Link href="/privacy" className="text-teal-600 font-medium hover:underline">Privacy Policy</Link>{' '}
          and{' '}
          <Link href="/terms" className="text-teal-600 font-medium hover:underline">Terms of Service</Link>.
        </p>
      </section>

      {/* What are cookies */}
      <section className="mb-10">
        <h2 className="text-lg font-bold text-slate-900 mb-3">What are cookies?</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Cookies are small text files placed on your device when you visit a website. They are widely used to make websites work efficiently and to provide information to website owners. We also use similar technologies such as local storage and tracking pixels, which are covered by this policy.
        </p>
      </section>

      {/* How we use cookies */}
      <section className="mb-10">
        <h2 className="text-lg font-bold text-slate-900 mb-3">How we use cookies</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { cat: 'Strictly Necessary', color: 'green', desc: 'Required for core platform functionality including authentication, security, and load balancing. These cannot be disabled.' },
            { cat: 'Functional', color: 'blue', desc: 'Remember your preferences such as market selection, language, and layout settings to personalise your experience.' },
            { cat: 'Analytics', color: 'amber', desc: 'Help us understand how you use the platform so we can fix bugs, improve features, and optimise performance. Requires consent.' },
            { cat: 'Marketing', color: 'purple', desc: 'Used by advertising partners to deliver relevant ads and measure campaign effectiveness. Requires consent.' },
          ].map(item => (
            <div key={item.cat} className={`rounded-xl border p-4 bg-${item.color}-50 border-${item.color}-200`}>
              <h3 className={`text-sm font-semibold text-${item.color}-800 mb-1`}>{item.cat}</h3>
              <p className={`text-xs text-${item.color}-700 leading-relaxed`}>{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Your current choices */}
      {hasInteracted && consent && (
        <section className="mb-10 p-5 rounded-2xl bg-slate-50 border border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Your Current Choices</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Essential', value: true },
              { label: 'Functional', value: consent.functional },
              { label: 'Analytics', value: consent.analytics },
              { label: 'Marketing', value: consent.marketing },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-2 text-xs">
                <span className={`w-2 h-2 rounded-full ${item.value ? 'bg-green-500' : 'bg-slate-300'}`} />
                <span className="text-slate-600">{item.label}:</span>
                <span className={`font-semibold ${item.value ? 'text-green-700' : 'text-slate-500'}`}>
                  {item.value ? 'On' : 'Off'}
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-3">
            Last updated: {new Date(consent.timestamp).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
          <Link href="/cookies/preferences" className="inline-block mt-3 text-xs text-teal-600 font-semibold hover:underline">
            Change preferences
          </Link>
        </section>
      )}

      {/* Cookie table */}
      <section className="mb-10">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Full Cookie List</h2>
        <p className="text-sm text-slate-500 mb-4">The table below lists all cookies set by NextRoof and third-party services integrated into the platform.</p>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {['Cookie', 'Category', 'Duration', 'Purpose', 'Source'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COOKIE_TABLE.map((c, i) => (
                <tr key={c.name} className={`border-b border-slate-100 last:border-0 ${i % 2 === 0 ? '' : 'bg-slate-50/50'}`}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">{c.name}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${TYPE_STYLES[c.type]}`}>{c.type}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{c.duration}</td>
                  <td className="px-4 py-3 text-slate-600 text-xs leading-relaxed max-w-xs">{c.purpose}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">{c.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Third party cookies */}
      <section className="mb-10">
        <h2 className="text-lg font-bold text-slate-900 mb-3">Third-Party Cookies</h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-3">
          Some cookies are set by third-party services that appear on our pages. We do not control these cookies. Please refer to the relevant third party&apos;s privacy policy for more information:
        </p>
        <ul className="text-sm text-slate-600 space-y-2 ml-4">
          <li className="list-disc"><strong>Meta (Facebook/Instagram):</strong> Ad tracking and retargeting — <a href="https://www.facebook.com/privacy/explanation" target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline">Meta Privacy Policy</a></li>
          <li className="list-disc"><strong>Google (Ads/Analytics):</strong> Conversion tracking and analytics — <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline">Google Privacy Policy</a></li>
          <li className="list-disc"><strong>LinkedIn:</strong> B2B ad attribution — <a href="https://www.linkedin.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline">LinkedIn Privacy Policy</a></li>
          <li className="list-disc"><strong>Plausible Analytics:</strong> Privacy-first analytics (no personal data) — <a href="https://plausible.io/privacy" target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline">Plausible Privacy Policy</a></li>
        </ul>
      </section>

      {/* Managing cookies */}
      <section className="mb-10">
        <h2 className="text-lg font-bold text-slate-900 mb-3">Managing Cookies in Your Browser</h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-3">
          You can also control cookies through your browser settings. Most browsers allow you to block or delete cookies. However, blocking essential cookies may prevent the platform from functioning correctly.
        </p>
        <ul className="text-sm text-slate-600 space-y-1.5 ml-4">
          <li className="list-disc"><a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline">Google Chrome</a></li>
          <li className="list-disc"><a href="https://support.mozilla.org/en-US/kb/cookies-information-websites-store-on-your-computer" target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline">Mozilla Firefox</a></li>
          <li className="list-disc"><a href="https://support.apple.com/guide/safari/manage-cookies-sfri11471/mac" target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline">Apple Safari</a></li>
          <li className="list-disc"><a href="https://support.microsoft.com/en-us/microsoft-edge/delete-cookies-in-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09" target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline">Microsoft Edge</a></li>
        </ul>
      </section>

      {/* Do Not Track */}
      <section className="mb-10">
        <h2 className="text-lg font-bold text-slate-900 mb-3">Do Not Track (DNT)</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          NextRoof respects the Do Not Track (DNT) browser setting. When DNT is enabled, we disable all non-essential cookies by default and do not load any marketing or analytics scripts unless you explicitly consent.
        </p>
      </section>

      {/* Children */}
      <section className="mb-10">
        <h2 className="text-lg font-bold text-slate-900 mb-3">Children&apos;s Privacy</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          NextRoof is not directed at children under 16. We do not knowingly set cookies for users under 16. If you believe a child has provided personal data to us, please contact privacy@nextroof.co.uk.
        </p>
      </section>

      {/* Changes */}
      <section className="mb-10">
        <h2 className="text-lg font-bold text-slate-900 mb-3">Changes to This Policy</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          We may update this Cookie Policy from time to time. Significant changes will be communicated via email or in-app notification. The &ldquo;Last updated&rdquo; date at the top reflects the current version.
        </p>
      </section>

      {/* Contact */}
      <section className="p-6 rounded-2xl bg-slate-50 border border-slate-200">
        <h2 className="text-lg font-bold text-slate-900 mb-2">Questions about cookies?</h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-3">
          If you have any questions about our use of cookies, please contact our Data Protection Officer:
        </p>
        <div className="text-sm text-slate-700">
          <p><strong>Email:</strong> <a href="mailto:privacy@nextroof.co.uk" className="text-teal-600 font-medium hover:underline">privacy@nextroof.co.uk</a></p>
          <p className="mt-1"><strong>Post:</strong> NextRoof Limited, 20 Farringdon Road, London EC1M 3HE</p>
          <p className="mt-1"><strong>ICO Registration:</strong> {process.env.NEXT_PUBLIC_ICO_REGISTRATION_NUMBER || 'ZB123456'}</p>
        </div>
      </section>
    </main>
  );
}
