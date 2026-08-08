# NextRoof Integration Partner Reference

> Business logic reference: what each integration partner does at its core, and how/what
> NextRoof connects to it. Source of truth for partner classifications, data flows and
> roadmap. Covers the **integrations catalog** (`backend/apps/api-gateway/src/integrations/catalog.ts`,
> 44 adapters) and notes the **segments hub** (`integrations/segments/`).

## How integrations work in NextRoof

- **Catalog adapters** (`adapters/**`): the runtime connectors. Each has `connect`, `disconnect`,
  `testConnection` and optionally `publishProperty` (syndicate), `fetchLeads` (import leads),
  `fetchProperty` (import a property), `fetchViewings`, `onWebhook`.
- **SyncEngineService**: orchestrates property sync (single/bulk, inbound/outbound), lead sync
  and viewing sync; dedup via Redis; jobs tracked in Redis; progress via Kafka events.
- **PortalLeadIngestionService**: cron (every 15 min) pulls leads from connected portal adapters
  into `crm.leads`, dedup by externalId + email.
- **Health & metrics**: `testConnection` per adapter; sync metrics in Redis.
- **Segments hub** (separate system): the dashboard "Integrations Hub" groups partners into 7
  operational segments (tenant-referencing, maintenance, compliance, marketing, lead-management,
  sales-progression, accounting). Several segment partners are placeholder stubs, not wired to
  adapters.

**Direction conventions**: `outbound` = NextRoof → partner; `inbound` = partner → NextRoof;
`bidirectional` = both.

---

## Portals (10)

| Adapter | Core business | What NextRoof integrates | Direction |
|---|---|---|---|
| `rightmove` | UK's largest property portal; listing feed + buyer/tenant enquiries | Listing syndication (XML-style feed), lead import (`fetchLeads`), viewing sync, webhook | outbound + inbound (leads) |
| `zoopla` | Consumer portal with market intelligence + automated valuations | Listing publish, lead import, valuation cross-check (see `zoopla-valuation`) | outbound + inbound (leads) |
| `onthemarket` | Upmarket UK portal (estate-agency backed) | Listing publish + lead import | outbound + inbound (leads) |
| `primelocation` | Prime/international property (Zoopla group) | Prime listing publish + enquiry routing | outbound + inbound |
| `gumtree` | Classifieds (budget lettings, flat-shares) | Listing export + lead capture | outbound + inbound |
| `openrent` | Self-serve landlord lettings platform | Listing export + applicant enquiry routing | outbound + inbound |
| `spareroom` | Rooms/flat-shares/lodgers (UK & IE) | Room/HMO listing sync + lodger lead capture | outbound + inbound |
| `onthemarket-commercial` | OTM's commercial search | Commercial listing syndication + enquiry capture | outbound + inbound |
| `rightmove-commercial` | Rightmove business premises search | Commercial listing upload + availability updates | outbound + inbound |
| `onthemarket-overseas` | OTM international channel (UAE, US) | Cross-border listing syndication + global lead routing | outbound + inbound |

> **Portal logic note**: agencies connect a portal to (a) syndicate their `crm.properties`
> (published status) out, and (b) pull back enquirer leads, which `PortalLeadIngestionService`
> dedups and writes to `crm.leads` with source `{portal}:{externalId}`. Inbound *property* import
> (`fetchProperty`) exists on the sync engine but is only implemented by some adapters — the
> realistic portal flow is listing-out / leads-in.

---

## Compliance (8)

| Adapter | Core business | What NextRoof integrates | Direction |
|---|---|---|---|
| `propertymark` | UK trade body (formerly ARLA/NAEA) for agent accreditation | Membership/accreditation tracking, compliance checklists, audit evidence | inbound |
| `arla` | Association of Residential Letting Agents (now ARLA-Propertymark) | Accreditation deadlines, client-money-protection evidence | inbound |
| `nala` | National Approved Letting Scheme (code of practice) | Code-of-practice checks, complaint templates, renewal reminders | inbound |
| `nrla` | National Residential Landlords Association | Legislation alerts, landlord guidance, membership status | inbound |
| `gas-safe-register` | Official register of gas engineers/certs | Engineer verification, gas cert expiry tracking, renewal automation | inbound |
| `epc-direct` | EPC register | EPC rating lookup, min-band alerts, compliance-ready listing data | inbound |
| `housing-ombudsman` | Complaints adjudication service | Complaint log, response deadline reminders, audit-ready history | inbound |
| `decent-homes` | Decent Homes Standard assessment | Criteria assessment, remediation task creation, portfolio view | inbound |

> **Compliance logic note**: these are reference/verification sources. They enrich
> `compliance.property_documents` and flag gaps on the `properties` record (e.g. EPC band,
> gas cert expiry). No data leaves NextRoof.

---

## Accounting (5)

| Adapter | Core business | What NextRoof integrates | Direction |
|---|---|---|---|
| `xero` | Cloud accounting for SMEs | Ledger export (rent, fees, client money), bank reconciliation, HMRC-compatible records | outbound |
| `quickbooks` | Intuit accounting for small business | Transaction sync, invoice/expense mapping, multi-currency | outbound |
| `freeagent` | Accounting for freelancers/small agencies | Bank feed sync, self-assessment support, landlord statements | outbound |
| `sage` | Business accounting/ERP (payroll, VAT) | Ledger + invoice export, VAT alignment, supplier payments | outbound |
| `receipt-bank` | Receipt/expense OCR capture (Dext) | Receipt capture, categorisation, expense reports | outbound |

> **Accounting logic note**: `payments` is NextRoof's ledger of record (wallets, transactions,
> client ledgers). Accounting integrations push reconciled totals to the agency's external books —
> one-way outbound, monthly/period-based. Xero is the canonical implementation (tenants, contacts,
> invoices, bank transactions).

---

## Communications (5)

| Adapter | Core business | What NextRoof integrates | Direction |
|---|---|---|---|
| `twilio` | Programmable SMS/voice/messaging API | Rent reminders, viewing confirmations, two-way SMS, delivery receipts | outbound |
| `whatsapp-business` | WhatsApp Business API | Template messages, rich media (docs/images), read receipts | outbound |
| `messagebird` | Global SMS/chat platform | International SMS coverage, chat channels, delivery analytics | outbound |
| `ringcentral` | Cloud phone system (UCaaS) | Call logs, click-to-call, extension management | inbound (calls) + outbound |
| `voip` | Generic VoIP telephony | Virtual numbers, call routing, call recording | outbound |

> **Communications logic note**: drive `notifications` (rent reminders, maintenance updates,
> document sharing). Channel preference is configurable per tenant/agency (WhatsApp primary,
> SMS fallback). Twilio and WhatsApp are `popular`.

---

## CRM & Marketing (6)

| Adapter | Core business | What NextRoof integrates | Direction |
|---|---|---|---|
| `hubspot` | CRM + marketing automation | Two-way contact sync, deal/pipeline mapping, automation triggers | bidirectional |
| `mailchimp` | Email marketing platform | Audience/list sync, campaign building, open/click tracking | outbound |
| `calendly` | Appointment scheduling | Viewing booking links, agent calendar availability, reminders | bidirectional |
| `typeform` | Form building/survey | Applicant intake forms, viewing feedback, lead enrichment | inbound |
| `google-business` | Google Business Profile | Profile listing sync, reviews aggregation, local SEO signals | bidirectional |
| `trustpilot` | Review platform | Review request automation, review display, reputation monitoring | inbound + outbound |

> **CRM logic note**: `crm.clients`, `crm.leads`, `crm.viewings` are the NextRoof records of
> truth. HubSpot is the flagship two-way sync; others enrich profiles and listings.

---

## Data & Insights (10)

| Adapter | Core business | What NextRoof integrates | Direction |
|---|---|---|---|
| `ons-house-prices` | ONS official house price index | Valuation benchmarking, regional trends | inbound |
| `land-registry` | HM Land Registry title/sold-price data | Title & ownership lookups, sold-price verification | inbound |
| `zoopla-valuation` | Zoopla AVM model | AVM cross-check vs NextRoof estimates, price trends | inbound |
| `rightmove-house-price-index` | Rightmove asking-price index | Asking-price trends, regional comparison | inbound |
| `mapability` | Neighbourhood/amenity map data | Amenity proximity, heatmaps on listings | inbound |
| `crime-data` | Police street-level crime stats | Neighbourhood safety widgets on listings | inbound |
| `flood-risk` | Environment Agency flood data | Flood-risk band checks, compliance documentation | inbound |
| `broadband-checker` | Ofcom broadband availability | Speed/availability lookup, listing widgets | inbound |
| `council-tax` | Council tax band data | Band lookup, annual charge estimates on listings | inbound |
| `energy-certificate` | EPC energy data | EPC rating enrichment, running-cost estimates | inbound |

> **Data logic note**: pure enrichment. Feeds the `kiki` AVM pipeline (`kiki.predictions`),
> listing display widgets and valuation reports. All inbound, pull-on-demand/cached.

---

## Segments hub (Alto-style ecosystem) — status

The dashboard **Integrations Hub** (`/dashboard/integrations/segments`) groups partners into
7 segments. Rightmove/Zoopla/OnTheMarket also appear here under `accounting` as **portal feed**
partners (outbound). Segment partner metadata lives in
`integrations/segments/segment-initializer.ts`.

> ⚠️ Several segment partners (Goodlord, Fixflo, SmartSearch, Sprift, ViewMyChain, etc.) are
> **metadata stubs** — they are listed and connectable at the UI level but do **not** have a
> corresponding runtime adapter in `adapters/**`. They are roadmap placeholders, not live
> integrations. The live, code-backed integrations are the 44 catalog adapters above.

---

## Key data flows

1. **Agency connects a portal** → `AgencyIntegration` row (`marketplace.agency_integrations`,
   status `active`, config JSON with credentials/OAuth). `testConnection` gates health status.
2. **Syndication** (outbound): published properties → `PropertyMapperService` → adapter
   `publishProperty` → portal feed.
3. **Lead intake** (inbound): portal webhooks or `fetchLeads` → `PortalLeadIngestionService` /
   `LeadMapperService` → `crm.leads` (dedup by externalId + email) → `lead-flow` routing/SLA.
4. **Viewings**: `fetchViewings` → Kafka `crm.viewing.synced`.
5. **Accounting**: `payments` ledgers → adapter → external books (Xero/QuickBooks/etc).
6. **Compliance & data**: pull reference data → enrich `properties`, `compliance.property_documents`.

## Open gaps (from smoke-testing)

- `zoopla`/most adapters lack `fetchProperty` — inbound property *import* from a portal is
  unimplemented for those; only `publishProperty` (out) + `fetchLeads` (in) exist.
- Segment-hub stub partners have no runtime adapters (see above).
- Health endpoint requires the target `AgencyIntegration` row; without one it returns
  `disconnected` (correct behaviour).
- `leads/stats/:agencyId` is admin/super_admin only by design.

## Schema status

The integration-facing tables (`marketplace.agency_integrations`,
`marketplace.agency_integration_logs`, `crm.leads`, `payments` ledgers, `kiki.predictions`,
`compliance.*`) are now fully migrated and match entity metadata. See
[`SCHEMA_DRIFT.md`](./SCHEMA_DRIFT.md) for the reconciliation record and remaining gaps
(PostGIS `contractors.contractors`, and ~900 pending unique-constraint/index statements on
pre-existing tables). The earlier `payments.ledger_entries` dual-entity collision
(wallet-ledger `LedgerEntry` vs client-accounting `ClientLedgerEntry`) is resolved —
client accounting now uses `payments.client_ledger_entries`.
