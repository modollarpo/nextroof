# Nextroof — Pitch Deck

**Target:** Angel investors / Pre-seed VCs
**Raise:** £350,000 | SAFE (YC) | £2.5M cap
**Founder:** Dolapo Ariyo (CEO) · Coventry, CV2 2FP
**Use of Funds:** Engineering (40%), Sales & Marketing (30%), Compliance & Operations (30%)

---

## Slide 1: Title
**Nextroof — The AI-powered OS for Global Property**
Tagline: *List, let, sell, finance, and manage property across 6 markets — with AI at every layer.*
Pre-Seed Fundraising · £350,000 · Q3 2026

---

## Slide 2: The Problem
- Letting agents in UK/NG/GH/KE/ZA/AE use **7+ separate tools** (CRM, accounting, portals, compliance, payments) — none of them talk to each other. Agents waste 12+ hours/week on data entry.
- **80% of agents** have no AI tooling for valuations, tenant screening, or market analysis. Manual processes cost £4,200/agent/year in lost productivity.
- **Cross-border payments are expensive:** 12M+ Nigerians abroad face £500+ fees per property transaction. Diaspora investors have no trusted platform for home-country investment.
- **Mortgage approval takes 3–6 weeks** with no digital pre-qualification. Agents lose 40% of leads during this gap.

---

## Slide 3: The Solution
**One platform. AI at every layer.** Property listings, AI valuations (Kiki), tenant screening, CRM, accounting, mortgage DIP, blockchain contracts, diaspora payments, compliance.

### Core Modules
| Module | What it does |
|---|---|
| **Kiki AI** | AVM valuations, tenant screening, investor ROI modelling, document intelligence — trained on local market data per region |
| **PropertyOS** | Listings, CRM, maintenance, rent collection, Open Banking, compliance automation, blockchain contracts |
| **Mortgage in a Box** | Affordability calculator, product comparison from 90+ lenders, instant Decision in Principle |
| **Diaspora Corridors** | Multi-currency payments UK→NG/GH/KE, property search for the 30M+ African diaspora |
| **Blockchain Contracts** | Tamper-proof tenancy agreements, smart contract rent collection, reducing disputes by 60% |
| **Developer Suite** | Off-plan sales, project management, bulk unit upload, investor reporting |

---

## Slide 4: Why Now
*Three tailwinds converge — the moment is now.*

1. **AI in Proptech is Accelerating** — The global AI-in-proptech market grows at 35% CAGR, reaching £12B by 2030. LLMs make AVM valuations, tenant screening, and document intelligence viable at scale. Kiki AI is already built for this wave.
2. **Diaspora Remittance at Record Highs** — Nigeria alone received £22B in diaspora remittances (2023). But 95% goes to consumption, not investment — no trusted platform connects diaspora capital directly to home-country property. NextRoof closes this gap.
3. **Regulatory Digitisation is Being Mandated** — UK (FCA consumer duty, digital CMP), Nigeria (REDAN digital registry), UAE (RERA e-services) — regulators across all 6 markets are pushing property transactions online. NextRoof's multi-region compliance engine was built for this shift.

**Why NextRoof wins this window:** Only platform with AI + multi-region compliance + cross-border payments built from day one.

---

## Slide 5: Market Opportunity

| Market | TAM | Addressable Agents | Avg Annual Spend per Agent | Regulatory Moat |
|---|---|---|---|---|
| UK | £4.2B | 25,000 agencies | £12,000 | CMP · FCA · AML · HMO |
| Nigeria | £1.8B | 15,000 agencies | £5,000 | REDAN · NIESV · CBN |
| Ghana | £0.3B | 3,000 agencies | £3,000 | GREDA · BoG |
| Kenya | £0.4B | 4,000 agencies | £3,500 | EARB · CBK |
| South Africa | £0.6B | 6,000 agencies | £4,000 | EAAB · PPRA · FICA |
| UAE | £0.7B | 5,000 agencies | £6,000 | RERA · DLD · DIFC |
| **Total** | **£8.0B** | **58,000 agencies** | **~£5,500 avg** | 6 sets of regs encoded |

Diaspora investment TAM: £20B+ annually (Nigeria alone received £22B in diaspora remittances 2023). NextRoof is the only platform connecting diaspora buyers directly to home-country property — not just sending money, but completing the transaction.

---

## Slide 6: Product — Built and production-ready
Deployed on Azure AKS · TypeScript monorepo · 30+ dashboards · Kiki AI live · Real Stripe payments

- ✅ **Platform deployed on Azure AKS** — Kubernetes cluster, multi-stage Docker builds, cert-manager TLS, Key Vault secrets, GitHub Actions CI/CD
- ✅ **6 regions configured** — UK, Nigeria, Ghana, Kenya, South Africa, UAE — each with local currency, pricing, tax rates, and compliance rules
- ✅ **30+ currencies via Stripe** — real integration (not stubbed). Multi-currency subscriptions, rent collection, deposits, diaspora payments
- ✅ **Kiki AI operational** — AVM valuations, investor ROI modelling, tenant screening. RAG-ready architecture
- ✅ **Mortgage DIP live** — affordability calculator, product comparison from 90+ lenders, instant DIP submission
- ✅ **Blockchain contracts** — tamper-proof tenancy agreements with digital signatures, smart contract rent collection
- ✅ **Mobile app (iOS + Android)** — React Native, 10+ screens
- ✅ **Enterprise security** — RBAC (6 roles), JWT auth, DTO validation, audit trail, ThrottlerGuard, rate limiting, Pino logging

**Live product preview:** Browser dashboard mockup in HTML deck showing actual nextroof.co.uk/dashboard UI.

---

## Slide 7: Business Model

| Revenue Stream | Model | Margin |
|---|---|---|
| SaaS subscriptions | £49–£349/mo (Starter→Professional) | 80%+ |
| Rent collection fees | 0.25% capped at £5 | 60% |
| Mortgage brokerage | 0.35% of loan amount (~£875 avg) | 90% |
| Conveyancing comms | £250 per instruction | 40% |
| Diaspora FX spread | 0.5–1.5% on corridor transfers | 70% |
| Lead sales | £24.99 per qualified lead | 85% |
| Boosted listings | £9.99/day – £149.99/mo | 90% |

**Target Unit Economics:**
- LTV: £8,400 (avg 18-month retention × £465/mo blended ARPU)
- CAC: £1,200 (B2B sales + content marketing)
- LTV/CAC: **7.0×** (VC benchmark: 3×+ is excellent)

---

## Slide 8: Competition

| Feature | NextRoof | Reapit | Ento | PropertyPro | PayProp | Goodlord |
|---|---|---|---|---|---|---|
| Multi-region (6 markets) | ✅ | ❌ UK only | ❌ UK only | ❌ NG only | ❌ UK/ZA | ❌ UK only |
| AI Valuations (AVM) | ✅ Kiki AI | ❌ | ❌ | ❌ | ❌ | ❌ |
| CRM + Accounting | ✅ | ✅ | ❌ | ❌ | ⚠️ Payments | ❌ |
| Mortgage DIP | ✅ | ❌ | ❌ | ❌ | ❌ | ⚠️ Basic |
| Blockchain Contracts | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Diaspora Payments | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Multi-currency (30+) | ✅ | ❌ | ❌ | ❌ | ⚠️ 3 | ❌ |
| Tenant Portal | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ |
| Mobile App | ✅ | ⚠️ Limited | ✅ | ⚠️ Tenant only | ❌ | ⚠️ Tenant only |

**Nextroof's moat:** Multi-region regulatory compliance built into the codebase — 6 sets of regulations encoded (CMP, FCA, REDAN, EAAB, RERA, GREDA). No competitor has done this. Combined with local AI models trained on market-specific data and integrated payments across 30+ currencies — a defensible, high-switching-cost platform.

---

## Slide 9: Traction & Go-to-Market

### Build Metrics (Phase 1 — complete)
| Metric | Value |
|---|---|
| Dashboards & pages | 30+ |
| User roles / admin modules | 6 roles / 8 modules |
| Currencies | 30+ (Stripe + Paystack + Flutterwave) |
| Lender products | 90+ |
| Markets configured | 6 (each with local compliance rules) |
| TypeScript errors | 0 across all 3 projects |

### Go-to-Market Plan
- **Target Customer Profile:** UK letting agents with 200+ properties, £200k+ ARPA. Currently paying £1,500+/mo across 4+ disjointed tools.
- **Sales Channels:** Direct outbound (LinkedIn, email, phone) to agency principals. Partnerships with ARLA/Propertymark. Referral from existing agents. Proptech events and roundtables.
- **Conversion Funnel Target:** 200 outbound contacts/mo → 40 demos → 8 trials → 4 paid. CAC £1,200. Payback: 3 months.

### Roadmap
| Quarter | Milestones |
|---|---|
| Q3 2026 | Hire 2 BDRs · 5 pilot agencies · FCA authorisation · UK sales launch |
| Q4 2026 | 50 agencies · £10k MRR · Kiki AI standalone (£19/mo) · Nigeria entry |
| 2027 | 250 agencies · £75k MRR · 5 markets live · Series A (£2M–£3M) |

---

## Slide 10: The Team

- **Dolapo Ariyo — CEO & Founder** — Built the entire platform solo: full-stack (NestJS/Next.js/React Native), AI (Kiki AVM, tenant screening, investor ROI), cloud infra (Azure AKS, Docker, Helm), payments (Stripe 30+ currencies, Paystack, Flutterwave), security (RBAC, JWT, audit). Engineering/AI + Operations background. Coventry, CV2 2FP.
- **Seeking co-founders:** Sales & Operations Lead + Engineering Lead (equity-based until Series A)

**Advisors:** *(Targeting: 1 UK prop-tech exec, 1 African fintech founder, 1 real estate regulatory expert)*

---

## Slide 11: Financial Projections (3-Year)

| (£k) | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Paying agencies | 50 | 250 | 1,000 |
| ARR | £120k | £900k | £4.2M |
| MRR | £10k | £75k | £350k |
| Gross margin | 65% | 72% | 78% |
| Team size | 6 | 15 | 30 |
| Monthly burn | £28k | £65k | £120k |
| Net profit/(loss) | (£236k) | (£150k) | **£1.2M** |

**Path to profitability:** Month 24 (breakeven at 250 agencies / £75k MRR) · Month 36 (£1.2M net profit)

---

## Slide 12: The Ask

**Raise:** £350,000 pre-seed
**Valuation cap:** £2.5M
**Instrument:** SAFE (YC standard) with MFN clause + 20% discount
**Runway:** 18 months

**Use of Funds:**
- Engineering (hiring 2 engineers, Kiki AI, infra): £140k (40%)
- Sales & marketing (2 BDRs, paid acquisition, content, events): £105k (30%)
- Compliance & operations (FCA authorisation, multi-region entities, AML, legal, contingency): £105k (30%)

### Cap Table (Post-Money)
| Holder | % |
|---|---|
| Dolapo Ariyo (Founder, vested) | 55% |
| Co-Founder Option Pool (unallocated) | 20% |
| This Round (SAFE) | ~25% |

### Key Terms
Instrument: SAFE (YC Standard) · Cap: £2,500,000 · Discount: 20% · MFN: Included · Runway: 18 months · Next round: Series A (£2M–£3M)

---

## Slide 13: Vision / Closing

**Let's build the OS for global property.**

- **Near-term (12 months):** 50 paying agencies, £10k MRR, Kiki AI standalone, Nigeria market entry
- **Mid-term (3 years):** 1,000 agencies, £4M ARR, 5 markets live, Series A
- **Long-term (10 years):** The operating system for global real estate — AI-powered, blockchain-backed, multi-currency — connecting buyers, sellers, tenants, landlords, agents, and investors across 30+ markets.

**Contact:** Dolapo Ariyo · dolapo@nextroof.co.uk · nextroof.co.uk · Coventry, CV2 2FP
