# NextRoof — Innovator Founder Endorsement Package
# Fix List & Pre-Submission Action Plan
**Prepared:** 16 September 2026 · **Scope:** Application v1.0 · Business Plan v2.0 · Financial Analysis (Sept 2026, rev 1) · Evidence Pack v1.0 (rev 3) · Pitch Deck Q3 2026
**Status of this document:** working checklist — tick items off as completed.

---

## 0. Verdict Summary

The endorsement trio (Application + Business Plan + Financial Analysis + Evidence Pack) is **internally coherent and the arithmetic reconciles** (see §6 — Verified, Do Not Rework). The package's weaknesses are:

1. **One major external conflict** — the Q3 2026 pitch deck tells a different financial story on nearly every number.
2. **One unresolved structural question** — the legal entity (NextRoof Ltd vs Storegrill Inc Ltd).
3. **A small number of assessor-facing errors** (sensitivity-table maths, stale cross-references, inconsistent counts).
4. **Outstanding [To complete] fields and evidence items** — exactly the items UKES requires before assessment.

---

## P0 — CRITICAL: Credibility Risks (fix before anything else)

### Fix 1 — Reconcile or quarantine the pitch deck ⚠️ HIGHEST RISK

The deck and the endorsement pack are contemporaneous (Q3/Sept 2026) and share the same Y1 cost base (~£335k) but contradict each other:

| Item | Pitch deck (Q3 2026) | Endorsement pack |
|---|---|---|
| Y1 revenue | £120k ARR (50 agencies) | £431k gross (80 paying clients) |
| Y1 result | **–£236k net loss** | **+£136k EBITDA** |
| Gross margin | 65% → 72% → 78% | 88% flat |
| Blended ARPU | £465 / month | £2,900–£4,200 / **year** |
| Revenue streams | Mortgage brokerage (0.35%), conveyancing (£250), lead sales (£24.99), boosted listings | SaaS, escrow 1.0%, FX 0.6%, compliance annuity £12/unit |
| Funding | Raising £350k SAFE now (£2.5m cap) | Self-funding from Y1; institutional raise Y2–Y3 |

**The streams don't even overlap** — the deck has no compliance annuity; the pack has no mortgage/conveyancing revenue.

**Action — choose one:**

- [ ] **Option A (preferred):** Re-issue the deck on the endorsement pack's base case (80 clients / £431k Y1, four streams, 88% GM, EBITDA-positive Y1, raise timed Y2–Y3). Then the SAFE ask (£350k) must be repositioned as acceleration capital, *not* survival capital — which actually strengthens the investor story.
- [ ] **Option B:** Withdraw the deck from all public/investor channels until the endorsement decision, and ensure the website, LinkedIn and GitHub READMEs tell the pack's story. If UKES cross-references public materials and finds the deck, the inconsistency is damaging precisely because the pack's honesty framing is otherwise a strength.
- [ ] Whichever option: align **product claims** too (deck advertises "Mortgage in a Box / 90+ lender products / conveyancing commissions" as live; the pack's four revenue engines contain none of these). Either add them honestly to the pack as roadmap, or remove from the deck.

**Owner:** Founder · **Effort:** 1–2 days (Option B) / ~1 week (Option A)

---

### Fix 2 — Resolve the legal entity question

- Deck cover: *"Confidential © 2026 **NextRoof Ltd**"*
- Financial Analysis footer: *"NextRoof · Studio Dock, Coventry"*
- Application §1.2 / Business Plan §2.1: business operates through **Storegrill Inc Ltd, Company No. 14581073**; *"confirm if a separate NextRoof entity is registered"*

**Action:**

- [ ] Search Companies House for "NextRoof" and any NextRoof Ltd. Decide: **(a)** the endorsed business is Storegrill Inc Ltd trading as NextRoof (simplest — then change the deck's copyright line and FA footer), or **(b)** a separate NextRoof entity exists/is incorporated (then name it, give its number, and explain its relationship to Storegrill Inc Ltd).
- [ ] Align the footer/copyright on **every** document.
- [ ] Confirm IP ownership: the Business Plan says "NextRoof IP in founder name via Storegrill" — state this consistently (E4).

**Owner:** Founder · **Effort:** half a day + document edits

---

## P1 — IMPORTANT: Assessor-Facing Errors

### Fix 3 — Sensitivity table arithmetic (Financial Analysis §9.2)

Two rows are wrong. **–20% ARPU** and **–20% paying clients** each affect *only the SaaS stream* (£8.4m of £14.7m in Y5):

- Correct value: £14.70m − (20% × £8.40m) = **£13.02m** — *not* £11.76m.
- The corridor (→£14.48m) and compliance (→£13.84m) rows are correct — which makes the two wrong rows look like a copy error, exactly what an assessor auditing the model will spot.

**Action:**

- [ ] Correct both rows to **13.02**.
- [ ] Re-check the same table in the workbook (`NextRoof-Financial-Model.xlsx`) and anywhere else the sensitivities are quoted (they currently imply the model is 100% subscription revenue).

**Owner:** Founder · **Effort:** 15 minutes

### Fix 4 — Stale "supersedes" note & version chronology

- Financial Analysis §02: *"This document supersedes the deliberately conservative £250k / £750k / £1.75m figures in the business plan"* — but the Business Plan (v2.0) **already carries the new £431k base case**. The note is a leftover.
- Business Plan v2.0 is dated **19 March 2026**; the Financial Analysis it claims to be "reconciled to" is dated **September 2026**. Plausible if the workbook predated the FA write-up, but the chronology needs one clean line of explanation.

**Action:**

- [ ] Rewrite the FA opening note: e.g., *"Early drafts of the business plan used deliberately conservative figures (£250k/£750k/£1.75m); v2.0 of the business plan and this analysis now share one reconciled base case."*
- [ ] Add one line to the Business Plan version history: *"v2.0 — base case aligned to Financial Analysis (Sept 2026) and workbook (single source of truth)."*

**Owner:** Founder · **Effort:** 30 minutes

### Fix 5 — Module count inconsistency

- Application exec summary graphic: **"30+ API modules"**
- Application §3.3 and Business Plan cover: **"86+ modules shipped"**

**Action:**

- [ ] Confirm the real number from the codebase/feature catalogue and use it everywhere (likely a stale graphic in the exec summary).
- [ ] While there: align "83+ dashboard routes" (§3.3) and the deck's "30+ dashboards & pages" — different metrics, but label them so an assessor doesn't read them as contradictions.

**Owner:** Founder · **Effort:** 1 hour (incl. re-exporting the graphic)

### Fix 6 — SOM vs plan mismatch (Application §6.2)

SOM = **US$21m** "obtainable share, year 3", but the Y3 plan is ~**US$4.6m** (£3.71m). Your own obtainable share is 4–5× your own plan — unexplained, it invites a question.

**Action:**

- [ ] Either redefine SOM as the Y3 plan share (~US$5m), or add one honest line: *"SOM is expressed at obtainable revenue across the six-market footprint, not NextRoof's planned share; the Y3 plan deliberately captures <25% of it."*
- [ ] Revisit when the cited market-sizing appendix (Fix 12 / E10) is written — the whole TAM/SAM/SOM chart is flagged illustrative and must be re-anchored to ONS / World Bank / PropTech sources before submission anyway.

**Owner:** Founder + research · **Effort:** half day (with Fix 12)

### Fix 7 — Retention story (GRR vs client retention)

- Financial Analysis §8: gross revenue retention **~90%+** ("contractual, regulation-driven")
- Business Plan §13.3 KPI table: **client retention 80% (Y1) → 87% (Y5)**

**Action:**

- [ ] Add one reconciling sentence wherever both appear, e.g.: *"Client-count retention is lower than revenue retention because churn concentrates in Starter-tier seats while compliance-annuity units renew at >90%; NRR of 105–115% reflects this mix."* Only state this if true — otherwise adjust one of the numbers.

**Owner:** Founder · **Effort:** 30 minutes

---

## P2 — POLISH: Consistency & Presentation

- [ ] **Fix 8 — Cover badges vs body (FA cover):** badge says gross margin "82–88%" but the model shows flat 88% every year; "Rule of 40 all years 130+" but Y1 has no prior-year baseline. Change badge to "88% gross margin (modelled)" and compute a defensible Y1 or drop Y1 from the badge.
- [ ] **Fix 9 — Evidence pack cover count:** 20 E-items + 8 A-items = 28 ✓, but the "11 live today" badge only reconciles if A7 (workbook, ratification pending) is excluded. State the counting rule on the cover (e.g., "11 live; A7 excluded pending ratification").
- [ ] **Fix 10 — E4 / E17 duplication:** both request the same Companies House / directors' record for Storegrill Inc Ltd. Merge into one item to keep the critical-path table clean.
- [ ] **Fix 11 — Stale reference doc:** the UKES portal manual (Aug 2023) shows an outdated fee screenshot. The governing document is the **Terms & Conditions dated 7 Jul 2025**: Innovator Founder assessment fee **£1,000 + VAT**, monitoring £500 + VAT per checkpoint, 21-working-day service standard from compliant documents. Re-quote fees from the T&Cs in any covering correspondence; treat the manual as navigation-only.
- [ ] **Fix 12 — "Studio Dock, Coventry"** appears in document footers as the UK base, while the Application §1.1/§1.2 still shows [address To complete] and the applicant is resident overseas. Either complete the field (if genuinely secured) or footnote it as *"proposed UK trading address"* so it cannot be read as an existing UK presence.
- [ ] **Fix 13 — Application version label:** Application shows "v1.0 (working draft)" while the pack's other documents are at rev 3 / v2.0. Bump to a consistent version set and freeze all documents at submission.

---

## P3 — SUBMISSION GATING: Open Fields & Evidence (UKES hard requirements)

Per the UKES T&Cs §5.2, a complete application requires **Business Plan, CV, Financial Plan, Passport, Proof of Address** — plus the portal's document list and business questions. Your own critical path (Evidence Pack p.2) is correct. Sequenced by lead time:

| # | Item | Route/portal requirement | Lead time | Status |
|---|---|---|---|---|
| 1 | **Bank statements — £1,270 held 28 consecutive days** (E19) | UKVI maintenance funds (out-of-country threshold — confirm current figure at submission) | **28 days — START NOW** | To obtain |
| 2 | **Partnership letters — GoCardless, Plaid/Open Banking, DPS** (E12/A4) | Third-party evidence of commercial traction | 2–4 weeks (request immediately) | To obtain |
| 3 | **CV** (E15) | UKES required document | 1 day | To obtain |
| 4 | **Companies House record — Storegrill Inc Ltd No. 14581073** (E4/E17, A6) | Founder integrality & ownership | Same day (online) | To obtain |
| 5 | **Proof of address** (bank statement / utility bill) | UKES required document + portal upload | With #1 | To obtain |
| 6 | **Passport certified copy** (No. A07392874, exp. 28 Nov 2027) | Portal upload | Have copy — get certification | In hand / certify |
| 7 | **Product walkthrough recording** (E3/A2) | Strongest product proof | 1 day (record from staging) | To record |
| 8 | **Cited market-sizing appendix** (E10/A1) | Replaces illustrative TAM/SAM/SOM (flagged in Application §6.2, BP §3) | 3–5 days (ONS PRS, World Bank remittances, PropTech report) | To draft |
| 9 | **Workbook ratification** (E11/A7) | FA cover: "figures flagged for ratification" — ratify pricing/take rates vs live partner agreements before marking LIVE | 1–2 days | In progress |
| 10 | **Referees (2–3, permission secured)** (E18) | Key-person credibility | 1 week | To obtain |
| 11 | **Active-trading export** (E20) — dated DB summary of users, transactions, agency sign-ups | Genuine trading intent | 1 day | To export |
| 12 | **Fill every [To complete] field:** full Nigerian residential address; UK contact address; NI number if held; Y1 cost lines (Application §7.3); capital invested to date (quantify — Azure, OpenAI, registrations); business entity CH number (after Fix 2); date/sign Declaration §12 | Application completeness | 1 day | Open |
| 13 | **Portal business questions (8)** — type answers in the portal; the PDFs support but do not replace them | Portal Stage 4 | 1 day (draft from pack §§3–8) | To draft |
| 14 | **Confirm UKES fee & template** — £1,000 + VAT per Jul-2025 T&Cs | Payment due at application; application closed after 10 days if unpaid | Instant | Confirm |
| 15 | **Compliance & security documentation pack** (A8) — KYC/AML, GDPR, MTD | Supporting appendix | 2–3 days | To assemble |

**After submission:** due diligence checks → document compliance → business-plan appraisal; service standard **up to 21 working days** from all documents accepted as compliant (T&Cs §5.1). If refused, note: procedural challenges only on process breaches (21 working days, info@ukesapp.co.uk); new material requires a new application.

---

## 4. Do-Not-Cross Lines (the pack's strengths — preserve them)

- [ ] Do **not** upgrade the blockchain title layer from "Y3+ roadmap" to a headline claim anywhere (E8 honesty guard).
- [ ] Do **not** present the US$200k Microsoft for Startups credit as cash, investment, or maintenance funds — in-kind viability evidence only (correctly framed today; keep it).
- [ ] Do **not** mark any evidence item LIVE without an objective artifact (screenshot, export, letter) — the pack's integrity note is an asset; keep it literally true.
- [ ] Do **not** reintroduce a £50k investment claim — the route has no minimum (correct as written); £50k appears only as an optional settlement/ILR indicator.
- [ ] Do **not** let the two audience documents (deck vs pack) diverge again after reconciliation — assign one financial model as the single source of truth for both.

---

## 5. Suggested Sequence

1. **This week:** Fix 2 (entity) · Fix 3 (sensitivity maths) · #1 bank statements started · #2 partnership letters requested · Fix 1 Option A/B decided.
2. **Week 2:** Fix 1 executed · #3–#7 documents · Fix 4–7 text edits · #8 market-sizing appendix.
3. **Week 3:** Fix 8–13 polish · #9 workbook ratification · full read-through as an assessor (do the numbers survive a sceptical audit?).
4. **Week 4:** Freeze versions, sign Declaration, portal registration → demographics → due diligence → uploads → business questions → payment (£1,000 + VAT).

---

## 6. Verified — Do Not Rework (already reconciled)

- Revenue streams × driver grid = headline figures £431k / £1.35m / £3.71m / £8.01m / £14.70m ✓
- P&L arithmetic incl. EBITDA margins 32% → 52% ✓ · Balance sheet balances all years ✓
- Headcount 4/9/16/24/34 total, UK 4→20 — consistent across Application §9, BP §14, Evidence Pack E14 ✓
- BP §13.3 corridor GMV (7.5/24/64/143/270) = FA escrow + corridor GMV ✓
- Unit economics: CAC payback ≈ £1,125 CAC / (£3,200 × 88%) ≈ 5 months ✓ · Y2 new clients = 160 ✓
- Valuation table multiples ✓ (£14.7m × 4x/6x/7–9x; £7.6m EBITDA × 8–12x)
- Route facts: no £50k minimum · £1,270 maintenance (out-of-country) · MFS credit framing · blockchain roadmap positioning ✓

---

*Prepared as a working checklist from a full coherence review of the four-document endorsement package plus the Q3 2026 pitch deck and UKES portal/T&C documents. Tick items off directly in this file; it is the master fix list.*
