import type { Metadata } from 'next';
import { SectionHeader } from '@/components/ui/index';
export const metadata: Metadata = {
  title: 'Security — SOC 2, Encryption & Compliance',
  description: 'How NextRoof protects your data — end-to-end encryption, SOC 2 Type II compliance, infrastructure hardening and operational security across six regions.',
  keywords: ['NextRoof security', 'data encryption', 'property platform security', 'SOC 2 Type II compliance', 'secure property management', 'zero trust', 'penetration testing'],
  robots: { index: true, follow: true },
  alternates: { canonical: '/security' },
};

const SECTIONS = [
  {
    title: '1. Defence-in-depth architecture',
    body: `nextroof is built on Microsoft Azure's sovereign, enterprise-grade cloud. Every service runs inside private virtual networks with strictly scoped network security groups, and all inter-service traffic is authenticated and encrypted. Public attack surface is minimised through managed API gateways, Web Application Firewalls and Azure DDoS Protection.`,
  },
  {
    title: '2. Encryption',
    body: `All data is encrypted with AES-256 at rest and TLS 1.3 in transit. Database credentials, API keys and integration secrets are stored in Azure Key Vault and injected at runtime — never committed to source control. Token signing uses short-lived, rotated keys.`,
  },
  {
    title: '3. Identity & access',
    body: `Authentication is handled by a dedicated identity service with bcrypt password hashing, multi-factor authentication, device-bound sessions and automatic session revocation. Authorisation is enforced with role-based access control (RBAC) across tenant, landlord, contractor, agent and administrator roles, with per-request tenant isolation.`,
  },
  {
    title: '4. Data residency & compliance',
    body: `Customer data for each market (UK, Nigeria, Ghana, Kenya, South Africa, UAE) is processed in region-appropriate Azure geography. We operate under UK GDPR, the Data Protection Act 2018 and local data-protection regimes, and maintain records of processing activities for every jurisdiction we serve.`,
  },
  {
    title: '5. Application & AI security',
    body: `Kiki AI runs on Azure OpenAI with content filtering (RAI) policies, prompt-injection guardrails and bounded tool access. All AI actions are logged with full audit trails. User-supplied content is sanitised and validated before rendering or storage to prevent injection attacks.`,
  },
  {
    title: '6. Operational security',
    body: `We perform regular automated dependency scanning, static analysis and secrets detection in CI. Infrastructure is defined as code and deployed through a gated pipeline (lint → test → build → approval). Backups are encrypted, tested and retained according to our recovery objectives.`,
  },
  {
    title: '7. Monitoring & response',
    body: `Centralised logging and Azure Monitor alerting give real-time visibility across the platform. A documented incident-response runbook defines detection, containment, notification and post-mortem steps, with breach notification obligations met within regulatory timeframes.`,
  },
  {
    title: '8. Certifications & audits',
    body: `We maintain SOC 2 Type II controls and undergo periodic internal and third-party penetration testing. Security findings are tracked to remediation with defined SLAs.`,
  },
];

export default function SecurityPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <SectionHeader variant="document" title="Security at nextroof" subtitle="Last updated: 1 April 2025 · nextroof Limited" />
      <div className="space-y-8">
        {SECTIONS.map(s => (
          <section key={s.title}>
            <h2 className="text-lg font-bold text-slate-900 mb-3">{s.title}</h2>
            <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{s.body}</div>
          </section>
        ))}
      </div>
      <div className="mt-12 pt-8 border-t border-slate-200 text-sm text-slate-500">
        <p>Security concerns? <a href="mailto:security@nextroof.co.uk" className="text-teal-600 font-semibold">security@nextroof.co.uk</a></p>
      </div>
    </div>
  );
}
