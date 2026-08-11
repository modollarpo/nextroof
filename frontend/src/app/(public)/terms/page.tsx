import type { Metadata } from 'next';
import { SectionHeader } from '@/components/ui/index';
export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'NextRoof Terms of Service — the agreement governing use of the NextRoof property platform across all supported regions.',
  keywords: ['terms of service', 'NextRoof terms', 'user agreement', 'platform terms', 'property platform agreement'],
  robots: { index: true, follow: true },
  alternates: { canonical: '/terms' },
};

const SECTIONS = [
  { title: '1. Acceptance',
    body: `By creating an account or using nextroof, you agree to these Terms. If you are using nextroof on behalf of a business, you represent that you have authority to bind that business. These Terms apply across all nextroof products: web app, mobile app, and API.` },
  { title: '2. The service',
    body: `nextroof provides a property management platform for agents, landlords, tenants, and contractors. Features include property listings, tenancy management, rent collection, AI-powered insights, and contractor management. We may add, modify, or remove features at any time with notice.` },
  { title: '3. Your account',
    body: `You must be at least 18 years old to use nextroof. You are responsible for maintaining the security of your account credentials. Notify us immediately at security@nextroof.co.uk if you believe your account has been compromised. You may not share accounts or create multiple accounts for the same person.` },
  { title: '4. Agent and agency terms',
    body: `Agents using nextroof must hold the appropriate licence (ARLA Propertymark, NAEA, or equivalent). You are responsible for ensuring all properties listed comply with UK housing legislation including the Housing Act 2004, Homes (Fitness for Human Habitation) Act 2018, and all applicable HMO regulations. nextroof is a technology platform — it is not a regulated property agent and does not provide legal or financial advice.` },
  { title: '5. Landlord obligations',
    body: `Landlords are solely responsible for compliance with all legal obligations including but not limited to: Gas Safety (annual certificate), Electrical Safety (EICR every 5 years), Energy Performance Certificate, deposit protection (within 30 days), Right to Rent checks, and HMO licensing where applicable. nextroof's compliance tracking tools are a convenience — they do not constitute legal advice.` },
  { title: '6. Payments',
    body: `Rent and fee payments are processed by Stripe (UK/Global) or Paystack (Africa). nextroof does not store card numbers. Payment disputes must first be attempted to resolve through nextroof's resolution process before escalating to your payment provider. For diaspora transfers, exchange rates are live market rates at time of transfer — nextroof charges a 0.5% fee, transparently disclosed.` },
  { title: '7. AI features (Kiki)',
    body: `Kiki AI provides insights including rental valuations (AVM), arrears predictions, and lead scoring. These are AI-generated estimates — not professional valuations or legal advice. Decisions based on Kiki outputs remain your responsibility. Kiki AVM is not a formal RICS valuation.` },
  { title: '8. Blockchain documents',
    body: `Documents anchored to the Polygon blockchain via nextroof's Digital Handshake feature are designed for verification purposes. A blockchain hash confirms document integrity at the time of signing — it does not constitute legal enforceability in all jurisdictions. You should obtain independent legal advice for high-value agreements.` },
  { title: '9. Intellectual property',
    body: `nextroof Limited owns all IP in the platform. You retain ownership of data you upload. By uploading content (photos, documents, descriptions), you grant nextroof a licence to host and serve that content for the purpose of operating the service.` },
  { title: '10. Prohibited use',
    body: `You may not use nextroof to: list properties you do not have legal authority to let or sell, discriminate unlawfully against applicants, engage in money laundering or financial crime, scrape or systematically extract data, attempt to reverse-engineer or compromise platform security, or impersonate another person or entity.` },
  { title: '11. Liability',
    body: `nextroof's liability is limited to the subscription fees paid in the preceding 12 months. We are not liable for indirect or consequential losses. We do not guarantee uninterrupted service but target 99.9% uptime. Nothing in these Terms limits liability for fraud, death, or personal injury caused by our negligence.` },
  { title: '12. Termination',
    body: `Either party may terminate with 30 days' notice. nextroof may suspend accounts immediately for serious breach (fraud, illegal activity, repeated payment failure). On termination, you retain the right to export your data for 30 days. After 30 days, data is deleted per our retention schedule.` },
  { title: '13. Governing law',
    body: `These Terms are governed by the laws of England and Wales. Any disputes are subject to the exclusive jurisdiction of the courts of England and Wales.` },
];

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <SectionHeader variant="document" title="Terms of Service" subtitle="Last updated: 1 April 2025 · nextroof Limited · Registered in England & Wales" />
      <div className="space-y-8">
        {SECTIONS.map(s => (
          <section key={s.title}>
            <h2 className="text-lg font-bold text-slate-900 mb-3">{s.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{s.body}</p>
          </section>
        ))}
      </div>
      <div className="mt-12 pt-8 border-t border-slate-200 text-sm text-slate-500">
        <p>Questions about these terms? <a href="mailto:legal@nextroof.co.uk" className="text-teal-600 font-semibold">legal@nextroof.co.uk</a></p>
      </div>
    </div>
  );
}
