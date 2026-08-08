// ============================================================
// NextRoof — Regional Real-Estate Market Context
// How each market actually works on the ground: who is licensed,
// whether agents must operate under an agency, and what the
// trust signals are. Drives the directory UI + registration rules.
// ============================================================

export type AgentModel = 'agency_required' | 'independent_allowed' | 'hybrid';

export interface MarketContext {
  code: string;
  country: string;
  regulator: string;
  agentModel: AgentModel;
  summary: string;
  keyStatutes: string;
  depositRule: string;
  allowsIndependentAgents: boolean;
  notes: string[];
}

export const MARKET_CONTEXTS: Record<string, MarketContext> = {
  GB: {
    code: 'GB',
    country: 'United Kingdom',
    regulator: 'HMRC · FCA · Trading Standards · redress schemes (The Property Ombudsman / PRS)',
    agentModel: 'agency_required',
    summary:
      'Agents work under a registered estate or letting agency. There is no individual licence, but every agency must belong to a redress scheme, and letting agents must hold Client Money Protection (CMP).',
    keyStatutes:
      'Estate Agents Act 1979 · Consumer Protection from Unfair Trading Regulations 2008 · Consumers, Estate Agents and Redress Act 2007 · Renters’ Rights Act 2025',
    depositRule: 'Deposits capped at 5 weeks’ rent and held in a government-approved deposit scheme',
    allowsIndependentAgents: false,
    notes: [
      'Agency redress membership (TPO/PRS) is the trust signal consumers should check.',
      'Letting agents handling client money must also belong to an approved CMP scheme.',
      'Regulation of Property Agents (RoPA) reform is ongoing — stricter licensing is expected.',
    ],
  },
  NG: {
    code: 'NG',
    country: 'Nigeria',
    regulator: 'REDAN · State Lands Bureaux & Ministries of Lands',
    agentModel: 'independent_allowed',
    summary:
      'A large informal agent market where independent agents are the norm. REDAN licences corporate real estate development companies (CAC incorporation + audited accounts); estate agency itself is largely unregulated — so platform verification stands in for the regulator.',
    keyStatutes: 'REDAN Act · Lagos State Tenancy Law 2011',
    depositRule: 'Customary — commonly 6–12 months’ rent demanded upfront',
    allowsIndependentAgents: true,
    notes: [
      'Independent agents can register and operate directly without an agency.',
      'Most sellers still transact through informal referrals; verified profiles are a differentiator.',
      'Diaspora remittances (£22bn in 2023) flow 95% to consumption — a huge untapped investment pool.',
    ],
  },
  GH: {
    code: 'GH',
    country: 'Ghana',
    regulator: 'Real Estate Agency Council (REAC)',
    agentModel: 'agency_required',
    summary:
      'REAC Act 1047 (2020) made licensing compulsory. Agents must operate under a licensed broker; firms need a corporate broker licence and a designated officer who personally holds an individual broker licence.',
    keyStatutes: 'Real Estate Agency Act, 2020 (Act 1047)',
    depositRule: 'Commonly 1–2 years’ rent demanded in advance',
    allowsIndependentAgents: false,
    notes: [
      'Corporate broker licence: GHS 2,850 · individual agent licence: GHS 1,350.',
      'Agencies without a licensed designated officer cannot legally trade.',
    ],
  },
  KE: {
    code: 'KE',
    country: 'Kenya',
    regulator: 'Estate Agents Registration Board (EARB)',
    agentModel: 'independent_allowed',
    summary:
      'Estate Agents Act 1984 (amended 2022) lets individuals, partnerships and corporations register directly with EARB. Independent agents are legally recognised and common.',
    keyStatutes: 'Estate Agents Act (Cap 533), 1984 as amended 2022',
    depositRule: 'Typically 2 months’ rent as a security deposit',
    allowsIndependentAgents: true,
    notes: [
      'Registration covers anyone who by way of business negotiates the sale, purchase or letting of property.',
      'Independent agents register with EARB directly — no agency mandate.',
    ],
  },
  ZA: {
    code: 'ZA',
    country: 'South Africa',
    regulator: 'Property Practitioners Regulatory Authority (PPRA)',
    agentModel: 'agency_required',
    summary:
      'Property Practitioners Act 22 of 2019 — property practitioners (estate agents, auctioneers, bond originators, HOA/managing agents, property facilitators, business brokers and developers) must register as interns or agents under a principal estate agent.',
    keyStatutes: 'Property Practitioners Act 22 of 2019 (successor to the Estate Agency Affairs Act 112 of 1976)',
    depositRule: 'Deposits held in a trust account (agent or attorney)',
    allowsIndependentAgents: false,
    notes: [
      'Registration categories include principal estate agents, independent contractors and interns.',
      'The principal agent is accountable for all practitioners acting under the agency.',
    ],
  },
  AE: {
    code: 'AE',
    country: 'UAE (Dubai)',
    regulator: 'RERA · Dubai Land Department',
    agentModel: 'agency_required',
    summary:
      'RERA Bylaw No. 85 of 2006 — brokers must be licensed and registered with a licensed brokerage office. The Trakheesi system issues professional practice cards and office registration certificates.',
    keyStatutes: 'RERA Bylaw No. 85 of 2006 · Dubai Land Department regulations',
    depositRule: 'Typically 5% security deposit + 5% agency commission (off-plan / resale)',
    allowsIndependentAgents: false,
    notes: [
      'Every broker practises under a RERA-licensed brokerage office.',
      'The practice card is the licence a buyer/landlord should verify on the DLD portal.',
    ],
  },
  US: {
    code: 'US',
    country: 'United States',
    regulator: 'State Real Estate Commissions',
    agentModel: 'agency_required',
    summary:
      'Licensed real estate salespersons must operate under a licensed broker (brokerage). Each state runs its own licensing board and continuing-education regime.',
    keyStatutes: 'State-specific real estate licensing laws',
    depositRule: 'Earnest money held in escrow by the broker or title company',
    allowsIndependentAgents: false,
    notes: [
      'Brokerages (agencies) are the licensed entity; salespersons act under them.',
      'Buyers and sellers should confirm a broker’s licence status with the state commission.',
    ],
  },
};

export function getMarketContext(code: string): MarketContext | undefined {
  return MARKET_CONTEXTS[code.toUpperCase()];
}
