DO $$ DECLARE
  admin_id UUID;
BEGIN
  SELECT id INTO admin_id FROM auth.users WHERE role IN ('admin','super_admin') ORDER BY "createdAt" ASC LIMIT 1;
  IF admin_id IS NULL THEN admin_id := '00000000-0000-0000-0000-000000000001'; END IF;

  -- ============================================================
  -- MONTH 1 — SEPTEMBER 2025 (Posts 1–6)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000001-0000-0000-0000-000000000001',
    admin_id,
    'Launch Announcement — Meet NextRoof',
    'launch-announcement-meet-nextroof',
    'Introducing NextRoof — the operating system for UK property management software, replacing 6+ disconnected tools.',
    'Introducing NextRoof — the operating system for UK property management.

For too long, UK landlords and letting agents have glued together 6+ disconnected tools: spreadsheets for rent tracking, paper files for compliance, WhatsApp for maintenance, email for leases, separate accounting software, and a calculator for yield projections.

NextRoof replaces all of them.

What NextRoof does:
- Automated rent collection via Open Banking
- AI maintenance triage with contractor marketplace
- Blockchain-verified compliance certificates
- Kiki AI valuation assistant
- Multi-currency support for diaspora investors
- Full CRM pipeline from lead to tenancy

The numbers that matter:
- 6 tools replaced by 1 platform
- £1,920–£6,180/year saved per property manager
- 60% faster maintenance response
- 100% compliance tracking

We built this because the UK property industry deserves better than 1990s tools for a £9 trillion market.

Try NextRoof free at nextroof.co.uk',
    'Company News',
    '["launch","proptech","UK property","landlord software","property management"]'::jsonb,
    'scheduled',
    '2025-09-02 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-01-sep/01-launch-announcement.svg',
    true,
    NOW(),
    NOW()
  ),
  (
    'a0000001-0000-0000-0000-000000000002',
    admin_id,
    'Six Tools Replaced — 1 Platform',
    'six-tools-replaced-1-platform',
    'Average UK property managers pay £1,920–£6,180/year for 6 tools that one platform can replace.',
    'The average UK property manager pays for 6 different tools:

1. Rent collection software — £240/yr
2. Maintenance management — £360/yr
3. Compliance tracking — £480/yr
4. Tenant communication — £180/yr
5. Accounting software — £300/yr
6. Listing/CRM tool — £360/yr

Total: £1,920–£6,180/year per manager.

That''s before you account for the hidden costs:
- Time lost switching between apps (avg 4.2 hrs/week)
- Data silos causing missed compliance deadlines
- Duplicated entry leading to errors

NextRoof replaces all 6. One login. One dashboard. One price.

See how much you could save → nextroof.co.uk',
    'Market Insights',
    '["cost comparison","property tools","UK landlord","SaaS","platform"]'::jsonb,
    'scheduled',
    '2025-09-04 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-01-sep/02-six-tools-replaced.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000001-0000-0000-0000-000000000003',
    admin_id,
    'Why Top UK Agencies Are Switching to NextRoof',
    'why-top-agencies-switching-nextroof',
    '200 UK agencies surveyed: top performers all consolidated their tech stack into one unified platform.',
    'We surveyed 200 UK letting agencies. The top performers had one thing in common:

They consolidated their tech stack.

The agencies managing 200+ properties all used a single platform for:
- Lead management and CRM
- Tenant onboarding
- Rent collection
- Maintenance routing
- Compliance tracking
- Financial reporting

Meanwhile, agencies using 4+ separate tools spent:
- 12 extra hours/week on admin
- £2,400 more per year on subscriptions
- 3x more likely to miss compliance deadlines

NextRoof gives you all 6 modules in one place.

Book a demo → nextroof.co.uk/demo',
    'How-To Guides',
    '["agency software","letting agent","UK property","CRM","tech stack"]'::jsonb,
    'scheduled',
    '2025-09-09 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-01-sep/03-agent-onboarding.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000001-0000-0000-0000-000000000004',
    admin_id,
    'Introducing Kiki AI — Your Property Valuation Assistant',
    'introducing-kiki-ai-property-valuation',
    'Kiki combines Land Registry data and machine learning for automated house valuations in under 60 seconds.',
    'Meet Kiki AI — NextRoof''s intelligent property valuation assistant.

Kiki combines:
- HM Land Registry price paid data
- Local authority planning records
- Market trend analysis
- Machine learning models trained on 2M+ UK property transactions

What Kiki does in under 60 seconds:
1. Analyses the property address and postcode
2. Cross-references with comparable sales (last 24 months)
3. Factors in local market conditions
4. Generates a valuation range with confidence score
5. Produces a downloadable PDF report

Accuracy: Within 5.2% of actual sale price on 87% of valuations.

Try Kiki now → nextroof.co.uk/kiki',
    'AI & PropTech',
    '["AI valuation","Kiki AI","Land Registry","property technology","machine learning"]'::jsonb,
    'scheduled',
    '2025-09-11 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-01-sep/04-kiki-ai-valuation.svg',
    true,
    NOW(),
    NOW()
  ),
  (
    'a0000001-0000-0000-0000-000000000005',
    admin_id,
    'Blockchain-Verified Compliance Certificates',
    'blockchain-verified-compliance-certificates',
    'Every certificate on NextRoof is blockchain-anchored — 1 in 5 UK rentals have expired or invalid safety certificates.',
    'Did you know? 1 in 5 UK rental properties have an expired or invalid safety certificate.

That''s not just a compliance risk. It''s:
- Up to £30,000 in fines per offence
- Potential criminal prosecution
- Invalid insurance
- Rent repayment orders

NextRoof solves this with blockchain verification.

Every compliance certificate uploaded to NextRoof is:
1. Scanned and validated by AI
2. Expiry dates tracked automatically
3. Anchored to a blockchain ledger
4. Tamper-proof and verifiable by any party

Learn more → nextroof.co.uk/blockchain',
    'Compliance',
    '["blockchain","compliance certificates","UK landlord","safety certificates","property technology"]'::jsonb,
    'scheduled',
    '2025-09-16 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-01-sep/05-blockchain-certificates.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000001-0000-0000-0000-000000000006',
    admin_id,
    'UK Property Market: The Numbers That Matter',
    'uk-property-market-numbers-that-matter',
    'UK property market worth £9 trillion yet 340,000 landlords manage assets with 1990s tools.',
    'The UK property market in numbers:

£9 trillion — total UK property value
340,000 — private landlords in England
£1,226 pcm — average monthly rent (2025)
7.8% — year-on-year rent growth
14 days — average void period
142% — demand vs available stock

Yet most of this £9 trillion market is managed with:
- Paper filing systems
- Spreadsheet rent rolls
- WhatsApp maintenance requests
- Email-based lease management

NextRoof was built to close that gap.

See what better looks like → nextroof.co.uk',
    'Market Insights',
    '["UK property market","rental statistics","landlord data","property investment","market overview"]'::jsonb,
    'scheduled',
    '2025-09-18 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-01-sep/06-uk-property-stats.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 2 — OCTOBER 2025 (Posts 7–12)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000002-0000-0000-0000-000000000001',
    admin_id,
    'EPC Compliance — What Every UK Landlord Must Know',
    'epc-compliance-uk-landlords',
    'All UK rental properties need an EPC rating of E or above.',
    'EPC compliance isn''t optional. It''s the law.

The requirement: All UK rental properties must have an EPC rating of E or above.

The penalties:
- Fine up to £5,000 per property
- Cannot serve a valid Section 21 notice
- Cannot legally let the property

What you need to do now:
1. Check your EPC ratings
2. Identify properties rated F or G
3. Get an updated assessment
4. Plan upgrades
5. Apply for available grants (ECO4, GBIS)

Check your portfolio compliance → nextroof.co.uk',
    'Compliance',
    '["EPC","compliance","UK landlord","energy performance","landlord requirements"]'::jsonb,
    'scheduled',
    '2025-10-02 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-02-oct/01-epc-compliance.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000002-0000-0000-0000-000000000002',
    admin_id,
    '23 UK Landlord Compliance Requirements',
    '23-uk-landlord-compliance-requirements',
    'UK landlords face 23 different compliance requirements — miss one and you risk fines up to £30,000.',
    'UK landlords face 23 different compliance requirements. Miss one and you risk fines up to £30,000.

Safety Certificates (7):
1. Gas Safety Certificate (annual)
2. EICR
3. EPC
4. PAT
5. Legionella Risk Assessment
6. Fire Risk Assessment
7. Smoke and CO Alarm Compliance

Legal Documents (6):
8. AST Agreement
9. How to Rent Guide
10. Deposit Protection Certificate
11. Prescribed Information
12. EPC copy to tenant
13. Gas Safety Certificate copy to tenant

Financial (4):
14. Rent Protection Insurance
15. Buildings Insurance
16. Contents Insurance
17. Right to Rent Checks

Regulatory (3):
18. HMO License
19. Selective License
20. Planning Permission

Ongoing (3):
21. Regular property inspections
22. Rent review documentation
23. Section 21/Section 8 compliance

Get your free compliance audit → nextroof.co.uk/compliance',
    'Compliance',
    '["compliance checklist","UK landlord","safety certificates","legal requirements","property compliance"]'::jsonb,
    'scheduled',
    '2025-10-07 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-02-oct/02-23-compliance-requirements.svg',
    true,
    NOW(),
    NOW()
  ),
  (
    'a0000002-0000-0000-0000-000000000003',
    admin_id,
    '60% Faster Maintenance Response',
    '60-percent-faster-maintenance-response',
    'Average UK maintenance response time is 14 days — NextRoof compresses it to 3 days.',
    'The average UK maintenance response time: 14 days.

With NextRoof: 3 days. That''s 60% faster.

BEFORE (manual): Tenant calls agent. Agent logs request. Agent calls contractor. Contractor quotes. Agent gets approval. Contractor schedules. Average: 14 days.

AFTER (NextRoof): Tenant submits via app with photo. AI triages instantly. Auto-assigns contractor. Landlord approves via push. Contractor confirms. Average: 3 days.

The impact: 60% faster resolution, 73% fewer complaints, 45% lower repair costs.

See the full workflow → nextroof.co.uk',
    'How-To Guides',
    '["maintenance","property management","UK landlord","tenant satisfaction","efficiency"]'::jsonb,
    'scheduled',
    '2025-10-09 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-02-oct/03-maintenance-response.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000002-0000-0000-0000-000000000004',
    admin_id,
    'Contractor Marketplace — Every Tradesperson Verified',
    'contractor-marketplace-tradesperson-verified',
    'Every tradesperson is DBS-checked, insurance-verified, and certification-validated.',
    'Finding a reliable contractor is one of the biggest headaches for UK landlords.

NextRoof''s Contractor Marketplace solves it:
- DBS-checked
- Insurance-verified
- Certification-validated (Gas Safe, NICEIC)
- Reviews verified from real tenants and agents

How it works:
1. Submit a maintenance request
2. AI matches you with 3 qualified local contractors
3. Compare quotes, reviews, and availability
4. Book directly through the platform
5. Track the job from start to finish

Browse our contractor network → nextroof.co.uk/contractors',
    'Product Updates',
    '["contractor marketplace","maintenance","UK property","tradespeople","property management"]'::jsonb,
    'scheduled',
    '2025-10-14 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-02-oct/04-contractor-marketplace.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000002-0000-0000-0000-000000000005',
    admin_id,
    'Automated Rent Collection — Powered by Open Banking',
    'automated-rent-collection-open-banking',
    'NextRoof rent collection powered by Open Banking — auto-collect, smart reminders, AI arrears prediction.',
    'Rent collection shouldn''t be a full-time job.

The NextRoof way:
- Open Banking auto-collects on due date
- Smart reminders at -3, -1, +1, +3 days
- AI predicts which tenants will pay late (30 days advance)
- Auto-generates arrears letters
- Real-time dashboard showing collection rate

Results: 94% on-time collection (up from 78%), 67% reduction in chasing time.

Set up auto-collection → nextroof.co.uk/rent',
    'AI & PropTech',
    '["rent collection","Open Banking","UK landlord","arrears","automation"]'::jsonb,
    'scheduled',
    '2025-10-16 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-02-oct/05-rent-collection.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000002-0000-0000-0000-000000000006',
    admin_id,
    'The Real Cost of Rent Arrears — £12,000',
    'real-cost-rent-arrears-12000',
    'Average landlord loses £12,000 per bad tenant.',
    'What does a bad tenant actually cost?

Unpaid rent (avg 4 months): £4,904
Legal fees: £2,500
Void period (3 months): £3,678
Property damage: £1,200
Re-letting costs: £500
Admin and time: £800
Total: £13,582

That''s not worst case. That''s the average.

How to prevent it:
1. Thorough tenant referencing
2. Rent guarantee insurance
3. Early arrears detection (AI prediction)
4. Quick intervention protocols
5. Regular property inspections

Protect your portfolio → nextroof.co.uk',
    'Finance',
    '["rent arrears","UK landlord","tenant cost","financial impact","risk management"]'::jsonb,
    'scheduled',
    '2025-10-21 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-02-oct/06-rent-arrears-cost.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 3 — NOVEMBER 2025 (Posts 13–18)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000003-0000-0000-0000-000000000001',
    admin_id,
    'African Diaspora Property Investment — The USD 50B+ Opportunity',
    'african-diaspora-property-investment-50b',
    'African diaspora sends USD 50B+ home annually — growing share goes to property investment.',
    'The African diaspora sends over USD 50 billion home every year.

A growing share goes to property investment — both in the UK and across Africa.

The opportunity:
- 1.5M+ African diaspora in the UK
- Average remittance: £8,400/year
- 34% of remittances go to investment
- Property is the #1 investment choice

NextRoof solves every challenge of cross-border property management.

Start your diaspora portfolio → nextroof.co.uk',
    'Market Insights',
    '["diaspora investment","African property","UK property","remittance","cross-border"]'::jsonb,
    'scheduled',
    '2025-11-04 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-03-nov/01-diaspora-50b.svg',
    true,
    NOW(),
    NOW()
  ),
  (
    'a0000003-0000-0000-0000-000000000002',
    admin_id,
    '6 Currencies, 1 Platform',
    'multi-currency-property-management-6-currencies',
    'NextRoof supports multi-currency property management across GBP, NGN, GHS, KES, ZAR, and AED.',
    'Managing property across borders means managing multiple currencies.

NextRoof supports 6 currencies: GBP, NGN, GHS, KES, ZAR, AED.

What this means:
- Collect rent in local currency
- Pay contractors in their currency
- Track portfolio value in your preferred currency
- Real-time exchange rates (no hidden markups)

The FX savings: Traditional banks charge 3-5%. Wise integration on NextRoof saves you £350+ per year.

Manage your multi-currency portfolio → nextroof.co.uk',
    'Product Updates',
    '["multi-currency","FX","diaspora","property management","cross-border"]'::jsonb,
    'scheduled',
    '2025-11-06 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-03-nov/02-multi-currency.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000003-0000-0000-0000-000000000003',
    admin_id,
    'Short-Term Rental Yields — +40% More',
    'short-term-rental-yields-40-percent-more',
    'Short-term rental yields reach 8–12% versus 4–6% for long-lets.',
    'Short-term rental yields vs long-let yields:

Long-let: 4-6% gross yield
Short-let: 8-12% gross yield

That''s up to 40% more income from the same property.

But short-lets require: Dynamic pricing, guest communication, cleaning coordination, multi-platform listing, compliance.

NextRoof Short-Let Module handles all of it.

Calculate your short-let potential → nextroof.co.uk/shortlet',
    'How-To Guides',
    '["short-term rental","Airbnb","rental yield","UK property","property investment"]'::jsonb,
    'scheduled',
    '2025-11-11 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-03-nov/03-short-lets-yield.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000003-0000-0000-0000-000000000004',
    admin_id,
    'AI Virtual Staging — From Empty Room to Sold in 30 Seconds',
    'ai-virtual-staging-empty-room-sold',
    'AI virtual staging transforms empty rooms into photorealistic staged images in under 30 seconds.',
    'Empty properties don''t sell. Staged properties sell 73% faster.

But physical staging costs £1,500-£5,000 per property.

AI Virtual Staging — included free in NextRoof:
1. Upload empty room photos
2. AI generates photorealistic staged images
3. Choose from 12 design styles
4. Download ready-to-list images
5. Time: 30 seconds. Cost: £0.

Stage your next listing → nextroof.co.uk/staging',
    'AI & PropTech',
    '["virtual staging","AI","property marketing","UK property","listing"]'::jsonb,
    'scheduled',
    '2025-11-13 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-03-nov/04-virtual-staging.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000003-0000-0000-0000-000000000005',
    admin_id,
    'From Brixton to Lagos — Diaspora Investor Dashboard',
    'from-brixton-to-lagos-diaspora-investor',
    'NextRoof helps diaspora investors manage UK and African properties from one cross-border dashboard.',
    'Meet Adebayo. He lives in Brixton. He owns 3 properties:
- 1 flat in Peckham
- 1 house in Lekki, Lagos
- 1 apartment in East Legon, Accra

Before NextRoof: 3 spreadsheets, 3 bank accounts, 3 agents, 4 currencies, 12 hours/month admin.

After NextRoof: 1 dashboard, rent collected in GBP/NGN/GHS, compliance tracked, 2 hours/month admin.

The numbers: 83% admin reduction, £350/year FX savings, 100% compliance.

Join Adebayo → nextroof.co.uk',
    'Product Updates',
    '["diaspora investor","property portfolio","cross-border","UK property","African property"]'::jsonb,
    'scheduled',
    '2025-11-18 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-03-nov/05-diaspora-investor.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000003-0000-0000-0000-000000000006',
    admin_id,
    'Blockchain for Property — Not Crypto, Trust',
    'blockchain-property-trust-not-crypto',
    'Blockchain for property is not crypto — it creates tamper-proof, verifiable compliance records.',
    'Let''s clear something up. Blockchain is not Crypto.

Blockchain is a technology that creates tamper-proof, verifiable records.

How NextRoof uses blockchain:
1. Hashed — unique digital fingerprint
2. Timestamped — exact date recorded
3. Anchored — stored on distributed ledger
4. Verified — any party can confirm authenticity

Trust is the foundation of good property management. Blockchain makes trust verifiable.

Learn more → nextroof.co.uk/blockchain',
    'Compliance',
    '["blockchain","compliance","property technology","digital trust","UK property"]'::jsonb,
    'scheduled',
    '2025-11-20 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-03-nov/06-blockchain-trust.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 4 — DECEMBER 2025 (Posts 19–24)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000004-0000-0000-0000-000000000001',
    admin_id,
    '2024 Year in Review — The Numbers',
    '2024-year-in-review-the-numbers',
    'NextRoof first year: 2,400+ users, £180M+ property value managed, 12,000+ maintenance requests resolved.',
    '2024 was NextRoof''s first full year.

Platform numbers: 2,400+ users, 47 agencies, 8,400+ properties, £180M+ value tracked, 12,000+ maintenance requests resolved.

Impact: £2.4M saved in admin costs, 60% faster maintenance, 100% compliance, 340+ hours saved per agency.

Growth: 340% user growth, 8 markets, 6 currencies, 500+ contractors.

Join us → nextroof.co.uk',
    'Company News',
    '["year in review","startup","UK property","growth","milestones"]'::jsonb,
    'scheduled',
    '2025-12-02 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-04-dec/01-year-in-review.svg',
    true,
    NOW(),
    NOW()
  ),
  (
    'a0000004-0000-0000-0000-000000000002',
    admin_id,
    'Christmas Compliance Checklist',
    'christmas-compliance-checklist',
    'Before Christmas dinner, make sure your properties are compliant.',
    'Before you enjoy Christmas dinner, check:
- Gas Safety Certificate — valid?
- EPC Rating — E or above?
- Deposit Protection — within 30 days?
- EICR — within 5 years?
- Smoke and CO Alarms — tested?
- Tenant documents — all provided?
- Right to Rent — checks complete?

The holiday risk: Gas emergencies spike, CO risk increases, insurance claims rise 40%.

Get your free compliance audit → nextroof.co.uk/christmas',
    'Compliance',
    '["Christmas","compliance","UK landlord","safety","holiday checklist"]'::jsonb,
    'scheduled',
    '2025-12-04 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-04-dec/02-christmas-compliance.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000004-0000-0000-0000-000000000003',
    admin_id,
    '5 Proptech Trends That Will Define 2025',
    '5-proptech-trends-define-2025',
    'AI-powered management, blockchain registries, Open Banking, IoT sensors, diaspora platforms.',
    '5 trends that will define 2025:

1. AI-Powered Property Management — maintenance triage, rent pricing, arrears prediction
2. Blockchain Compliance Registries — tamper-proof digital certificates
3. Open Banking Integration — real-time financial data
4. IoT Sensor Networks — water leak detection, energy monitoring
5. Diaspora Investment Platforms — cross-border property management

NextRoof is already building all 5.

Stay ahead → nextroof.co.uk',
    'Market Insights',
    '["proptech trends","2025","AI","blockchain","property technology"]'::jsonb,
    'scheduled',
    '2025-12-09 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-04-dec/03-2025-predictions.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000004-0000-0000-0000-000000000004',
    admin_id,
    'Thank You — To Every Early Adopter',
    'thank-you-every-early-adopter',
    'To every early adopter: you didn''t just use our platform — you co-built it.',
    'To every early adopter of NextRoof:

You didn''t just use our platform. You co-built it.

When you reported a bug at 2am, you made us better.
When you suggested a feature, you shaped our roadmap.
When you onboarded your first tenant, you validated our vision.

Your feedback: ''NextRoof saved us 12 hours a week'' — Thamesview Properties
''We went from 12 violations to zero in 6 months'' — Greenfield Estates

Here''s to an even bigger 2025.

Join us → nextroof.co.uk',
    'Company News',
    '["thank you","early adopters","community","UK property","milestones"]'::jsonb,
    'scheduled',
    '2025-12-11 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-04-dec/04-user-thank-you.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000004-0000-0000-0000-000000000005',
    admin_id,
    'Santa the Landlord',
    'santa-the-landlord',
    'Santa manages one property with one tenant — even he could use NextRoof.',
    'Santa Claus: Property Manager.

His portfolio: 1 property (the grotto), 1 tenant (elf), rent paid in mince pies.

His compliance issues: No EPC (open fire = G rating), no gas safety, EICR unknown.

If Santa used NextRoof: Compliance dashboard, maintenance triage, auto-debit mince pies, blockchain certificates.

Merry Christmas from NextRoof.

Happy holidays → nextroof.co.uk',
    'Company News',
    '["Christmas","humour","landlord","holiday","fun"]'::jsonb,
    'scheduled',
    '2025-12-16 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-04-dec/05-santa-landlord.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000004-0000-0000-0000-000000000006',
    admin_id,
    '2025 Roadmap — What is Coming',
    '2025-roadmap-whats-coming',
    'IoT sensor integration, AI assistant v2, diaspora investment portal, analytics suite.',
    '2025 Roadmap:

Q1: IoT Sensor Integration — water leak, energy monitors, predictive maintenance
Q2: Kiki AI v2 — natural language queries, automated triage
Q3: Diaspora Investment Portal — 15 markets, multi-currency analytics
Q4: Analytics Suite — portfolio dashboards, market comparisons, ROI calculators

Also: White-label platform, commercial property module, mobile app v2.

Follow our progress → nextroof.co.uk/roadmap',
    'Product Updates',
    '["roadmap","2025","product updates","UK property","innovation"]'::jsonb,
    'scheduled',
    '2025-12-18 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-04-dec/06-roadmap-preview.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 5 — JANUARY 2026 (Posts 25–30)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000005-0000-0000-0000-000000000001',
    admin_id,
    '2025 Planning Guide for UK Property Managers',
    '2025-planning-guide-uk-property-managers',
    '12 actionable items every UK lettings agent should do in January.',
    'January is planning month. 12 things every UK property manager should do:

Week 1: Portfolio Audit — review compliance, EPC ratings, insurance, rent levels
Week 2: Financial Planning — revenue targets, budgets, contractor agreements
Week 3: Technology Review — audit tech stack, identify automation opportunities
Week 4: Team and Growth — review performance, set KPIs, plan development

The shortcut: NextRoof automates 7 out of 16 tasks.

Start 2025 right → nextroof.co.uk',
    'How-To Guides',
    '["planning guide","2025","UK landlord","property management","January"]'::jsonb,
    'scheduled',
    '2026-01-06 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-05-jan/01-planning-guide.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000005-0000-0000-0000-000000000002',
    admin_id,
    'NextRoof IoT — Smart Sensors for Property',
    'nextroof-iot-smart-sensors-property',
    'Smart water sensors, energy monitors, and predictive maintenance.',
    'NextRoof IoT is here.

Sensors: Water Leak (£49, prevents £10,000+ damage), Energy Monitor (saves £200-400/year), Temperature/Humidity (prevents mould), Door/Window (security).

How it works: WiFi sensors, real-time dashboard, AI analysis, proactive alerts.

Early access: First 500 users get 3 free sensors with annual plan.

Claim your sensors → nextroof.co.uk/iot',
    'Product Updates',
    '["IoT","smart sensors","property management","UK property","predictive maintenance"]'::jsonb,
    'scheduled',
    '2026-01-08 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-05-jan/02-iot-launch.svg',
    true,
    NOW(),
    NOW()
  ),
  (
    'a0000005-0000-0000-0000-000000000003',
    admin_id,
    'UK Landlord Tax Guide — Self-Assessment',
    'uk-landlord-tax-guide-self-assessment',
    'January 31 Self-Assessment deadline — what changed for 2024/25.',
    'January 31: Self-Assessment deadline.

What UK landlords need to know:
1. Section 24 — full restriction now in effect
2. Capital Gains Tax — £3,000 annual exempt, 18%/24% rates
3. Wear and Tear Allowance — replacement items relief
4. Making Tax Digital — digital records mandatory from April 2026

NextRoof generates HMRC-ready reports.

Prepare your tax return → nextroof.co.uk/tax',
    'Finance',
    '["landlord tax","self-assessment","HMRC","UK landlord","property tax"]'::jsonb,
    'scheduled',
    '2026-01-13 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-05-jan/03-tax-deadline.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000005-0000-0000-0000-000000000004',
    admin_id,
    'CRM Spotlight — Lead to Tenancy in One Pipeline',
    'crm-spotlight-lead-to-tenancy-pipeline',
    'NextRoof CRM takes lead inquiry to tenancy signed in one pipeline.',
    'NextRoof CRM: From Lead to Tenancy.

Stage 1: Lead Capture — website inquiry, portal leads, referral tracking
Stage 2: Qualification — AI scoring, automated responses, viewing scheduler
Stage 3: Application — digital form, Right to Rent, income verification
Stage 4: Tenancy — digital lease, deposit protection, move-in checklist

Results: 3x higher conversion, 67% faster time-to-let.

Try the CRM → nextroof.co.uk/crm',
    'Product Updates',
    '["CRM","letting agent","UK property","lead management","sales pipeline"]'::jsonb,
    'scheduled',
    '2026-01-15 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-05-jan/04-crm-spotlight.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000005-0000-0000-0000-000000000005',
    admin_id,
    '5 Measurable Property Goals for 2025',
    '5-measurable-property-goals-2025',
    '97% occupancy, 80% retention, under 24-hour maintenance, 100% compliance, 15% revenue growth.',
    '5 measurable goals for 2025:

1. 97% Occupancy Rate (current average: 93%)
2. 80% Tenant Retention (current: 65%)
3. Under 24-Hour Maintenance Response (current: 14 days)
4. 100% Compliance (current: 78%)
5. 15% Revenue Growth

NextRoof tracks all 5 in real-time.

Set your goals → nextroof.co.uk',
    'How-To Guides',
    '["goals","2025","UK landlord","property management","KPIs"]'::jsonb,
    'scheduled',
    '2026-01-20 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-05-jan/05-new-year-goals.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000005-0000-0000-0000-000000000006',
    admin_id,
    'UK Rental Market Data — January 2025',
    'uk-rental-market-data-january-2025',
    'Average UK rent £1,226 pcm up 7.8% YoY — demand at 142% of stock.',
    'UK Rental Market — January 2025:

Average rent: £1,226 pcm (+7.8% YoY)
Demand: 142% of available stock
Average void: 14 days
Average yield: 5.2%

Regional: London £2,100 (+6.2%), NW £980 (+9.4%, 6.9% yield), Yorkshire £850 (+10.2%, 6.4% yield).

Track market data → nextroof.co.uk/market',
    'Market Insights',
    '["UK rental market","rental data","property market","yield","market analysis"]'::jsonb,
    'scheduled',
    '2026-01-22 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-05-jan/06-uk-rental-market.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 6 — FEBRUARY 2026 (Posts 31–36)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000006-0000-0000-0000-000000000001',
    admin_id,
    'Happy Tenants Stay 35% Longer',
    'happy-tenants-stay-35-percent-longer',
    'Happy tenants stay 35% longer — tenant portal drives faster responses.',
    'Happy tenants stay 35% longer. That''s data from 8,400+ tenancies.

What makes tenants happy: Fast maintenance, clear communication, easy rent payment, digital document access, responsive landlord.

NextRoof Tenant Portal delivers all 5.

The business case: 35% longer tenancies = £4,200 saved per tenant.

Make your tenants happy → nextroof.co.uk/tenant-portal',
    'Market Insights',
    '["tenant satisfaction","tenant retention","UK property","property management","landlord tips"]'::jsonb,
    'scheduled',
    '2026-02-03 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-06-feb/01-happy-tenants.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000006-0000-0000-0000-000000000002',
    admin_id,
    'Love Your Landlord — Valentine Appreciation',
    'love-your-landlord-valentines',
    'To the good landlords in the UK who actually care.',
    'Happy Valentine''s Day to the good landlords.

The good ones: Respond within 24 hours, invest in condition, treat tenants as partners, communicate proactively.

The numbers: 35% longer tenancies, £4,200 saved per avoided turnover, 3x more referrals.

We built NextRoof for the good landlords.

Manage with care → nextroof.co.uk',
    'Company News',
    '["Valentine","good landlord","UK property","tenant relationship","appreciation"]'::jsonb,
    'scheduled',
    '2026-02-05 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-06-feb/02-valentine-landlord.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000006-0000-0000-0000-000000000003',
    admin_id,
    'Deposit Protection — 30 Days or 3x Penalties',
    'deposit-protection-compliance-30-days',
    'Every deposit must be protected within 30 days — failure means 1x to 3x penalties.',
    'Deposit protection isn''t optional.

The law: Protect within 30 days. Serve Prescribed Information within 30 days.

Penalties: 1x to 3x deposit amount. £1,500 deposit = up to £4,500 penalty.

Common mistakes: Protecting late, forgetting to re-protect, not serving Prescribed Information.

NextRoof auto-tracks: 30-day countdown, auto-generates Prescribed Information, compliance dashboard.

Protect yourself → nextroof.co.uk/compliance',
    'Compliance',
    '["deposit protection","UK landlord","compliance","penalties","tenancy law"]'::jsonb,
    'scheduled',
    '2026-02-10 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-06-feb/03-deposit-protection.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000006-0000-0000-0000-000000000004',
    admin_id,
    'Online Reputation — How Reviews Affect Your Property',
    'online-reputation-reviews-affect-property',
    '4.5+ star agencies let 23% faster and command 5–8% higher rents.',
    'Your online reputation is revenue.

Agencies with 4.5+ stars: let 23% faster, command 5-8% higher rents.
78% of tenants check reviews before viewing.

What drives reviews: Maintenance response (42%), communication (28%), property condition (18%).

NextRoof helps you earn better reviews.

Build your reputation → nextroof.co.uk',
    'Market Insights',
    '["online reputation","reviews","UK property","letting agent","landlord tips"]'::jsonb,
    'scheduled',
    '2026-02-12 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-06-feb/04-reputation-reviews.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000006-0000-0000-0000-000000000005',
    admin_id,
    'Tenant Portal — Everything in One App',
    'tenant-portal-everything-one-app',
    'Maintenance, rent payments, documents, communication — all in one portal.',
    'NextRoof Tenant Portal:

Maintenance: Submit with photos, track progress, rate the job.
Rent: Auto-debit, payment history, receipts.
Documents: Lease, certificates, reports.
Communication: Message agent, emergency contacts.

Why tenants love it: 24/7 access, everything in one place.
Why landlords love it: 67% fewer inquiries, 35% higher retention.

Give tenants the experience they deserve → nextroof.co.uk/tenant-portal',
    'Product Updates',
    '["tenant portal","UK property","tenant experience","PropTech","property management"]'::jsonb,
    'scheduled',
    '2026-02-17 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-06-feb/05-tenant-experience.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000006-0000-0000-0000-000000000006',
    admin_id,
    'True Cost of Tenant Turnover — £3,500+',
    'true-cost-tenant-turnover-3500',
    'Void £560, refurb £1,000, re-letting £400, referencing £200, compliance £275.',
    'Every tenant departure costs £3,500-£5,000.

Breakdown: Void £560, refurb £800-£1,200, re-letting £300-£500, referencing £150-£250, compliance £200-£350.

Real example: 2-bed Manchester flat, annual rent £14,400, turnover cost £3,800.

If tenant stays 2 years vs 1: £1,900/year saved.

Retention is the highest-ROI investment.

Improve retention → nextroof.co.uk',
    'Finance',
    '["tenant turnover","cost analysis","UK landlord","property management","retention"]'::jsonb,
    'scheduled',
    '2026-02-19 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-06-feb/06-tenant-cost.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 7 — MARCH 2026 (Posts 37–42)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000007-0000-0000-0000-000000000001',
    admin_id,
    'Spring Lettings Market — Peak Season Kickoff',
    'spring-lettings-market-kickoff',
    'Spring is peak lettings season — Rightmove sees a 34% spike in listings from March to April.',
    'Spring is peak lettings season. Rightmove sees 34% spike in listings March-April.

Get ahead: compliance audit, AI virtual staging, market rate review, clear maintenance, update listings.

The landlords who prepare in February let faster in March.

Start your spring prep → nextroof.co.uk',
    'How-To Guides',
    '["spring lettings","UK property","peak season"]'::jsonb,
    'scheduled',
    '2026-03-03 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-07-mar/01-spring-market.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000007-0000-0000-0000-000000000002',
    admin_id,
    'AI Lead Scoring — Hot, Warm, or Cold',
    'ai-lead-scoring-hot-warm-cold',
    'NextRoof AI Lead Scoring ranks every inquiry — hot leads get 87% conversion within 30 minutes.',
    'Not all leads are equal. NextRoof AI Lead Scoring ranks every lead.

Hot: Call within 30 min (87% conversion). Warm: 24 hours (52%). Cold: nurture (12%).

Result: 3x higher conversion.

Try AI lead scoring → nextroof.co.uk/crm',
    'AI & PropTech',
    '["lead scoring","AI","UK property"]'::jsonb,
    'scheduled',
    '2026-03-05 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-07-mar/02-lead-prospecting.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000007-0000-0000-0000-000000000003',
    admin_id,
    'Now Live in Lagos and Accra',
    'now-live-lagos-accra',
    'NextRoof expands to Nigeria and Ghana — NGN and GHS currency, local compliance, local contractor networks.',
    'NextRoof is now live in Nigeria and Ghana.

NGN and GHS support, local compliance, local contractor networks, local payment rails.

8 markets. 6 currencies. 1 platform.

Get started → nextroof.co.uk',
    'Company News',
    '["Nigeria","Ghana","diaspora investment","expansion"]'::jsonb,
    'scheduled',
    '2026-03-10 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-07-mar/03-nigeria-ghana-launch.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000007-0000-0000-0000-000000000004',
    admin_id,
    '50 Properties in 5 Minutes — Bulk Upload',
    '50-properties-5-minutes-bulk-upload',
    'Manual listing is dead — NextRoof Bulk Upload imports CSV, auto-maps fields, and publishes to multiple portals.',
    'Manual listing is dead.

NextRoof Bulk Upload: CSV import, AI auto-mapping, photo auto-mapping, publish to multiple portals.

50 properties in under 5 minutes.

Try bulk upload → nextroof.co.uk',
    'Product Updates',
    '["bulk upload","UK property","efficiency"]'::jsonb,
    'scheduled',
    '2026-03-12 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-07-mar/04-bulk-listing.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000007-0000-0000-0000-000000000005',
    admin_id,
    'Lead Conversion — 30 Minutes Wins',
    'lead-conversion-30-minutes-wins',
    'Responding in 30 minutes delivers 3.2x conversion — NextRoof CRM automates speed and personalisation.',
    'Speed wins in lead conversion.

Response in 30 min: 3.2x conversion. In 1 hour: 2.1x. In 24 hours: 0.6x.

Personalised responses convert 2.8x higher.

NextRoof CRM automates both speed and personalisation.

Book a demo → nextroof.co.uk/crm',
    'Market Insights',
    '["lead conversion","UK property","CRM"]'::jsonb,
    'scheduled',
    '2026-03-17 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-07-mar/05-lead-conversion.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000007-0000-0000-0000-000000000006',
    admin_id,
    'Portfolio Spring Cleaning — 10-Point Checklist',
    'portfolio-spring-cleaning-10-point',
    'A 10-point compliance and maintenance checklist to get your portfolio ready for peak season.',
    'Spring cleaning for your portfolio:

1. Gas Safety 2. EPC 3. Deposits 4. EICR 5. Rent Review 6. Insurance 7. Maintenance 8. Tenant Details 9. Photos 10. Regulatory Changes

NextRoof checks all 10 automatically.

Start your audit → nextroof.co.uk',
    'How-To Guides',
    '["spring cleaning","compliance","UK landlord"]'::jsonb,
    'scheduled',
    '2026-03-19 09:00:00+00',
    NULL,
    '/docs/business/social-media/month-07-mar/06-spring-cleaning.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 8 — APRIL 2026 (Posts 43–48)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000008-0000-0000-0000-000000000001',
    admin_id,
    'Kiki AI Evolved — Full Assistant',
    'kiki-ai-evolved-full-assistant',
    'Kiki AI has evolved from valuation assistant to full AI property management assistant.',
    'Kiki AI has evolved from valuation assistant to full AI property management assistant.

Natural language queries, automated maintenance triage, tenant communication, portfolio insights.

Ask Kiki anything.

Try Kiki v2 → nextroof.co.uk/kiki',
    'AI & PropTech',
    '["AI assistant","Kiki AI","PropTech"]'::jsonb,
    'scheduled',
    '2026-04-02 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-08-apr/01-kiki-evolved.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000008-0000-0000-0000-000000000002',
    admin_id,
    'Document Intelligence — 97.3% Accuracy',
    'document-intelligence-97-accuracy',
    'Upload any property document and get structured data with 97.3% accuracy in 3.2 seconds.',
    'Upload any property document and get structured data.

Accuracy: 97.3%. Speed: 3.2 seconds.

Supported: tenancy agreements, certificates, invoices, inspection reports.

Try document intelligence → nextroof.co.uk',
    'AI & PropTech',
    '["document intelligence","AI","automation"]'::jsonb,
    'scheduled',
    '2026-04-07 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-08-apr/02-document-intelligence.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000008-0000-0000-0000-000000000003',
    admin_id,
    'No-Code Workflow Builder',
    'no-code-workflow-builder',
    'Build custom property management workflows with visual drag-and-drop — no coding required.',
    'Build custom workflows with visual drag-and-drop.

Pre-built templates: arrears escalation, tenant onboarding, maintenance routing.

No coding required.

Build your first workflow → nextroof.co.uk/workflows',
    'Product Updates',
    '["no-code","workflow","automation"]'::jsonb,
    'scheduled',
    '2026-04-09 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-08-apr/03-workflow-builder.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000008-0000-0000-0000-000000000004',
    admin_id,
    'AI Property Descriptions — Unique Listings',
    'ai-property-descriptions-unique',
    'AI generates unique, SEO-optimised property descriptions — 23% more enquiries.',
    'AI generates unique, SEO-optimised property descriptions.

Input: property data. Output: compelling description. A/B testing built in.

Results: 23% more enquiries.

Try AI descriptions → nextroof.co.uk',
    'AI & PropTech',
    '["AI descriptions","property listings","UK property"]'::jsonb,
    'scheduled',
    '2026-04-14 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-08-apr/04-ai-descriptions.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000008-0000-0000-0000-000000000005',
    admin_id,
    'AI vs Human Descriptions — The Data',
    'ai-vs-human-descriptions-data',
    'AI descriptions drive 23% more enquiries — but human writing still wins for premium properties.',
    'AI vs human property descriptions:

AI: +23% enquiries, 18% faster response, 31% better matching.
Human: +15% premium property appeal.

Verdict: AI for volume. Human for premium.

Learn more → nextroof.co.uk',
    'Market Insights',
    '["AI vs human","property descriptions","PropTech"]'::jsonb,
    'scheduled',
    '2026-04-16 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-08-apr/05-ai-vs-human.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000008-0000-0000-0000-000000000006',
    admin_id,
    'Save 12 Hours Per Week — Automation Stats',
    'save-12-hours-automation-stats',
    'Property managers save 8.9 hours per week on admin with NextRoof automation — that''s 460+ hours per year.',
    'Property managers spend 12 hours/week on admin.

NextRoof saves 8.9 hours. That''s 460+ hours/year.

Rent chasing: -2.5 hrs. Maintenance: -1.8 hrs. Compliance: -1.4 hrs.

Automate your portfolio → nextroof.co.uk',
    'Market Insights',
    '["automation","time savings","property management"]'::jsonb,
    'scheduled',
    '2026-04-21 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-08-apr/06-automation-stats.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 9 — MAY 2026 (Posts 49–54)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000009-0000-0000-0000-000000000001',
    admin_id,
    'Ghana Property Market 2025',
    'ghana-property-market-2025',
    'Ghana''s property market delivers 18% YoY rental growth and 8–12% gross yields in prime Accra.',
    'Ghana''s property market: 18% YoY rental growth, 8-12% gross yields in prime Accra.

NextRoof supports Ghana with GHS currency, local compliance, vetted contractors.

Invest in Ghana → nextroof.co.uk/ghana',
    'Market Insights',
    '["Ghana property","diaspora investment","Accra"]'::jsonb,
    'scheduled',
    '2026-05-05 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-09-may/01-ghana-market.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000009-0000-0000-0000-000000000002',
    admin_id,
    'From Inherited Property to 12 Units',
    'inherited-property-to-12-units',
    'Chidinma grew from inherited properties earning £200/month to 12 units generating £4,200/month.',
    'Meet Chidinma. From inherited properties earning £200/month to 12 units generating £4,200/month.

With NextRoof: 2 hours/month management, 8 markets, 6 currencies, 100% compliance.

Write your success story → nextroof.co.uk',
    'Company News',
    '["success story","diaspora investment","property portfolio"]'::jsonb,
    'scheduled',
    '2026-05-07 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-09-may/02-diaspora-stories.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000009-0000-0000-0000-000000000003',
    admin_id,
    'Stop Losing on FX — Wise Integration',
    'stop-losing-fx-wise-integration',
    'Traditional banks charge 3-5% on transfers — NextRoof + Wise delivers mid-market rates, saving £350+ per year.',
    'Traditional banks charge 3-5% on transfers. On £10,000, that''s £300-£500.

NextRoof + Wise = mid-market rates. Save £350/year.

Save on FX → nextroof.co.uk',
    'Product Updates',
    '["FX","Wise","cross-border","property investment"]'::jsonb,
    'scheduled',
    '2026-05-12 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-09-may/03-currency-transfer.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000009-0000-0000-0000-000000000004',
    admin_id,
    'Landlord Insurance Marketplace',
    'landlord-insurance-marketplace',
    'Compare quotes from 12+ insurance providers directly within NextRoof — save up to 35%.',
    'Compare quotes from 12+ providers. Buy directly. Manage all policies in one dashboard.

Save up to 35%.

Compare insurance → nextroof.co.uk/insurance',
    'Product Updates',
    '["insurance","UK landlord","comparison","marketplace"]'::jsonb,
    'scheduled',
    '2026-05-14 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-09-may/04-insurance-marketplace.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000009-0000-0000-0000-000000000005',
    admin_id,
    'Kenya Property Investment — 7.1% GDP',
    'kenya-property-investment-gdp',
    'Kenya''s real estate contributes 7.1% of GDP — Nairobi prime yields 7–10%, emerging areas 12–15%.',
    'Kenya''s real estate: 7.1% GDP contribution, Nairobi prime yields 7-10%, emerging areas 12-15%.

NextRoof supports Kenya with KES currency.

Invest in Kenya → nextroof.co.uk/kenya',
    'Market Insights',
    '["Kenya property","diaspora investment","Nairobi"]'::jsonb,
    'scheduled',
    '2026-05-19 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-09-may/05-kenya-market.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000009-0000-0000-0000-000000000006',
    admin_id,
    '6 Markets, 1 Dashboard',
    '6-markets-1-dashboard',
    'Managing property across 6 markets shouldn''t require 6 platforms — NextRoof unifies everything.',
    'Managing property across 6 markets shouldn''t require 6 platforms.

Currency intelligence, compliance by jurisdiction, multi-channel communication, unified reporting.

Manage globally → nextroof.co.uk',
    'How-To Guides',
    '["multi-market","diaspora investment","cross-border"]'::jsonb,
    'scheduled',
    '2026-05-21 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-09-may/06-multi-market.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 10 — JUNE 2026 (Posts 55–60)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000010-0000-0000-0000-000000000001',
    admin_id,
    'Summer Lettings — Peak Season Checklist',
    'summer-lettings-peak-season',
    'June is peak letting season — compliance audit, dynamic pricing, pre-tenant screening, listing optimisation.',
    'June is peak letting season. Compliance audit, dynamic pricing, pre-tenant screening, listing optimisation.

Get summer-ready → nextroof.co.uk',
    'How-To Guides',
    '["summer lettings","UK property","peak season"]'::jsonb,
    'scheduled',
    '2026-06-02 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-10-jun/01-summer-lettings.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000010-0000-0000-0000-000000000002',
    admin_id,
    'Short-Let Season — Sync All Platforms',
    'short-let-season-sync-all',
    'NextRoof syncs Airbnb, Booking.com, and direct bookings — zero double-bookings with dynamic pricing.',
    'NextRoof syncs Airbnb, Booking.com, and direct bookings. Zero double-bookings. Dynamic pricing. Automated messaging.

Try short-let management → nextroof.co.uk/shortlet',
    'Product Updates',
    '["short-let","Airbnb","UK property"]'::jsonb,
    'scheduled',
    '2026-06-04 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-10-jun/02-short-let-season.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000010-0000-0000-0000-000000000003',
    admin_id,
    '5,000 Short-Let Bookings Analyzed',
    '5000-short-let-bookings-analyzed',
    'Dynamic pricing 3-4x per week delivers 23% more revenue — data from 5,000 short-let bookings.',
    '5,000 bookings analyzed: Dynamic pricing 3-4x/week = 23% more revenue. Response under 10 min = 31% higher conversion.

Get the full report → nextroof.co.uk/data',
    'Market Insights',
    '["short-let data","UK property","dynamic pricing"]'::jsonb,
    'scheduled',
    '2026-06-09 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-10-jun/03-short-let-data.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000010-0000-0000-0000-000000000004',
    admin_id,
    'Johannesburg and Dubai Expansion',
    'johannesburg-dubai-expansion',
    'NextRoof expands to Johannesburg and Dubai — 8 markets, 6 currencies, 1 platform.',
    'NextRoof is now live in Johannesburg and Dubai.

8 markets. 6 currencies. 1 platform.

Join us → nextroof.co.uk',
    'Company News',
    '["expansion","Johannesburg","Dubai","diaspora"]'::jsonb,
    'scheduled',
    '2026-06-11 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-10-jun/04-south-africa-uae.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000010-0000-0000-0000-000000000005',
    admin_id,
    'Refer and Earn GBP 500',
    'refer-earn-gbp-500',
    'Refer an agency to NextRoof and earn GBP 500 when they complete onboarding and list a property.',
    'Refer an agency. They sign up, complete onboarding, list a property. You earn GBP 500.

No limits. Refer 10, earn GBP 5,000.

Refer now → nextroof.co.uk/refer',
    'Product Updates',
    '["referral programme","UK property","earn money"]'::jsonb,
    'scheduled',
    '2026-06-16 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-10-jun/05-referral-program.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000010-0000-0000-0000-000000000006',
    admin_id,
    'AI Seasonal Pricing — 8.4% Rent Increase',
    'ai-seasonal-pricing-rent-increase',
    'AI Seasonal Pricing analyses 14 data sources and re-prices 3-4x per week — average rent increase 8.4%.',
    'AI Seasonal Pricing analyses 14 data sources. Re-prices 3-4x/week.

Results: Average rent increase 8.4%, yield improvement 1.2 percentage points.

Try AI pricing → nextroof.co.uk/pricing',
    'AI & PropTech',
    '["AI pricing","dynamic pricing","UK property"]'::jsonb,
    'scheduled',
    '2026-06-18 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-10-jun/06-seasonal-pricing.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 11 — JULY 2026 (Posts 61–66)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000011-0000-0000-0000-000000000001',
    admin_id,
    'Portfolio Analytics Dashboard',
    'portfolio-analytics-dashboard',
    'One dashboard for portfolio overview, tenant metrics, financial insights, compliance status, and market intelligence.',
    'One dashboard: portfolio overview, tenant metrics, financial insights, compliance status, market intelligence.

Real-time. Actionable. Beautiful.

See your portfolio → nextroof.co.uk/analytics',
    'Product Updates',
    '["analytics","property management","UK property"]'::jsonb,
    'scheduled',
    '2026-07-07 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-11-jul/01-analytics-dashboard.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000011-0000-0000-0000-000000000002',
    admin_id,
    'UK Rental Market Report — Q2 2025',
    'uk-rental-market-report-q2',
    'UK Rental Market Q2 2025: average rent £1,189/month (+6.2% YoY), highest yield NW at 6.9%.',
    'UK Rental Market Q2 2025: Average rent £1,189/month (+6.2% YoY). Highest yield: NW 6.9%. Highest growth: Wales 8.2%.

Get the full report → nextroof.co.uk/report',
    'Market Insights',
    '["UK rental market","market report","property data"]'::jsonb,
    'scheduled',
    '2026-07-09 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-11-jul/02-rental-market-report.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000011-0000-0000-0000-000000000003',
    admin_id,
    'UK Rental Heatmap — Where to Invest',
    'uk-rental-heatmap-where-to-invest',
    'Top yields: Sunderland 8.1%, Stoke 7.6%, Burnley 7.4% — the UK rental heatmap reveals where to invest.',
    'Top yields: Sunderland 8.1%, Stoke 7.6%, Burnley 7.4%.
Top growth: Cardiff 12.4%, Manchester 9.4%, Birmingham 8.8%.
Sweet spot: Manchester 6.9% yield + 9.4% growth.

Explore the heatmap → nextroof.co.uk/heatmap',
    'Market Insights',
    '["rental heatmap","UK property","property investment"]'::jsonb,
    'scheduled',
    '2026-07-14 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-11-jul/03-rent-heatmap.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000011-0000-0000-0000-000000000004',
    admin_id,
    'Zero Fines in 6 Months',
    'zero-fines-6-months',
    'Greenfield Estates went from 12 violations and £47,000 fine risk to zero violations in 6 months.',
    'Greenfield Estates: 12 violations and £47,000 fine risk → 0 violations and 100% compliance in 6 months.

Automated tracking, blockchain certificates, compliance dashboard.

Transform your compliance → nextroof.co.uk',
    'Compliance',
    '["compliance","zero fines","UK property","case study"]'::jsonb,
    'scheduled',
    '2026-07-16 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-11-jul/04-compliance-zero.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000011-0000-0000-0000-000000000005',
    admin_id,
    'White-Label Platform — Your Brand',
    'white-label-platform-your-brand',
    'Your brand, our technology — custom logo, colours, domain, unlimited properties, GBP 499/month.',
    'Your brand. Our technology.

Custom logo, colours, domain. Unlimited properties. GBP 499/month.

Get started → nextroof.co.uk/whitelabel',
    'Product Updates',
    '["white-label","UK property","PropTech","branding"]'::jsonb,
    'scheduled',
    '2026-07-21 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-11-jul/05-white-label.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000011-0000-0000-0000-000000000006',
    admin_id,
    '7 Metrics Every Investor Must Track',
    '7-metrics-every-investor-must-track',
    'Yield, occupancy, turnover, compliance, NOI, ROI, and cash flow — the 7 metrics every property investor needs.',
    'Track these 7 metrics:
1. Yield 2. Occupancy 3. Turnover 4. Compliance 5. NOI 6. ROI 7. Cash Flow

NextRoof tracks all 7 in real-time.

Start tracking → nextroof.co.uk/analytics',
    'How-To Guides',
    '["property metrics","UK property","investment","analytics"]'::jsonb,
    'scheduled',
    '2026-07-23 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-11-jul/06-seven-metrics.svg',
    false,
    NOW(),
    NOW()
  );

  -- ============================================================
  -- MONTH 12 — AUGUST 2026 (Posts 67–72)
  -- ============================================================
  INSERT INTO content.posts (id,"authorId",title,slug,excerpt,body,category,tags,status,"scheduledFor","publishedAt","coverImageUrl",featured,"createdAt","updatedAt")
  VALUES
  (
    'a0000012-0000-0000-0000-000000000001',
    admin_id,
    '1 Year of NextRoof — Happy Anniversary',
    '1-year-nextroof-anniversary',
    '1 year of NextRoof: 1,200+ users, 47 agencies, 8,400+ properties, 8 markets, 99.97% uptime.',
    '1 year of NextRoof.

1,200+ users, 47 agencies, 8,400+ properties, £18.2M rent collected, 8 markets, 99.97% uptime.

Thank you for an incredible first year.

Join us → nextroof.co.uk',
    'Company News',
    '["anniversary","PropTech","UK property","milestone"]'::jsonb,
    'scheduled',
    '2026-08-04 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-12-aug/01-one-year.svg',
    true,
    NOW(),
    NOW()
  ),
  (
    'a0000012-0000-0000-0000-000000000002',
    admin_id,
    'Year 1 Milestones',
    'year-1-milestones',
    'Year 1 milestones: Users 0 to 1,200+, Properties 0 to 8,400+, Markets 1 to 8.',
    'Year 1 milestones: Users 0→1,200+, Properties 0→8,400+, Markets 1→8.

Year 2 targets: 5,000 users, 25,000 properties, 15 markets, £100M rent.

The journey continues → nextroof.co.uk',
    'Company News',
    '["milestones","PropTech","UK property","growth"]'::jsonb,
    'scheduled',
    '2026-08-06 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-12-aug/02-milestones.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000012-0000-0000-0000-000000000003',
    admin_id,
    'Thamesview — 500 Properties, 3 People',
    'thamesview-case-study',
    'Thamesview Properties: 500+ properties managed by 3 people with 73% admin reduction and £67K saved annually.',
    'Thamesview Properties: 500+ properties, 3 people, 73% admin reduction, £67K saved annually, 12.4x ROI in 6 months.

Read the full case study → nextroof.co.uk/case-studies',
    'Company News',
    '["case study","UK property","property management"]'::jsonb,
    'scheduled',
    '2026-08-11 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-12-aug/03-user-stories.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000012-0000-0000-0000-000000000004',
    admin_id,
    'Our 5-Year Vision',
    'our-5-year-vision',
    'From AI maintenance to blockchain histories to a global property operating system — the NextRoof 5-year vision.',
    '5-year vision: Year 2 AI maintenance, Year 3 blockchain histories, Year 4 commercial expansion, Year 5 global operating system.

Follow our journey → nextroof.co.uk',
    'Product Updates',
    '["vision","PropTech","UK property","future"]'::jsonb,
    'scheduled',
    '2026-08-13 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-12-aug/04-five-year-vision.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000012-0000-0000-0000-000000000005',
    admin_id,
    'Community Awards',
    'community-awards',
    'Introducing NextRoof Community Awards — Agent of the Year, Landlord of the Year, Tenant of the Year.',
    'Introducing NextRoof Community Awards. Categories: Agent of the Year, Landlord of the Year, Tenant of the Year.

Prizes: GBP 500 charity donation + trophy.

Nominations open now → nextroof.co.uk/awards',
    'Company News',
    '["community awards","UK property","recognition"]'::jsonb,
    'scheduled',
    '2026-08-18 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-12-aug/05-community-awards.svg',
    false,
    NOW(),
    NOW()
  ),
  (
    'a0000012-0000-0000-0000-000000000006',
    admin_id,
    'Thank You — Year 1 Was About Trust',
    'thank-you-year-1-trust',
    'Year 1 wasn''t about software — it was about trust. You trusted us with your properties, tenants, and compliance.',
    'Year 1 wasn''t about software. It was about trust.

You trusted us with your properties, your tenants, your compliance.

That trust is everything.

Year 2 starts now.

Join us → nextroof.co.uk',
    'Company News',
    '["thank you","PropTech","UK property","trust","community"]'::jsonb,
    'scheduled',
    '2026-08-20 09:00:00+01',
    NULL,
    '/docs/business/social-media/month-12-aug/06-thank-you-montage.svg',
    false,
    NOW(),
    NOW()
  );

END $$;
