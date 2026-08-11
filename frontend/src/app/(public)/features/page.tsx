import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Users, Home, Sparkles, ShieldCheck, Wallet, Megaphone, Plug2,
  CheckCircle2, ArrowRight, Building2, KeyRound, FileCheck2, CalendarCheck,
} from 'lucide-react';
import { SectionHeader } from '@/components/ui/index';
import { CTASection } from '@/components/home/CTASection';

export const metadata: Metadata = {
  title: 'Features — Property Management, CRM & AI Tools',
  description:
    'Explore NextRoof features for estate and letting agents, landlords and tenants — sales & lettings CRM, property management, Kiki AI, compliance, client accounting, marketing and 40+ integrations in one platform.',
  keywords: [
    'property management software', 'estate agent software', 'lettings CRM',
    'property management dashboard', 'client accounting software', 'property portals',
    'AI property management', 'Kiki AI', 'compliance software', 'nextroof features',
  ],
  alternates: { canonical: '/features' },
};

const STATS = [
  { value: '6',   label: 'Global markets' },
  { value: '40+', label: 'Integrations' },
  { value: '1',   label: 'Platform, end to end' },
];

const CATEGORIES = [
  {
    id: 'crm',
    title: 'Sales & lettings CRM',
    icon: Users,
    desc: 'Track every lead, viewing, offer and tenancy from one pipeline — from first enquiry to signed tenancy.',
    items: [
      { title: 'Lead capture & routing', desc: 'Portal and website leads land in one inbox, scored and auto-assigned to the right agent.' },
      { title: 'Sales progression', desc: 'Move offers through to completion with full chain visibility, tasks and reminders.' },
      { title: 'Viewings & appointments', desc: 'Schedule viewings, send calendar invites and capture feedback instantly.' },
      { title: 'Tenancy conversion', desc: 'Convert a let in minutes with digital paperwork, referencing and deposit handling.' },
    ],
  },
  {
    id: 'management',
    title: 'Property management',
    icon: Home,
    desc: 'Your hub for every rental property, landlord and tenant — tasks, maintenance, compliance and communication.',
    items: [
      { title: 'Property management dashboard', desc: 'See what needs actioning, what is overdue and what is coming up across the whole portfolio.' },
      { title: 'Maintenance reporting', desc: 'Tenants report issues online; track jobs by priority, contractor and cost with audit trails.' },
      { title: 'Inspections', desc: 'Plan and complete periodic and move-in/move-out inspections with photo evidence.' },
      { title: 'Arrears & rent collection', desc: 'Automated rent schedules, arrears tracking and reminders so nothing slips through the gaps.' },
    ],
  },
  {
    id: 'ai',
    title: 'Kiki AI',
    icon: Sparkles,
    desc: 'AI that protects and guides your agency — automatic valuations, descriptions, screening and fraud detection.',
    items: [
      { title: 'AI property descriptions', desc: 'Generate polished, consistent listings in seconds — one click, all portals.' },
      { title: 'AVM & pricing intelligence', desc: 'Instant AI valuations cross-checked against ONS, Land Registry and portal indices.' },
      { title: 'Tenant screening & fraud alerts', desc: 'Reference checks, affordability signals and fraud flags before you commit.' },
      { title: 'Contract & compliance audit', desc: 'AI reads leases and certificates to flag risks and overdue compliance.' },
    ],
  },
  {
    id: 'compliance',
    title: 'Compliance, market-ready',
    icon: ShieldCheck,
    desc: 'Built-in compliance that adapts to each market — evidence it, don\'t just claim it.',
    items: [
      { title: 'Market-specific rules', desc: 'Redress, client money protection, RERA, REAC and PPRA requirements tracked per region.' },
      { title: 'Certificates & renewals', desc: 'Gas Safety, EPC, Right to Rent and inspections monitored with automatic expiry alerts.' },
      { title: 'Renters\' Rights Act tools', desc: 'Notice handling, rent reviews and audit trails aligned to the UK Renters\' Rights Act.' },
      { title: 'Body & industry memberships', desc: 'Propertymark, ARLA, NALA, NRLA and ombudsman compliance with audit-ready evidence.' },
    ],
  },
  {
    id: 'payments',
    title: 'Payments & client accounting',
    icon: Wallet,
    desc: 'Rent in. Payments out. Everything reconciled — from wallets to HMRC-ready reporting.',
    items: [
      { title: 'Payments & wallets', desc: 'Rent collection by card, direct debit and open banking across all six markets.' },
      { title: 'Client accounting', desc: 'Landlord and tenant ledgers, statements and reconciliations — audit-ready without spreadsheets.' },
      { title: 'MTD & tax reporting', desc: 'Making Tax Digital returns and HMRC-compatible reporting built in.' },
      { title: 'Accounting integrations', desc: 'Push ledgers to Xero, Sage, QuickBooks or FreeAgent automatically.' },
    ],
  },
  {
    id: 'marketing',
    title: 'Marketing & portals',
    icon: Megaphone,
    desc: 'Be more strategic about marketing — syndicate listings and reach applicants where they already search.',
    items: [
      { title: 'Portal syndication', desc: 'Publish to Rightmove, Zoopla and OnTheMarket with updates syncing automatically.' },
      { title: 'Smart applicant matching', desc: 'Match applicants to properties instantly, then send matches by email, SMS or WhatsApp.' },
      { title: 'Marketing campaigns', desc: 'Branded emails, social posts and window cards with templates that adapt to any listing.' },
      { title: 'Boosted listings', desc: 'Feature, premium and spotlight boosts with impression and click tracking.' },
    ],
  },
  {
    id: 'insights',
    title: 'Analytics & data',
    icon: CalendarCheck,
    desc: 'Real-time reporting and market data so you can make informed decisions faster.',
    items: [
      { title: 'Reporting suite', desc: 'Customisable, automated reports across portfolio, compliance, arrears and maintenance.' },
      { title: 'Market data enrichment', desc: 'ONS, Land Registry, crime, flood risk, broadband and council tax on every property.' },
      { title: 'Portfolio analytics', desc: 'Yield, occupancy and performance dashboards across branches and markets.' },
      { title: 'Exportable reports', desc: 'PDF, CSV and Excel exports for vendors, landlords and regulators.' },
    ],
  },
];

export default function FeaturesPage() {
  return (
    <>
      <SectionHeader
        preheading="Product"
        title="Everything your agency needs, all in one place"
        subtitle="Sales, lettings, property management, compliance, client accounting and marketing — with AI and 40+ integrations built in."
        variant="dark"
      >
        <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
          {STATS.map(s => (
            <div key={s.label} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10">
              <span className="text-2xl font-bold" style={{ color: '#2DD4BF' }}>{s.value}</span>
              <span className="text-xs text-white/70">{s.label}</span>
            </div>
          ))}
        </div>
      </SectionHeader>

      {CATEGORIES.map((cat, i) => (
        <section key={cat.id} className={i % 2 === 1 ? 'sec sec-alt' : 'sec'}>
          <div className="w">
            <div className="grid lg:grid-cols-[1fr_2fr] gap-10 lg:gap-16 items-start">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center mb-4">
                  <cat.icon className="w-6 h-6 text-teal-600" aria-hidden="true" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mb-3">{cat.title}</h2>
                <p className="text-slate-500 leading-relaxed">{cat.desc}</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-5">
                {cat.items.map(item => (
                  <div key={item.title} className="card card-hover p-5">
                    <CheckCircle2 className="w-5 h-5 text-teal-600 mb-3" aria-hidden="true" />
                    <h3 className="font-bold text-slate-900 mb-1.5">{item.title}</h3>
                    <p className="text-sm text-slate-500 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ))}

      {/* Integrations ecosystem */}
      <section className="sec">
        <div className="w">
          <div className="rounded-3xl overflow-hidden" style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
            <div className="p-8 sm:p-12 grid lg:grid-cols-[1fr_1fr] gap-8 items-center">
              <div className="text-white">
                <Plug2 className="w-8 h-8 mb-4" style={{ color: '#2DD4BF' }} aria-hidden="true" />
                <h2 className="text-3xl font-bold mb-3">One platform, 40+ integrations</h2>
                <p className="text-white/70 leading-relaxed mb-6">
                  Portals, accounting, compliance bodies, communications, CRM and market data — connected and kept in sync automatically.
                </p>
                <div className="flex flex-wrap gap-2 mb-6">
                  {['Rightmove', 'Zoopla', 'OnTheMarket', 'Xero', 'Sage', 'QuickBooks', 'Propertymark', 'Trustpilot'].map(p => (
                    <span key={p} className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-sm font-medium">{p}</span>
                  ))}
                </div>
                <Link href="/integrations" className="inline-flex items-center gap-2 bg-white text-slate-900 font-bold px-6 py-3 rounded-xl hover:bg-teal-50 transition-colors">
                  Explore integrations <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { icon: Building2, title: 'One solution', desc: 'Sales, lettings, management and accounts together.' },
                  { icon: KeyRound, title: 'No hidden fees', desc: 'Transparent pricing, no user minimums.' },
                  { icon: FileCheck2, title: 'Easy compliance', desc: 'Automated checks, audit trails and reminders.' },
                  { icon: Plug2, title: 'Extensible API', desc: 'Developer-friendly platform for agencies of every size.' },
                ].map(f => (
                  <div key={f.title} className="bg-white/5 border border-white/10 rounded-2xl p-5">
                    <f.icon className="w-5 h-5 mb-3" style={{ color: '#2DD4BF' }} aria-hidden="true" />
                    <h3 className="font-bold text-white text-sm mb-1">{f.title}</h3>
                    <p className="text-xs text-white/60 leading-relaxed">{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <CTASection />
    </>
  );
}
