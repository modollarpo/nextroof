# Azure AI Face — Limited Access Application (Tenant Identity Verification)

**Resource under review** : `nextroof-face-adcb7` (Azure AI Face)
**Region / data residency**: UK South (uksouth)
**Use category**: Tenant identity verification (1:1) — pre-tenancy KYC / Right-to-Rent style check

Routing: submit at https://aka.ms/facerecognition → "Limited Access — Face Recognition". This is the supporting statement (copy-paste the sections below into the form).

---

## 1. Organisation & resource details

| Field | Value |
| --- | --- |
| Azure subscription ID | `a14702a0-439b-42f5-b31a-8b898adfa965` |
| Resource group | `nextroof-staging-rg` (staging) |
| Face resource (primary) | `nextroof-face-adcb7` |
| Face endpoint | `https://nextroof-face-adcb7.cognitiveservices.azure.com/` |
| Tenant / directory | NextRoof (nextroof.co.uk) |
| Contact | security@nextroof.co.uk |

**Service owner & DPO sign-off**: NextRoof Ltd. Data Protection Officer reviewed the data flow (DPIA on file). No biometric material is retained in NextRoof systems; only numeric confidence + a boolean `faceMatch` result is stored.

---

## 2. Use case description (required text)

> NextRoof operates a lettings / tenancy platform (tenant onboarding, identity KYC, Open Banking income and affordability passports, and mortgage DIP capabilities for UK buyers/tenants).
>
> The **tenant identity verification** flow is a strict **1:1 face-match** check performed at lease-setup time to confirm that the person presenting an identity document is the same person requesting the tenancy (anti-impersonation / anti-synthetic-identity control, aligned with UK Right-to-Rent obligations and the Lettings industry's KYC expectations).
>
> The flow:
> 1. Tenant uploads a government-issued photo identity document (e.g. UK/EU/International passport, driving licence).
> 2. Tenant uploads a live selfie.
> 3. Azure AI Face **detect** returns a short-lived `faceId` (expires ≤ 24h, Azure auto-deletes).
> 4. Azure AI Face **verify** compares the two `faceId`s 1:1 and returns `isIdentical` + `confidence`.
> 5. The application stores **only** the numeric `confidence` and the boolean `faceMatch` — **never** the selfie URL or any raw biometric/image.

**Face match thresholds (role-based, see `ai-identity.service.ts`)**:
- Tenants / contractors: confidence `> 0.85`
- Agents / buyers / investors: confidence `> 0.90`

**Azure AI Face v1.2** is used (detectionModel `detection_03`, recognitionModel `recognition_04`, `faceIdTimeToLive` = 1h) — the correct successor to the retired v1.0 flow.

---

## 3. Data attributes collected / processed

- **Processed transiently (never stored by NextRoof)**: face image → Azure Face returns a short-lived `faceId` token. The image URL is used in-memory only during the detect/verify call and not persisted to the NextRoof database.
- **Stored (persisted by NextRoof)**: `faceMatch: boolean`, `confidence: number`, timestamp. **No face image, no raw biometric, no selfie URL is written to NextRoof storage or the database.**

---

## 4. Purpose & rationale (why Face / why not alternative)

- **Purpose**: 1:1 binding of a real person to a tenancy/buyer application; mitigate impersonation, synthetic identity fraud, and multi-application fraud in the lettings onboarding pipeline — a required control for landlord compliance and agent fiduciary duty.
- **Why Face and not a generic alternative**: Azure AI Face is the only major provider already in our Azure stack (same subscription, same RBAC, UK data residency), and the `detect+verify` 1:1 pattern needs no PII-decoupling of long-lived person groups, keeping the GDPR footprint minimal.
- **Proportionality**: we deliberately use **1:1 verification only** — we do **not** use Face List / large person-group identification, and we do **not** run any "find this face in a crowd" operationifice. This is the narrowest use that meets landlord KYC.

---

## 5. Compliance & data-protection policies

- **GDPR / UK GDPR**: DPIA completed; data minimisation (only confidence + boolean stored), purpose limitation (identity verification at tenancy setup only), storage limitation (faceId TTL 1h; no biometric retained).
- **ICO**: registered data controller; subject-access + deletion routes implemented.
- **UK legal basis**: legitimate interest (prevention of fraud) + contract (tenancy setup consent is part of the onboarding T&Cs). Right-to-Rent pre-Letting verification uses a verified identity check for DIP.
- **Retention**: `finished` face artifacts auto-purge per Azure SLA (24h); NextRoof keeps only the numeric verification record, retained in line with the tenancy KYC retention schedule and deleted on request.

---

## 6. Responsible AI / safety considerations

- **Fail-closed**: if Face API credentials are missing, limited-access approval is pending, or the check errors, the endpoint returns `verified: false` — it **never** fabricates a pass (see `ai-identity.service.ts` fail-closed block).
- **Thresholds** tuned by role; rejection notes are informative, not biometric-revealing.
- **Human review**: any failed match or low-confidence result is routed to a human (agent) review queue; no automated tenancy approval is granted solely on the face match.

---

## 7. Supporting evidence / confirmation

- Confirm access applies to: **`nextroof-face-adcb7`** region **uksouth**.
- Confirm your use case is **industry-defined, documented use #: 3 (identity verification 1:1)** — customer verification / KYC.
- Confirm alignment: no identification-in-the-crowd, no surveillance, no law-enforcement, no child-facing analysis.
