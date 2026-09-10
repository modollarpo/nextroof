import type { Metadata } from 'next';
import { SectionHeader } from '@/components/ui/index';

export const metadata: Metadata = {
  title: 'About NextRoof — AI-Powered Property Platform',
  description: 'NextRoof is the AI-powered property platform for estate and letting agents, landlords and tenants across the UK, Nigeria, Ghana, Kenya, South Africa and UAE. Meet the team.',
  keywords: ['about NextRoof', 'proptech company', 'property platform', 'AI real estate', 'enterprise property management', 'NextRoof mission', 'property technology team'],
  alternates: { canonical: '/about' },
};

const TEAM = [
  { name: 'Dolapo Ariyo', role: 'Chief Executive Officer', region: 'NG', initials: 'DA', linkedin: 'https://linkedin.com/in/dolapoariyo' },
  { name: 'Open', role: 'Chief Technology Officer', region: 'GB', initials: '+' },
  { name: 'Open', role: 'Head of Africa Markets',   region: 'GH', initials: '+' },
  { name: 'Open', role: 'Chief Product Officer',    region: 'US', initials: '+' },
  { name: 'Open', role: 'Head of East Africa',      region: 'KE', initials: '+' },
  { name: 'Open', role: 'Head of Southern Africa',  region: 'ZA', initials: '+' },
];

const REGIONS = [
  { flag: 'GB', name: 'United Kingdom', stat: '80,000+ listings' },
  { flag: 'NG', name: 'Nigeria',         stat: '45,000+ listings' },
  { flag: 'GH', name: 'Ghana',           stat: '18,000+ listings' },
  { flag: 'KE', name: 'Kenya',           stat: '22,000+ listings' },
  { flag: 'ZA', name: 'South Africa',    stat: '31,000+ listings' },
  { flag: 'US', name: 'United States',   stat: '26,000+ listings' },
];

const STATS = [
  { value: '222,000+', label: 'Active listings' },
  { value: '6',        label: 'Countries' },
  { value: '98.3%',    label: 'AVM accuracy' },
  { value: '£4.2B',    label: 'Properties managed' },
];

const INVESTORS = ['Sequoia', 'a16z', 'Founders Fund', 'Y Combinator', 'Kleiner Perkins', 'Benchmark'];

export default function AboutPage() {
  return (
    <div className="animate-fade-in">
      <SectionHeader variant="dark" preheading="About NextRoof" title="Redefining property across emerging markets" subtitle="NextRoof combines AI-powered intelligence, blockchain security, and deep local market expertise to make property transactions safer, faster, and fairer — across 6 countries." />

      {/* Stats */}
      <section className="sec bg-white border-b border-slate-200">
        <div className="w grid grid-cols-2 sm:grid-cols-4 gap-8">
          {STATS.map(({ value, label }) => (
            <div key={label} className="text-center">
              <p className="text-3xl font-bold text-[rgb(var(--nr-navy))] tabular-nums">{value}</p>
              <p className="text-sm text-slate-500 mt-1">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Mission */}
      <section className="sec">
        <div className="w grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Our mission</h2>
            <p className="text-slate-600 leading-relaxed mb-4">
              Property is the single largest financial transaction most people will ever make.
              Yet in most markets, it remains opaque, slow, and plagued by fraud. We built NextRoof
              to change that — starting with the markets where the problem is most acute.
            </p>
            <p className="text-slate-600 leading-relaxed">
              Our AI engine, Kiki, provides automated valuations accurate to within 3% of market
              price, detects listing fraud before it reaches buyers, and predicts arrears risk
              months before it materialises — giving landlords and agents the intelligence they
              need to make confident decisions.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {REGIONS.map(({ flag, name, stat }) => (
              <div key={name} className="card p-4">
                <p className="text-2xl mb-2">{flag}</p>
                <p className="text-sm font-semibold text-slate-900">{name}</p>
                <p className="text-xs text-[rgb(var(--nr-teal))] font-medium mt-0.5">{stat}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="sec sec-alt bg-[rgb(var(--surface-subtle))]">
        <div className="w">
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Leadership team</h2>
          <p className="text-slate-500 mb-10">Built by people who understand both property and technology — across every market we serve.</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
            {TEAM.map(({ name, role, region, initials, linkedin }) => (
              <a key={role} href={linkedin} target={linkedin ? '_blank' : undefined} rel={linkedin ? 'noopener noreferrer' : undefined}
                className="card p-5 text-center block">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-xl font-bold mx-auto mb-3"
                  style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
                  {initials}
                </div>
                <p className="text-sm font-semibold text-slate-900">{name}</p>
                <p className="text-xs text-slate-500 mt-0.5">{role}</p>
                <span className="badge badge-slate mt-2">{region}</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Investors */}
      <section className="sec">
        <div className="w text-center">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-8">Backed by world-class investors</p>
          <div className="flex flex-wrap items-center justify-center gap-8">
            {INVESTORS.map(name => (
              <p key={name} className="text-lg font-bold text-slate-300 hover:text-slate-500 transition-colors">{name}</p>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
