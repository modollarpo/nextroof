'use client';

import React, { useState, useEffect } from 'react';

type RoleId = 'agent' | 'landlord' | 'tenant' | 'contractor' | 'investor';

// --- Icons (Exact SVG strings from nextroof-homepage-2.html) ---
const Icons = {
  agent: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  landlord: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  ),
  tenant: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.77-7.77zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
    </svg>
  ),
  contractor: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  ),
  investor: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 20V10M12 20V4M6 20v-6" />
    </svg>
  ),
};

const FeatureIcon = ({ path, color, bg }: { path: React.ReactNode; color: string; bg: string }) => (
  <div className="rf-ic" style={{ background: bg }}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {path}
    </svg>
  </div>
);

const ROLE_DATA: Record<RoleId, any> = {
  agent: {
    label: 'Agents',
    icon: Icons.agent,
    title: 'One platform. Every perspective.',
    subtitle: 'nextroof adapts to who you are. Your role determines your dashboard, features and workflow — no setup required.',
    features: [
      { 
        path: <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8" />, 
        title: 'AI CRM Pipeline', 
        description: 'Kiki scores every lead 0–100. Hot prospects surface instantly, cold leads never fall through.', 
        color: '#0E7490', 
        bg: 'rgba(14,116,144,.1)' 
      },
      { 
        path: <path d="M12 3l2.4 6.2L21 10l-4.8 4.7 1.4 6.6-5.6-3-5.6 3 1.4-6.6L3 10l6.6-.8z" />, 
        title: 'Smart Listing Intelligence', 
        description: 'AVM valuations, comparable analysis, listing quality scores, and automated SEO descriptions.', 
        color: '#8B5CF6', 
        bg: 'rgba(139,92,246,.1)' 
      },
      { 
        path: <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6" />, 
        title: 'One-click tenancy documents', 
        description: 'ASTs, KYC, references, and e-signing in a single blockchain-verified workflow.', 
        color: '#10B981', 
        bg: 'rgba(16,185,129,.1)' 
      },
    ],
    dashboard: (
      <div className="rdash rv d1">
        <div className="rdash-lbl">Agent Dashboard</div>
        <div style={{ background: 'rgba(14,116,144,.14)', border: '1px solid rgba(14,116,144,.24)', borderRadius: '12px', padding: '12px', marginBottom: '12px' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, color: '#2DD4BF', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '4px' }}>Kiki AI &middot; 3 insights</div>
          <div style={{ fontSize: '12px', color: 'rgba(255,255,255,.66)', lineHeight: 1.5 }}>3 hot leads not contacted in 48h. Call now before they go cold.</div>
        </div>
        <div className="kpis">
          <div className="kp"><div className="kpv">12</div><div className="kpl">Hot Leads</div></div>
          <div className="kp"><div className="kpv">5</div><div className="kpl">Viewings Today</div></div>
          <div className="kp"><div className="kpv">47</div><div className="kpl">Live Listings</div></div>
          <div className="kp"><div className="kpv">£4.8k</div><div className="kpl">Commission MTD</div></div>
        </div>
      </div>
    )
  },
  landlord: {
    label: 'Landlords',
    icon: Icons.landlord,
    title: 'One platform. Every perspective.',
    subtitle: 'nextroof adapts to who you are. Your role determines your dashboard, features and workflow — no setup required.',
    features: [
      { 
        path: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />, 
        title: 'Arrears AI — 30 days early', 
        description: 'Machine learning flags tenants at risk 30 days before they miss a payment.', 
        color: '#F59E0B', 
        bg: 'rgba(245,158,11,.1)' 
      },
      { 
        path: <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />, 
        title: 'Automated rent collection', 
        description: 'Standing orders, open banking, card payments. Landlord payouts processed same day.', 
        color: '#0E7490', 
        bg: 'rgba(14,116,144,.1)' 
      },
      { 
        path: <path d="M18 20V10M12 20V4M6 20v-6" />, 
        title: 'Portfolio analytics', 
        description: 'Yield, occupancy, maintenance costs, and EPC compliance in one clean view.', 
        color: '#10B981', 
        bg: 'rgba(16,185,129,.1)' 
      },
    ],
    dashboard: (
      <div className="rdash">
        <div className="rdash-lbl">Landlord Dashboard</div>
        <div className="kpis">
          <div className="kp"><div className="kpv">£2.1M</div><div className="kpl">Portfolio Value</div></div>
          <div className="kp"><div className="kpv">£9,200</div><div className="kpl">Monthly Income</div></div>
          <div className="kp"><div className="kpv">94%</div><div className="kpl">Occupancy</div></div>
          <div className="kp"><div className="kpv">5.8%</div><div className="kpl">Gross Yield</div></div>
        </div>
        <div style={{ background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.2)', borderRadius: '12px', padding: '12px', marginTop: '12px' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, color: '#FCA5A5', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '4px' }}>Arrears Alert</div>
          <div style={{ fontSize: '12px', color: 'rgba(255,255,255,.66)' }}>14 Kensington Gardens &middot; 31 days &middot; £1,850</div>
        </div>
      </div>
    )
  },
  tenant: {
    label: 'Tenants',
    icon: Icons.tenant,
    title: 'One platform. Every perspective.',
    subtitle: 'nextroof adapts to who you are. Your role determines your dashboard, features and workflow — no setup required.',
    features: [
      { 
        path: <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />, 
        title: 'Pay rent in 3 taps', 
        description: 'Card, bank transfer, or open banking. Receipt instant. Landlord notified automatically.', 
        color: '#3B82F6', 
        bg: 'rgba(59,130,246,.1)' 
      },
      { 
        path: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />, 
        title: 'Report issues, track progress', 
        description: 'Submit requests with photos. Real-time status as contractors are assigned and complete work.', 
        color: '#0E7490', 
        bg: 'rgba(14,116,144,.1)' 
      },
      { 
        path: <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6" />, 
        title: 'Documents always available', 
        description: 'AST, inventory, EPC, receipts — stored securely, accessible from any device, forever.', 
        color: '#10B981', 
        bg: 'rgba(16,185,129,.1)' 
      },
    ],
    dashboard: (
      <div className="rdash">
        <div className="rdash-lbl">Tenant Dashboard</div>
        <div style={{ background: 'rgba(16,185,129,.1)', border: '1px solid rgba(16,185,129,.24)', borderRadius: '12px', padding: '16px', marginBottom: '12px' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, color: '#6EE7B7', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '4px' }}>Rent Paid</div>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: '26px', fontWeight: 800, color: '#fff', letterSpacing: '-1px' }}>£1,850</div>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: '11px', color: 'rgba(255,255,255,.4)', marginTop: '2px' }}>1 Feb 2025 &middot; TXN-2025-0234</div>
        </div>
        <div className="kpis">
          <div className="kp"><div className="kpv">2</div><div className="kpl">Open Issues</div></div>
          <div className="kp"><div className="kpv">3</div><div className="kpl">Documents</div></div>
        </div>
      </div>
    )
  },
  contractor: {
    label: 'Contractors',
    icon: Icons.contractor,
    title: 'One platform. Every perspective.',
    subtitle: 'nextroof adapts to who you are. Your role determines your dashboard, features and workflow — no setup required.',
    features: [
      { 
        path: <path d="M12 3l2.4 6.2L21 10l-4.8 4.7 1.4 6.6-5.6-3-5.6 3 1.4-6.6L3 10l6.6-.8z" />, 
        title: 'Jobs matched to your trades', 
        description: 'Kiki matches jobs to your certifications and location. Accept or decline with one tap.', 
        color: '#0E7490', 
        bg: 'rgba(14,116,144,.1)' 
      },
      { 
        path: <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />, 
        title: 'Get paid in 2 days', 
        description: 'Submit invoices on completion. Payments within 48 hours. Tax-ready earnings history.', 
        color: '#10B981', 
        bg: 'rgba(16,185,129,.1)' 
      },
    ],
    dashboard: (
      <div className="rdash">
        <div className="rdash-lbl">Contractor Dashboard</div>
        <div className="kpis">
          <div className="kp"><div className="kpv">3</div><div className="kpl">Jobs This Week</div></div>
          <div className="kp"><div className="kpv">£525</div><div className="kpl">Earned MTD</div></div>
          <div className="kp"><div className="kpv">4.8</div><div className="kpl">Star Rating</div></div>
          <div className="kp"><div className="kpv">11</div><div className="kpl">Completed</div></div>
        </div>
      </div>
    )
  },
  investor: {
    label: 'Investors',
    icon: Icons.investor,
    title: 'One platform. Every perspective.',
    subtitle: 'nextroof adapts to who you are. Your role determines your dashboard, features and workflow — no setup required.',
    features: [
      { 
        path: <path d="M18 20V10M12 20V4M6 20v-6" />, 
        title: 'Live yield calculator', 
        description: 'Gross yield, net yield, cash-on-cash return, and mortgage sensitivity analysis in real time.', 
        color: '#0E7490', 
        bg: 'rgba(14,116,144,.1)' 
      },
      { 
        path: <path d="M12 3l2.4 6.2L21 10l-4.8 4.7 1.4 6.6-5.6-3-5.6 3 1.4-6.6L3 10l6.6-.8z" />, 
        title: 'Cross-market yield heatmap', 
        description: 'Compare rental yields across all 6 markets side by side. Identify arbitrage opportunities.', 
        color: '#8B5CF6', 
        bg: 'rgba(139,92,246,.1)' 
      },
    ],
    dashboard: (
      <div className="rdash">
        <div className="rdash-lbl">Investor Dashboard</div>
        <div className="kpis">
          <div className="kp"><div className="kpv">5.8%</div><div className="kpl">Gross Yield</div></div>
          <div className="kp"><div className="kpv">4.1%</div><div className="kpl">Net Yield</div></div>
          <div className="kp"><div className="kpv">£+340</div><div className="kpl">Monthly CF</div></div>
          <div className="kp"><div className="kpv">Good</div><div className="kpl">Kiki Rating</div></div>
        </div>
      </div>
    )
  },
};

export const RoleShowcase: React.FC = () => {
  const [activeRole, setActiveRole] = useState<RoleId>('agent');
  const role = ROLE_DATA[activeRole];

  useEffect(() => {
    document.querySelectorAll('.rp-container .rv:not(.on)').forEach(el => el.classList.add('on'));
  }, [activeRole]);

  return (
    <section className="sec sec-alt" id="roles">
      <div className="w">
        <div className="rv">
          <div className="lbl">Built for every role</div>
          <h2 className="h2">{role.title}</h2>
          <p className="sub">{role.subtitle}</p>
        </div>

        {/* Tabs */}
        <div className="rtabs rv d1" role="tablist" aria-label="Choose your role">
          {(Object.keys(ROLE_DATA) as RoleId[]).map((id) => (
            <button
              key={id}
              role="tab"
              aria-selected={activeRole === id}
              className={`rt ${activeRole === id ? 'on' : ''}`}
              onClick={() => setActiveRole(id)}
            >
              <div className="flex items-center gap-2">
                <span className="w-[14px] h-[14px] flex items-center justify-center">
                  {ROLE_DATA[id].icon}
                </span>
                {ROLE_DATA[id].label}
              </div>
            </button>
          ))}
        </div>

        <div className="rp-container">
          <div className="rp on">
            {/* Features List */}
            <div className="rfs">
              {role.features.map((f: any, i: number) => (
                <div key={i} className={`rf rv d${i}`}>
                  <FeatureIcon path={f.path} color={f.color} bg={f.bg} />
                  <div>
                    <div className="rf-t">{f.title}</div>
                    <div className="rf-d">{f.description}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Dashboard Preview */}
            <div className="rv d1">
              {role.dashboard}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
