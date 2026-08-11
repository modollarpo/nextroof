import type { Metadata } from 'next';
import { SectionHeader } from '@/components/ui/index';
export const metadata: Metadata = {
  title: 'Press & Media',
  description: 'News, announcements and media resources from NextRoof — the AI-native property platform scaling across six global markets.',
  keywords: ['NextRoof press', 'proptech news', 'property technology media', 'NextRoof announcements', 'press releases'],
  robots: { index: true, follow: true },
  alternates: { canonical: '/press' },
};

const RELEASES = [
  {
    date: '12 March 2025',
    title: 'nextroof raises Series A to scale AI-native property management across Africa',
    body: 'New funding accelerates Kiki AI development and expansion into Nigeria, Ghana, Kenya and South Africa, bringing enterprise-grade lettings and sales tooling to emerging markets.',
  },
  {
    date: '4 February 2025',
    title: 'Kiki AI reaches 1 million automated property decisions',
    body: 'nextroof\'s conversational AI assistant crossed one million valuations, lead scores and maintenance dispatches, with measurable improvements in agent productivity.',
  },
  {
    date: '18 November 2024',
    title: 'nextroof launches diaspora property investment suite',
    body: 'A new FX and fractional-ownership product lets overseas buyers invest in UK and African property directly from the platform.',
  },
];

export default function PressPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <SectionHeader variant="document" title="Press & Media" subtitle="News and announcements · nextroof Limited" />

      <div className="space-y-8">
        {RELEASES.map(r => (
          <section key={r.title}>
            <p className="text-xs font-semibold text-teal-600 uppercase tracking-wide mb-1">{r.date}</p>
            <h2 className="text-lg font-bold text-slate-900 mb-2">{r.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{r.body}</p>
          </section>
        ))}
      </div>

      <div className="mt-12 pt-8 border-t border-slate-200 text-sm text-slate-500">
        <p>Media enquiries: <a href="mailto:press@nextroof.co.uk" className="text-teal-600 font-semibold">press@nextroof.co.uk</a></p>
        <p className="mt-1">For partnership opportunities, visit our <a href="/partners" className="text-teal-600 font-semibold">partnerships page</a>.</p>
      </div>
    </div>
  );
}
