import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Partners & Integrations',
  description: 'NextRoof partners with Stripe, Paystack, open banking providers, credit bureaus, identity verification platforms and market data providers to power global property management.',
  keywords: ['nextroof integrations', 'proptech partners', 'property software integrations', 'Stripe property payments', 'open banking rent collection', 'Paystack'],
  alternates: { canonical: '/partners' },
};

export default function PartnersPage() {
  const partners = [
    { name: 'Stripe', category: 'Payments', desc: 'Card payments, standing orders, and open banking-powered rent collection.' },
    { name: 'Paystack', category: 'Payments (Africa)', desc: 'Local payment rails for Nigeria, Ghana, Kenya and South Africa.' },
    { name: '360dialog', category: 'Communications', desc: 'WhatsApp Business API for automated rent reminders and tenant communications.' },
    { name: 'Twilio', category: 'Communications', desc: 'SMS fallback and WhatsApp messaging across all six markets.' },
    { name: 'Onfido', category: 'Identity & KYC', desc: 'Document verification and biometric identity checks for tenant onboarding.' },
    { name: 'TrueLayer', category: 'Open Banking', desc: 'Bank account verification and affordability checks via open banking.' },
    { name: 'Companies House', category: 'KYB', desc: 'Automated company verification for landlord and agency onboarding.' },
    { name: 'SendGrid', category: 'Email', desc: 'Transactional email for documents, receipts and platform notifications.' },
  ];
  return (
    <main className="max-w-5xl mx-auto px-4 py-20">
      <div className="text-center mb-14">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-4">Partners & Integrations</h1>
        <p className="text-lg text-slate-600">nextroof connects to the tools that power modern property management.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {partners.map(p => (
          <div key={p.name} className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-teal-300 hover:shadow-sm transition-all">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center text-slate-700 font-bold text-sm flex-shrink-0">{p.name[0]}</div>
              <div><h3 className="font-bold text-slate-900">{p.name}</h3><span className="text-xs text-teal-600 font-semibold">{p.category}</span></div>
            </div>
            <p className="text-sm text-slate-600">{p.desc}</p>
          </div>
        ))}
      </div>
      <div className="mt-16 text-center p-10 bg-slate-50 rounded-3xl border border-slate-200">
        <h2 className="text-2xl font-extrabold text-slate-900 mb-3">Become a partner</h2>
        <p className="text-slate-600 mb-6">Integrate your property technology with nextroof&apos;s 6-market platform.</p>
        <a href="/contact" className="inline-flex items-center gap-2 bg-navy text-white font-semibold px-6 py-3 rounded-xl hover:bg-slate-800 transition-colors">Contact partnerships team</a>
      </div>
    </main>
  );
}
