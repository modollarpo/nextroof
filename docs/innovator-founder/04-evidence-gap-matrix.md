# NextRoof — Innovator Founder · Evidence Gap Matrix

> **What this is:** a living internal tracking tool that maps each submission-blocking item (RED) or at-risk item (AMBER) to the Home Office criterion it answers, what evidence is required, the exact wording change needed, the independently-verifiable source, and the owner/status. It is **not** a submission document — update status as evidence lands.
>
> **Assessor framing:** every row is written from the perspective of an endorsing-body assessor looking for reasons to say **NO**. GREEN = no action needed. AMBER = fix before submission. RED = blocks submission.
>
> **Last verified against live site:** `https://nextroof.co.uk/` (2026-09-01). **Legal entity:** NextRoof is a product of **Storegrill Inc Ltd, Company No. 14581073** (England & Wales). Innovator Founder route: no minimum investment (removed 13 Apr 2023); maintenance funds ≈ £1,270 held ≥28 days; Microsoft for Startups US$200k Azure credits are **in-kind** (viability/cost evidence only, not cash).

---

## Top-10 blocker quick view

| # | Item | Verdict | Blocks? | Home Office criterion | Owner |
|---|------|---------|---------|----------------------|-------|
| 1 | Live-site stat inconsistency (48k/12k vs 0/0/£0) | 🔴 RED | **Yes** | Viability · Genuine trading | Founder + design |
| 2 | Business-plan financials out of sync with new Financial Analysis | 🔴 RED | **Yes** | Viability · Defensible projections | Founder |
| 3 | `[To complete]` placeholders still in business plan / app | 🔴 RED | **Yes** | Viability · Financial plan | Founder |
| 4 | Actual customer traction not evidenced | 🔴 RED | **Yes** | Genuine trading · Demand | Founder + ops |
| 5 | Competitor analysis is assertion, not proof | 🔴 RED | **Yes** | Originality · Barriers to replication | Founder + research |
| 6 | Regulatory language ("regulated money layer") | 🟠 AMBER | No* | Reality of plan | Founder + counsel |
| 7 | TAM/SAM/SOM + market-size numbers un-cited | 🟠 AMBER | **Yes*** | Durable, realistic plan | Founder + research |
| 8 | Founder-role / entity / IP ownership precision | 🟠 AMBER | No* | Key person · IP | Founder + Co Sec |
| 9 | Innovation claim "nobody combines this stack" | 🟠 AMBER | No* | Originality | Founder + research |
| 10 | Evidence pack items marked "To obtain/record" | 🟠 AMBER | **Yes*** | All criteria | Team |

*Denotes: blocks only if unresolved at submission.

---

## 1 — Live-site stat inconsistency 🔴 RED

**Claim / page:** NextRoof homepage simultaneously shows marketing stats **"48k properties managed · 12k active users · 2,400+ reviews · 4.9★"** and, further down, a dashboard mock showing **"0 properties on platform · 0 active estate agents · £0M rent processed monthly."**

**Home Office question the assessor will ask:** *"If you manage 48,000 properties and have 12,000 active users, why does your own dashboard show zero properties, zero agents and zero rent?"*

**Why it's a NO-risk:** an assessor can independently visit `nextroof.co.uk` and see the contradiction. It undermines the credibility of every other claim and, worse, invites an inference of inflated/invented traction.

**Evidence required / action:**
- Decide which is true. If traction is **real**, update the dashboard to closed-beta/production numbers or make it a **clearly-labelled illustrative mock**.
- If traction is **not yet real**, remove or down-label the marketing counters ("targets" / "illustrative"), or make them non-bolded and tied to a verifiable source.
- Screenshot-archive the corrected homepage.

**Exact wording change (if traction not yet real):**
> Hero: "**The AI-powered property operating system for UK–Africa cross-border** — listed, verified and managed." Marketing counters → "**Illustrative platform targets, subject to UK commercial launch.**"

**Verifiable source:** live `nextroof.co.uk` + archived Wayback capture + corrected screenshot.

**Owner:** Founder / design. **Status:** 🔴 open.

---

## 2 — Business-plan financials out of sync with Financial Analysis 🔴 RED

**Claim:** `bplan-part6.html` §11 still shows **£250k / £750k / £1.75m / £3.6m / £6.5m** (Y1–Y5, ARPU blended £2,500) — the conservative case. The new `Innovator-Founder-Financial-Analysis` uses **£431k / £1.35m / £3.71m / £8.01m / £14.7m** (EBITDA £136k → £7.64m) — the ambitious-but-defensible case. **Two different revenue stories in the same dossier.**

**Home Office question:** *"Which numbers are your plan? They must be defensible from one model."*

**Why it's a NO-risk:** internally inconsistent financials read as either sloppy or fabricated. The endorser must see one self-consistent, assumption-linked model.

**Evidence required / action:**
- Either (a) promote the Financial-Analysis numbers as the plan and rebuild `bplan-part6` §11 to match, **or** (b) keep the conservative plan as the base case and present the ambitious case **only** as a scenario in the Financial Analysis.
- _Recommendation:_ use the ambitious case as **base** (it is fully costed, scenario-tested and benchmark-cited; Downside stays cash-generative) and re-point the application + business-plan §11 to it.

**Verifiable source:** `build_fin_model.py` + `NextRoof-Financial-Model.xlsx` (single source of truth) → regenerated `Innovator-Founder-Financial-Analysis` + `Innovator-Founder-Business-Plan` PDFs.

**Owner:** Founder. **Status:** 🔴 open — pick one model, rebuild §11.

---

## 3 — `[To complete]` placeholders 🔴 RED

**Claim:** pricing, cost structure and several market figures in the application + business plan carry literal `[To complete]` flags (e.g. `bplan-part3.html:46`, `bplan-part5.html:24`).

**Home Office question:** *"This is not a proposal — it's a draft."*

**Why it's a NO-risk:** a submission containing `[To complete]` signals draft, not endorsement-readiness. The financial model is the criterion's centrepiece.

**Evidence required / action:** replace every placeholder with a ratified value AND a source footnote. The Financial Analysis + workbook already supply the numbers and sources (Section 12); propagate them into the plan/application and remove all `[To complete]` from **submission-format** files.

**Exact wording change (market figures):** every significant size claim gets a `[source: World Bank / ONS / HM Land Registry / FCA / cited research]` footnote rather than `[To complete]`.

**Owner:** Founder. **Status:** 🔴 open.

---

## 4 — Actual customer traction not evidenced 🔴 RED

**Claim:** documents describe technology traction (86+ modules, live integrations, architecture) but commercial traction figures ("17 users", "3 pilot agencies", "£0 revenue") are not actually exported/attached.

**Home Office question:** *"How many users, landlords, agencies, transactions, paying customers, pilots, LOIs, conversions, retention?"*

**Why it's a NO-risk:** an assessor distinguishes *technology traction* from *customer traction*; the route needs credible demand. Zero revenue does **not** automatically fail an Innovator Founder application — but **invented or ambiguous** traction can.

**Evidence required / action:** export a dated, anonymised report from the DB / analytics: registered users, active users, properties, agencies, landlords, transactions, revenue, pilots, signed LOIs, conversion rate, retention. Even if numbers are small or zero, **attach the export**. Add a one-line "honest traction" statement.

**Exact wording change (if low/zero):**
> "As at <date>: <n> registered users, <n> pilot agencies, £0 paid revenue. Commercial conversion is the purpose of the endorsed UK launch." (Then let the financial plan carry demand.)

**Verifiable source:** dated analytics/DB export + CRM pipeline report.

**Owner:** Founder + ops. **Status:** 🔴 open.

---

## 5 — Competitor analysis is assertion, not proof 🔴 RED

**Claim:** "Nobody combines this specific stack for these markets" (`app-part*` §5) and "No single incumbent performs" (§9) — broad, un-evidenced claims.

**Home Office question:** *"Show me your competitor analysis. Who does each piece, and who else does the combination?"*

**Why it's a NO-risk:** overclaiming "nobody does this" is unprovable and invites a hostile counter-example. The defensible claim is narrow and factual.

**Evidence required / action:** build a competitor matrix (row = capability; column = Rightmove / Zoopla / OpenRent / AGENTinc-style property-management SaaS / payment provider / NextRoof) with **✓ / limited / —** cells. Do **not** exaggerate competitors' weaknesses.

**Exact wording change:**
> "Our research indicates existing portals focus on discovery/listings, while specialist providers address individual components (payments, compliance, identity, property data). NextRoof's differentiation is **integrating these functions into a single cross-border property operating system**, initially for UK–Africa corridors."

**Verifiable source:** the competitor matrix with cited vendor links/feature pages.

**Owner:** Founder + research. **Status:** 🔴 open.

---

## 6 — Regulatory language ("regulated money layer") 🟠 AMBER

**Claim:** phrases "regulated money layer", "regulated settlement rails", "wallets", "escrow", "FX engine" appear in the dossier.

**Why it's at risk:** integration *with regulated PSPs does not make NextRoof itself a regulated payment institution*. An assessor with FCA knowledge could challenge it, or worse, an FCA consideration could derail the plan.

**Evidence required / action:** explicitly separate **NextRoof technology** from **services delivered by authorised third parties**; state NextRoof does not hold regulated customer funds except via authorised partners.

**Exact wording change:**
> "regulated **third-party** payment infrastructure" / "payment and settlement **orchestration layer built on regulated third-party providers**." + "NextRoof does not represent itself as a bank or payment institution and does not hold regulated customer funds except where legally permitted through authorised partners."

**Owner:** Founder + regulatory counsel. **Status:** 🟠 open — verify against actual architecture/commercial agreements.

---

## 7 — TAM/SAM/SOM + market-size numbers un-cited 🟠 AMBER

**Claim:** TAM=US$245bn / SAM=US$9.1bn / SOM=US$21m and "UK diaspora remits tens of billions annually" are flagged illustrative / un-cited (`app-part*` §12; bplan).

**Why it's at risk:** an assessor must see the underlying methodology; giant TAM numbers read as noise without bottom-up build.

**Evidence required / action:** build scale top-down to the corridor then bottom-up (X agencies × ACV + X transactions × fee + X diaspora transfers × fee). Cite World Bank / ONS / HM Land Registry / CBN / Agusto & Co. The Financial Analysis Section 12 already caches most sources (UK PropTech US$2.49bn→13.1bn; UK property-mgmt software US$281m→537m; Nigeria remittances ~US$26bn, UK corridor ~US$6.8bn) — pull them into the plan/app.

**Exact wording change:** present SOM bottom-up; mark TAM as directional, not a promise.

**Verifiable source:** a citable market-sizing appendix (the Financial Analysis §12).

**Owner:** Founder + research. **Status:** 🟠 open.

---

## 8 — Founder-role / entity / IP-ownership precision 🟠 AMBER

**Claim:** "Founder & CEO, NextRoof" plus six prior ventures (SEWA, Jobrecruita, Storegrill, FoodBakery, Analytiq, Glimpse33) disclosed; relationship between "NextRoof" and "Storegrill Inc Ltd" must be exact.

**Home Office question:** *"Who owns the IP, contracts and revenue? Is NextRoof your main venture or one of several?"*

**Evidence required / action:** one unambiguous sentence on legal ownership + a working-time commitment statement:
- **Exact wording:** "NextRoof is a trading/business venture operated by **Storegrill Inc Ltd, No. 14581073**. <Entity X> owns NextRoof's IP, contracts and revenue. Other founder interests are disclosed for transparency and are not the subject of this endorsement."
- Confirm applicant is director + day-to-day role; Companies House confirmation; IP assignment where relevant.

**Owner:** Founder + company secretary. **Status:** 🟠 open.

---

## 9 — "Nobody combines this stack" (over-claim) 🟠 AMBER — folded into #5

**Reference to #5.** The Page-9 variant "No single incumbent performs" gets the same replacement sentence and the competitor matrix. No separate action; tracked under #5.

---

## 10 — Evidence-pack items still "To obtain / To record" 🟠 AMBER

**Claim:** `02-evidence-checklist.md` + `evidence-pack.html` mark several E-items as Draft / To record / To obtain (E3 walkthrough, E4 IP, E10 market sizing, E12 partner letters, E13 pipeline export, E15 CV, E16 GitHub, E17 role, E18 refs, E19 maintenance, E20 trading).

**Why it's at risk:** this is the difference between a **working dossier** and a **submission-ready** one. An assessor reads the absence of attached evidence as insufficient documentation.

**Evidence required / action:** convert each to a concrete deliverable with URL/screenshot/document + date:
- E2 Live platform → URL + login/demo; E3 → 10-min Loom; E4 → Companies House + IP assignment; E5–E8 → API/dashboard screenshots + docs; E10 → cited market appendix; E11 → model .xlsx; E12 → GoCardless/Plaid/DPS letters or infra-only wording; E13 → dated pipeline export; E16 → GitHub; E20 → dated trading/analytics export.

**Exact wording change (E12 GoCardless):** "**provides infrastructure and potential partnership opportunities**" (not "opens agent channels") unless a signed referral/distribution agreement exists.

**Owner:** Team. **Status:** 🟠 open.

---

## Cross-cutting: wording of the overall pitch

Replace absolute claims throughout:

| Current | Replace with |
|---------|--------------|
| "makes cross-border property transactions as safe, compliant and **instant**" | "safer, more compliant and **significantly faster**" |
| "regulated money layer" / "regulated settlement rails" | "regulated **third-party** payment infrastructure / orchestration built on regulated third parties" |
| "Nobody combines this stack" | "Our research indicates … NextRoof's differentiation is the **integration** of these functions into a single system" |
| "passed Microsoft's own vetting" | "accepted into Microsoft for Startups with an Azure credit allocation, **reducing infrastructure expenditure** during development/early commercialisation" |
| Big TAM numbers | TAM directional + **bottom-up SOM** |

---

## What this turns v1 → v2

1. **Pick one financial model** (recommend the ambitious-but-defensible case as base) and rebuild the business-plan §11 to match.
2. **Rectify the live-site stat inconsistency** before anyone screenshots it.
3. **Export dated, honest traction** and attach it.
4. **Build the competitor matrix** and replace the "nobody does this" over-claims.
5. **Clean the regulatory language** against the actual architecture.
6. **Clear every `[To complete]`** and attach the evidence.

Each row above flips to a checkable **Status** field; owner + evidence column drives accountability. Re-audit once more 2–3 weeks before submission.