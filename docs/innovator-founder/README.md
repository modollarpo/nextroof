# NextRoof — Innovator Founder Application Package

A working, evidence-grounded package for applying to the **Innovator Founder** route. Built entirely from NextRoof's **shipped, verifiable functionality** — the live microservices, partner integrations and deployed features an endorsing body can independently check.

> **Honest framing.** This maximises your approval *odds* by being credible and evidence-backed. No responsible advisor (or AI) can guarantee an endorsement — the process is discretionary. Any application that *promises* certainty signals overclaim, which lowers odds.

## Documents

| # | File | What it is |
|---|---|---|
| 01 | `01-executive-summary.md` | The endorser-ready narrative — one-page pitch, market problem, evidence backbone, innovation case, scalability logic |
| 02 | `02-evidence-checklist.md` | Maps each verifiable NextRoof strength to the endorser's specific questions; what to obtain/export |
| 03 | `03-key-person.md` | Capability + "integral to the business" statement (build from applicant's CV) |
| 04 | `Innovator-Founder-Application-NextRoof.pdf` | The Innovator Founder endorsement application (23pp) |
| 05 | `Innovator-Founder-Business-Plan-NextRoof.pdf` | Comprehensive go-to-market & operations business plan (18pp) |
| 06 | `Innovator-Founder-Evidence-Pack-NextRoof.pdf` | Evidence pack E1–E20 + appendix items A1–A8 (5pp) |
| 07 | `NextRoof-Financial-Model.xlsx` | Formula-linked model (7 sheets): Assumptions → Revenue · Payroll · P&L · Cash Flow · Balance Sheet · Dashboard |
| 08 | `Innovator-Founder-Financial-Analysis-NextRoof.pdf` | **Ambitious-but-defensible five-year financials (13pp)**: revenue streams, full P&L, cash flow, balance sheet, unit economics, scenario/sensitivity, KPIs, valuation, sources |
| 09 | `04-evidence-gap-matrix.md` | **Living RED/AMBER/GREEN tracking tool** mapping each submission-blocking item to the Home Office criterion, required evidence, exact wording change, owner & status — drives v1→v2 |
| 10 | `05-homepage-consistency-fix.md` | **Dev handoff** for the live-site stat-inconsistency RED blocker — two options (real traction vs labelled targets) with exact copy + a definition of done |

## The three headline strengths the case leads with (all live)

1. **AI-native compliance + settlement integration** — the "Kiki" AI microservice (AVM, fraud detection, tenant screening) wired directly to five regulated payment providers, wallets, escrow and GoCardless direct-debit rent collection.
2. **Real commercial partnerships** — GoCardless, Plaid/Open Banking (incl. Nigeria), and DPS — institutional vetting + recurring-revenue rails.
3. **Cross-border, by design** — a six-country platform (UK, NG, GH, KE, ZA, AE) with region-aware compliance, currency and diaspora remittance, plus a blockchain title-anchoring layer on Polygon for the land-fraud-endemic markets.

## Recommended endorsing-body / next-step actions
1. Pick an **Endorsing Body** (e.g. UK Endorsing Services, Auracate, Innovator International, TBB) and confirm their specific template + fee + quota.
2. Complete the **`[To complete]`** fields in the applicant/CV sections.
3. **Export live evidence** (per `02-evidence-checklist.md`): agency/user counts, transaction records, partnership letters, live endpoint screenshots.
4. Then build the **business-plan financials** (conservative, evidence-linked) in coordination with the chosen body's templates.

## Financial analysis & the "undersold profitability" uplift

The business plan's financials were deliberately conservative (&pound;250k / &pound;750k / &pound;1.75m / &pound;3.6m / &pound;6.5m). A companion **Financial Analysis** (`Innovator-Founder-Financial-Analysis-NextRoof.pdf`) and an updated **workbook** present an **ambitious-but-defensible base case** grounded in cited market research and SaaS benchmarks:

- **Base-case revenue: &pound;431k / &pound;1.35m / &pound;3.71m / &pound;8.01m / &pound;14.70m** (Y1–Y5)
- **EBITDA: &pound;136k / &pound;490k / &pound;1.68m / &pound;3.92m / &pound;7.64m**; margins 32% → 52%
- Gross margin 88%; NRR ~105–115%; Rule of 40 136–250; cumulative cash >&pound;12m by Y5
- Uplift drivers: vertical-SaaS ARPU band, fully-monetised compliance annuity (MTD/HMO/DPS/AML), and a remittance corridor scaled to a fraction of the US$6.8bn UK–Nigeria flow
- Stress-tested via Downside / Base / Upside scenarios and one-factor sensitivities (Section 09); every driver footnoted to source (Section 12)

> **Honesty.** This is an ambitious but fully-costed case with a positive downside scenario. Regulators value calibration: still ratify pricing/take-rates against live partner agreements and validate benchmark paragraphs before submission.

### v2 reconciliation (2026-09)

The **business plan (£250k … £6.5m)** and **application** previously carried the conservative case. They now use the **ambitious-but-defensible base case** as the plan, reconciled to the Financial Analysis and workbook as the single source of truth:

- Business plan §11 (P&L), §11 chart, §12 (funding/use-of-funds), §13.3 (KPIs) and §5.2/5.3 (pricing ladder + unit economics) rebuilt to match the base case.
- Application §7.1 (revenue chart), §5/§7 referenced totals and §10 (milestones) updated to match.
- Regulatory language tightened: "regulated money layer" → "payment and settlement **orchestration** built on regulated third-party providers" (application §1/§4); the "nobody combines this stack" over-claim replaced with a defensible, narrowed positioning statement.
- **Competitor capability matrix added** to the Financial Analysis §2.1 (Rightmove / Zoopla / property-mgmt SaaS / payment-provider / NextRoof) — resolves the gap-matrix RED item on originality/barriers.
- Live-site note: `nextroof.co.uk` still shows a marketing-vs-dashboard stat inconsistency (**48k/12k** hero vs **0/0/£0** dashboard mock) — tracked as RED #1 in `04-evidence-gap-matrix.md`; do not submit until the homepage is corrected and screenshot-archived.

## Regenerating the PDFs & workbook

- Application / business plan / evidence pack: `node render-pdf.js`, `node bplan-render.js`, `node evidence-render.js`; verify via `pypdf` (page count) and `render-check.js`.
- Financial model: `python build_fin_model.py` → `NextRoof-Financial-Model.xlsx`.
- Financial analysis PDF: `node financial-render.js` → `Innovator-Founder-Financial-Analysis-NextRoof.pdf`; verify page count via `pypdf` and structural QA via `financial-check.js`.
