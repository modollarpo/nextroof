import type { Metadata } from 'next';
import { SectionHeader } from '@/components/ui/index';
export const metadata: Metadata = {
  title: 'Privacy Policy — Data Protection & GDPR',
  description: 'How NextRoof collects, uses and protects personal data under UK GDPR, POPIA, NDPR and international data protection law — your rights and privacy controls explained.',
  keywords: ['privacy policy', 'data protection', 'GDPR compliance', 'NextRoof privacy', 'personal data', 'POPIA', 'NDPR', 'privacy controls'],
  robots: { index: true, follow: true },
  alternates: { canonical: '/privacy' },
};

const SECTIONS = [
  {
    title: '1. Who we are',
    body: `nextroof Limited is the Data Controller for personal data processed through the nextroof platform. We are registered with the Information Commissioner's Office (ICO) in the United Kingdom.

Contact: privacy@nextroof.co.uk · nextroof Limited, 20 Farringdon Road, London EC1M 3HE`,
  },
  {
    title: '2. What data we collect',
    body: `We collect the following categories of personal data:

Identity data: name, date of birth, nationality, government ID (for KYC/Right to Rent checks)
Contact data: email address, phone number, postal address
Financial data: bank account details (via open banking), transaction history, payment methods
Property data: tenancy agreements, inspection reports, maintenance records
Usage data: how you interact with the platform, device information, IP address
Communications: messages sent via the platform, support requests
AI-generated data: Kiki AI predictions, lead scores, risk assessments based on your activity`,
  },
  {
    title: '3. Legal basis for processing',
    body: `We process your data under the following legal bases:

Contract performance: processing necessary to provide the nextroof service (tenancy management, rent collection, contractor matching)
Legal obligation: compliance with UK law — Right to Rent checks, anti-money laundering, HMRC reporting
Legitimate interests: fraud prevention, platform security, product improvement
Consent: marketing communications, optional analytics (you can withdraw consent at any time)`,
  },
  {
    title: '4. How we use your data',
    body: `Your data is used to:
• Manage tenancy agreements, rent collection and property maintenance
• Verify your identity and right to rent
• Process payments and financial transactions
• Power Kiki AI features including arrears prediction, lead scoring and rental valuations
• Send transactional notifications (rent reminders, maintenance updates, compliance alerts)
• Meet legal and regulatory obligations
• Detect and prevent fraud`,
  },
  {
    title: '5. Who we share data with',
    body: `We share data with the following categories of third parties, all operating under data processing agreements:

Payment processors: Stripe (UK/Global), Paystack (Africa) — for rent and fee processing
Identity verification: Onfido, SumSub — for KYC and Right to Rent checks
Open banking: TrueLayer — for affordability verification (tenant consent required)
Cloud infrastructure: Microsoft Azure (UK South region) — hosting and storage
AI providers: OpenAI, Anthropic — for Kiki AI features
Communications: Twilio, SendGrid, 360dialog — for SMS, email, WhatsApp notifications
Blockchain: Polygon network — for document anchoring (document hash only, not personal data)

We do not sell your personal data to third parties.`,
  },
  {
    title: '6. International transfers',
    body: `nextroof operates across 6 markets. When you use features relating to Nigeria, Ghana, Kenya, South Africa, or UAE, data may be transferred to those jurisdictions. All international transfers are made under appropriate safeguards (UK Standard Contractual Clauses or adequacy decisions where available).`,
  },
  {
    title: '7. Retention',
    body: `We retain personal data for as long as necessary for the purpose it was collected, or as required by law:

Active account data: retained for the duration of your account
Tenancy records: 6 years from tenancy end (UK Landlord & Tenant Act)
Financial records: 7 years (HMRC)
Identity verification: 5 years (anti-money laundering regulations)
Audit logs: 3 years (fraud prevention, anonymised)
Marketing data: until consent is withdrawn`,
  },
  {
    title: '8. Your rights',
    body: `Under UK GDPR, you have the right to:

• Access your data (Subject Access Request — Art. 15)
• Correct inaccurate data (Art. 16)
• Erase your data (Right to Be Forgotten — Art. 17)
• Restrict processing (Art. 18)
• Data portability (Art. 20)
• Object to processing (Art. 21)
• Withdraw consent at any time

To exercise your rights, visit your account's Privacy & Data Rights page or email privacy@nextroof.co.uk. We respond within 30 days.`,
  },
  {
    title: '9. Cookies',
    body: `We use essential cookies for authentication and security, and optional analytics cookies (with consent). See our Cookie Policy for full details.`,
  },
  {
    title: '10. Security',
    body: `We protect your data with: AES-256 encryption at rest, TLS 1.3 in transit, role-based access control, multi-factor authentication, regular penetration testing, and SOC 2 Type II audit (in progress).`,
  },
  {
    title: '11. Complaints',
    body: `If you have concerns about how we process your data, contact our Data Protection Officer at privacy@nextroof.co.uk. You also have the right to lodge a complaint with the ICO at ico.org.uk.`,
  },
  {
    title: '12. Changes',
    body: `We may update this policy. We will notify you of significant changes by email or in-app notification. The "Last updated" date below reflects the current version.`,
  },
];

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <SectionHeader variant="document" title="Privacy Policy" subtitle="Last updated: 1 April 2025 · nextroof Limited" />
      <div className="space-y-8">
        {SECTIONS.map(s => (
          <section key={s.title}>
            <h2 className="text-lg font-bold text-slate-900 mb-3">{s.title}</h2>
            <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{s.body}</div>
          </section>
        ))}
      </div>
      <div className="mt-12 pt-8 border-t border-slate-200 text-sm text-slate-500">
        <p>Questions? <a href="mailto:privacy@nextroof.co.uk" className="text-teal-600 font-semibold">privacy@nextroof.co.uk</a></p>
        <p className="mt-1">ICO Registration: {process.env.NEXT_PUBLIC_ICO_REGISTRATION_NUMBER || 'ZB123456'}</p>
      </div>
    </div>
  );
}
