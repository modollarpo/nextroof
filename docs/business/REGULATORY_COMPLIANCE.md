# NextRoof Ltd — Regulatory Compliance Guide

**Document Classification:** Confidential — Investor & Board Use  
**Version:** 1.0  
**Last Updated:** July 2026  
**Owner:** Chief Compliance Officer / Head of Legal  
**Review Cycle:** Quarterly  
**Markets Covered:** United Kingdom, Nigeria, Ghana, Kenya, South Africa, United Arab Emirates

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [UK Regulatory Framework](#2-uk-regulatory-framework)
3. [Nigeria Regulatory Framework](#3-nigeria-regulatory-framework)
4. [Ghana Regulatory Framework](#4-ghana-regulatory-framework)
5. [Kenya Regulatory Framework](#5-kenya-regulatory-framework)
6. [South Africa Regulatory Framework](#6-south-africa-regulatory-framework)
7. [UAE Regulatory Framework](#7-uae-regulatory-framework)
8. [Cross-Cutting Compliance Requirements](#8-cross-cutting-compliance-requirements)
9. [Compliance Implementation Roadmap](#9-compliance-implementation-roadmap)
10. [Compliance Team Requirements](#10-compliance-team-requirements)
11. [Ongoing Compliance Calendar](#11-ongoing-compliance-calendar)
12. [Cost of Compliance](#12-cost-of-compliance)

---

## 1. Executive Summary

NextRoof Ltd operates an AI-powered PropTech platform that facilitates property discovery, tenancy management, open banking integrations, payment processing, and the innovative Tenant Passport — a portable rental credit mechanism. The platform processes sensitive personal data, financial transactions, KYC/AML documentation, and proprietary algorithms across six distinct regulatory jurisdictions: the United Kingdom, Nigeria, Ghana, Kenya, South Africa, and the United Arab Emirates.

Each jurisdiction maintains its own data protection legislation, anti-money laundering framework, financial services regulation, and property/tenancy law. The intersection of these regulatory regimes creates a complex compliance landscape that demands systematic, jurisdiction-aware governance. Failure to navigate this landscape exposes NextRoof to regulatory fines, operational disruption, reputational damage, and potential criminal liability for individual directors and officers.

**The Regulatory Landscape**

The global regulatory environment for digital platforms has intensified considerably since 2020. The UK has enacted a post-Brexit data protection framework diverging from EU GDPR, Nigeria enacted the Nigeria Data Protection Act 2023 (NDPA) with significant enforcement teeth, Kenya's Data Protection Act 2019 established one of Africa's most robust privacy regimes, South Africa's POPIA entered full enforcement in 2022, and the UAE has introduced both federal and free-zone-level data protection laws. Simultaneously, anti-money laundering standards aligned to FATF recommendations continue to tighten across all operating markets, and the financial services licensing perimeter expands as platforms increasingly touch payment flows.

**Compliance as Competitive Advantage**

For PropTech platforms operating across African and Middle Eastern markets, compliance is not merely a cost centre — it is a durable competitive moat. Tenants and landlords transact greater trust on platforms that demonstrably protect their data, safeguard their deposits, and operate under regulatory supervision. Investors increasingly evaluate regulatory readiness as a critical risk factor. Institutional partners — banks, payment processors, insurance providers — will only integrate with platforms that meet their own compliance thresholds. NextRoof's investment in regulatory infrastructure from inception positions the platform to onboard institutional partners faster, access premium market segments, and command higher transaction volumes than non-compliant competitors.

---

## 2. UK Regulatory Framework

### 2.1 Data Protection

#### UK GDPR (Retained EU Law)

The UK General Data Protection Regulation (UK GDPR), as retained and amended under the Data Protection Act 2018 (DPA 2018), governs all processing of personal data relating to individuals in the United Kingdom. NextRoof must comply with both the UK GDPR and the DPA 2018 in respect of all UK-based tenants, landlords, and platform users.

**Lawful Basis for Processing**

NextRoof must identify and document a lawful basis under Article 6(1) UK GDPR for every processing activity. The relevant bases for the platform are:

- **Legitimate Interest (Article 6(1)(f)):** Applicable to fraud prevention, platform analytics, marketing to existing users, and certain profiling activities. A Legitimate Interest Assessment (LIA) must be completed for each processing activity relying on this basis, balancing the organisation's interest against the data subject's rights and freedoms.
- **Consent (Article 6(1)(a)):** Required for non-essential cookies, marketing communications to prospective users, and processing of special category data (if applicable). Consent must be freely given, specific, informed, and unambiguous. Pre-ticked boxes or bundled consent are not permissible.
- **Contract (Article 6(1)(b)):** Applicable to processing necessary for the performance of a tenancy agreement, platform terms of service, or payment processing.
- **Legal Obligation (Article 6(1)(c)):** Applicable to AML/KYC processing, tax reporting, and compliance with court orders.

**Data Protection Impact Assessments (DPIAs)**

Under Article 35 UK GDPR, NextRoof must conduct a DPIA prior to any processing activity likely to result in a high risk to individuals' rights and freedoms. The following processing activities mandate a DPIA:

- Large-scale processing of financial data (payment transactions, open banking data)
- Systematic monitoring of individuals (tenant behaviour analytics, creditworthiness scoring)
- Processing of special category data (if Tenant Passport incorporates health or demographic data)
- Automated decision-making with legal or significant effects (tenant screening algorithms, rental risk scoring)
- Cross-border transfers of personal data outside the UK

DPIAs must be documented, reviewed annually, and approved by the Data Protection Officer before processing commences.

**Data Protection Officer (DPO)**

Under Article 37 UK GDPR, NextRoof must appoint a DPO where:

- Core activities require regular and systematic monitoring of individuals on a large scale; or
- Core activities consist of large-scale processing of special category data or criminal conviction data.

Given NextRoof's scale of processing across six markets, DPO appointment is mandatory. The DPO may be an internal appointment or an outsourced service provider. The DPO must report directly to the highest management level, operate independently, and not receive instructions regarding the exercise of their tasks. The DPO's contact details must be communicated to the Information Commissioner's Office (ICO) and published in NextRoof's privacy notice.

**Subject Access Requests (SARs)**

Under Article 15 UK GDPR, individuals have the right to obtain confirmation that their personal data is being processed, access to that data, and supplementary information including processing purposes, categories of data, recipients, retention periods, and the existence of automated decision-making.

NextRoof must respond to SARs within **30 calendar days** from receipt of the request. The response period may be extended by a further two months where the request is complex or where NextRoof has received a number of requests from the same individual, provided the individual is notified of the extension within the initial 30-day period.

Verification of the requester's identity is essential before disclosure. Where the request is manifestly unfounded or excessive (e.g., repetitive requests), NextRoof may charge a reasonable fee or refuse the request, documenting the reasons for refusal.

**Right to Erasure (Right to be Forgotten)**

Under Article 17 UK GDPR, individuals may request the deletion of their personal data where:

- The data is no longer necessary for the original purpose
- Consent is withdrawn
- The individual objects and there are no overriding legitimate grounds
- The data has been unlawfully processed

**Tenancy-based exemptions:** The right to erasure is not absolute. Where NextRoof is legally required to retain data (e.g., AML records under the Money Laundering Regulations, tax records, data relevant to ongoing or potential legal proceedings, or data necessary for the performance of a contract), erasure may be refused. NextRoof must maintain a documented erasure policy distinguishing data subject to mandatory retention from data eligible for deletion.

**Right to Data Portability**

Under Article 20 UK GDPR, individuals have the right to receive their personal data in a structured, commonly used, and machine-readable format (e.g., JSON, CSV) where processing is based on consent or contract and is carried out by automated means. This right is directly relevant to the **Tenant Passport** feature — users must be able to export their rental credit data in a portable format for use with other platforms or landlords.

**ICO Registration**

Registration with the Information Commissioner's Office (ICO) is **mandatory** for all data controllers processing personal data in the UK. NextRoof must:

- Register via the ICO's online portal
- Pay the annual data protection fee (determined by organisational size and turnover; estimated £40–£2,900 per annum)
- Renew registration annually
- Ensure the registration details remain current

**Privacy Notices and Cookie Policies**

NextRoof must maintain and publish:

- A comprehensive **Privacy Notice** detailing: identity of the controller, DPO contact details, purposes and lawful bases for processing, categories of recipients, retention periods, individual rights, right to lodge a complaint with the ICO, details of international transfers, and existence of automated decision-making.
- A **Cookie Policy** specifying the types of cookies deployed, their purposes, duration, and third-party access. A cookie consent mechanism compliant with PECR (see below) must be implemented prior to any non-essential cookie deployment.

#### Privacy and Electronic Communications Regulations (PECR)

PECR operates alongside UK GDPR and governs electronic communications, including cookies, marketing communications, and communications networks.

**Cookie Consent Requirements**

Under Regulation 6 PECR, non-essential cookies (analytics, advertising, functional cookies that are not strictly necessary) require **prior informed consent** from the user. Consent must be obtained through an active opt-in mechanism — pre-ticked boxes, cookie walls, or implied consent through continued browsing are not compliant. NextRoof must implement a cookie consent management platform (CMP) that allows users to granularly accept or reject cookie categories.

**Electronic Marketing Rules**

Under Regulations 22–24 PECR, unsolicited electronic marketing communications (email, SMS, push notifications) require prior consent from the recipient unless the "soft opt-in" exception applies (i.e., the recipient has previously engaged with NextRoof's services and the marketing relates to similar services). All marketing communications must include a clear opt-out mechanism and identify NextRoof as the sender.

**PECR vs GDPR Distinction**

PECR governs the *mechanism* of communication (how and when marketing is sent, cookie deployment), while UK GDPR governs the *processing* of personal data collected through those mechanisms. Non-compliance with PECR can result in fines of up to £500,000 from the ICO, independent of UK GDPR penalties.

---

### 2.2 Anti-Money Laundering (AML)

#### Money Laundering, Terrorist Financing and Transfer of Funds (Information on the Payer) Regulations 2017 (MLR 2017)

NextRoof's involvement in payment processing, tenant financial screening, and open banking integrations brings the platform within scope of the MLR 2017.

**Customer Due Diligence (CDD)**

Under Regulations 27–29 MLR 2017, NextRoof must apply CDD measures to all customers and, where applicable, beneficial owners. CDD must be completed **before** establishing a business relationship or carrying out an occasional transaction. CDD measures include:

- Identification and verification of the customer's identity using reliable, independent sources
- Identification and verification of any beneficial owner (where the customer acts on behalf of another)
- Obtaining information on the purpose and intended nature of the business relationship
- Ongoing monitoring of the business relationship and transactions

**Enhanced Due Diligence (EDD)**

Under Regulation 33 MLR 2017, EDD must be applied where the business relationship or transaction presents a higher risk of money laundering or terrorist financing. Higher risk indicators include:

- Customers in high-risk third countries (as identified by the FATF or HM Treasury)
- Complex or unusually large transactions
- Unusual patterns of transactions with no apparent economic or lawful purpose
- Other circumstances that MLRO determines give rise to a higher risk

EDD measures include obtaining additional information on the customer, their beneficial owners, and the source of funds; conducting enhanced ongoing monitoring; and obtaining approval from senior management to establish or continue the business relationship.

**Politically Exposed Persons (PEPs)**

Under Regulation 35 MLR 2017, where a customer or beneficial owner is a PEP (or a family member or known close associate of a PEP), EDD measures must be applied for the duration of the business relationship and for a minimum of **12 months** after the person ceases to be a PEP. Senior management approval is required before establishing the relationship.

**Sanctions Screening**

NextRoof must screen all customers and beneficial owners against the **Office of Financial Sanctions Implementation (OFSI)** consolidated list of financial sanctions targets, as well as relevant UN Security Council lists. Screening must be performed:

- At onboarding
- At periodic intervals (at minimum, annually)
- When sanctions lists are updated
- When triggered by a change in customer circumstances

Where a potential sanctions match is identified, the transaction must be frozen, and a report must be submitted to OFSI within **one working day**.

**Suspicious Activity Reports (SARs)**

Under Section 330 of the Proceeds of Crime Act 2002 (POCA), where NextRoof knows or suspects, or has reasonable grounds to know or suspect, that a person is engaged in money laundering, a SAR must be submitted to the **National Crime Agency (NCA)** via the SAR Online system. Tipping off the subject of a SAR is a criminal offence under Section 333A POCA.

NextRoof must maintain a designated **Money Laundering Reporting Officer (MLRO)** responsible for receiving internal disclosures, evaluating them, and making external SARs to the NCA.

**Record Keeping**

Under Regulation 40 MLR 2017, NextRoof must retain:

- CDD records and evidence of verification for **five years** after the end of the business relationship
- Transaction records for **five years** from the date of the transaction
- Internal and external SAR records

**Staff Training**

Under Regulation 24 MLR 2017, all relevant staff must receive AML training:

- At induction
- Annually thereafter
- When there are material changes to legislation, regulation, or internal procedures

Training records must be maintained and available for regulatory inspection.

#### FCA Registration

Where NextRoof's activities constitute regulated activities under the Financial Services and Markets Act 2000 (FSMA), FCA authorisation or registration is required.

**When Required**

NextRoof may require FCA registration where it:

- Operates as a payment institution or electronic money institution (handling customer funds)
- Offers credit broking or mortgage intermediation services
- Provides insurance distribution services (e.g., rent guarantee insurance)
- Conducts open banking Account Information Services (AIS) or Payment Initiation Services (PIS)

**Application Process and Timeline**

FCA authorisation typically requires **6–12 months** from initial application to decision. The application includes a detailed business plan, compliance arrangements, fitness and propriety assessments of controllers, and financial projections. An alternative route — registration as an authorised payment institution or small payment institution — may be available depending on transaction volumes.

**Ongoing Compliance Requirements**

Once authorised, NextRoof must comply with:

- FCA Principles for Businesses (PRIN)
- Senior Managers and Certification Regime (SM&CR)
- Complaints handling procedures (DISP)
- Annual regulatory returns and notifications
- Financial crime reporting (REP-CRIM)
- Adequate financial resources

---

### 2.3 Property/Letting Regulations

#### Housing Act 2004 (England & Wales)

**Tenancy Deposit Protection**

Under Sections 213–215 Housing Act 2004, all assured shorthold tenancy deposits must be protected in a government-authorised tenancy deposit scheme within **30 calendar days** of receipt. Authorised schemes include the Deposit Protection Service (DPS), MyDeposits, and the Tenancy Deposit Scheme (TDS). NextRoof must ensure that landlords using the platform are informed of and comply with these obligations, and must facilitate deposit protection through API integrations with authorised schemes.

**Energy Performance Certificates (EPCs)**

Under Sections 1–6 of the Energy Performance of Buildings (England and Wales) Regulations 2012, an EPC must be available for any property marketed for rental. The minimum EPC rating for rental properties is currently **E** (with proposed legislative changes to raise this to **C**). NextRoof must verify EPC availability before listing a property and flag any non-compliant listings.

**House in Multiple Occupation (HMO) Licensing**

Under Part 2, Housing Act 2004, HMOs meeting specific criteria (e.g., five or more occupants forming two or more households) require a licence from the local authority. NextRoof must verify HMO licence status for applicable properties and prevent unlicensed HMOs from being listed.

#### Tenant Fees Act 2019

**Banned Fees List**

The Tenant Fees Act 2019 prohibits landlords and agents from charging tenants:

- Holding deposits (capped at one week's rent)
- Tenancy deposit (capped at five weeks' or six weeks' rent, depending on annual rent)
- Default fees (permitted only for late rent at a statutory cap and replacement of keys at cost)
- charges for reference checks, credit checks, or administration fees
- Exit fees

**Permitted Payments**

Permitted payments include rent, a refundable holding deposit (capped), a refundable tenancy deposit (capped), rent in advance, and specific default fees as defined in the Act.

**Penalties for Non-Compliance**

Breaches attract financial penalties of up to **£5,000** per offence, and local trading standards authorities may impose civil penalties. Repeat offenders face criminal prosecution.

NextRoof must implement automated fee validation logic to prevent landlords or agents from posting prohibited fees through the platform.

#### Deregulation Act 2015

**Section 21 Notice Requirements**

Section 21 of the Housing Act 1988 (as amended by the Deregulation Act 2015) allows landlords to regain possession of assured shorthold tenancies without specifying grounds, provided valid notice is given. Since 1 October 2015, a Section 21 notice is invalid unless:

- The prescribed information (deposit protection certificate, EPC, gas safety certificate, and the government's "How to Rent" guide) has been served on the tenant
- The deposit was protected within 30 days of receipt
- The landlord has not taken a prohibited holding deposit

#### Renters Reform Bill 2023–24

The Renters Reform Bill (introduced to Parliament in May 2023, carried forward in the 2024 session) proposes fundamental changes to the English private rented sector:

**Abolition of Section 21**

Section 21 no-fault evictions will be abolished, removing landlords' ability to end tenancies without grounds. All tenancies will become periodic, and landlords will only be able to recover possession through specified grounds under a reformed Section 8.

**New Ombudsman Requirements**

All landlords (and agents) will be required to join a new **Private Rented Sector Ombudsman**. The Ombudsman will provide binding dispute resolution for tenant complaints.

**Property Portal**

A new **landlord property portal** will require all landlords to register their properties and provide baseline information. Failure to register will be a criminal offence and will prevent landlords from issuing valid notices.

**Impact on NextRoof**

The Bill will require NextRoof to:

- Update tenancy documentation templates to reflect new grounds-based eviction framework
- Integrate with the Ombudsman system
- Ensure landlord registration through the property portal
- Update listing requirements to include portal registration status
- Provide users with updated guidance on the new framework

---

### 2.4 Financial Services

#### FCA Regulation

**Payment Services (PSD2/PSD3)**

The Payment Services Regulations 2017 (transposing PSD2 into UK law) regulate payment services including money remittance, payment transactions, and payment account services. As PSD3 transposition progresses, NextRoof must monitor regulatory developments and ensure continued compliance with evolving requirements, including Strong Customer Authentication (SCA) and payment transparency obligations.

**E-Money Issuance**

Where NextRoof stores customer funds (e.g., escrow for rent payments, deposit holding), it may be conducting regulated e-money issuance activities requiring authorisation as an Electronic Money Institution (EMI) under the Electronic Money Regulations 2011.

**Consumer Credit**

If NextRoof offers mortgage referrals, rent-to-own arrangements, or any form of credit broking, it must be authorised under the Consumer Credit Act 1974 (as amended by the Financial Services and Markets Act 2000 (Regulated Activities) Order 2001).

#### Open Banking (CMA9)

NextRoof's open banking integrations (enabling tenants to share bank data for affordability assessments and landlords to initiate rent payments) fall within scope of the Competition and Markets Authority (CMA9) order and the Payment Services Regulations 2017.

**Account Information Services (AIS)**

AIS allows NextRoof to access customers' bank account data (with explicit consent) for affordability assessments, income verification, and financial profiling. AIS provision requires FCA registration as an Account Information Service Provider.

**Payment Initiation Services (PIS)**

PIS allows NextRoof to initiate payments directly from customers' bank accounts (e.g., for rent payments). PIS provision requires FCA registration as a Payment Initiation Service Provider.

**Consumer Protection**

Open banking integrations must comply with:

- PSD2 liability framework (unauthorised transactions reimbursed within one business day)
- Consumer consent requirements (explicit, informed, revocable)
- Data minimisation (access only data necessary for the specified purpose)
- Secure communication standards (API security, TLS 1.2+, certificate pinning)

---

### 2.5 Electronic Signatures

#### Electronic Communications Act 2000

The Electronic Communications Act 2000 recognises the legal validity of electronic signatures in England and Wales. A qualified electronic signature (QES) is legally equivalent to a handwritten signature in most commercial contexts.

#### eIDAS (Retained EU Law)

The eIDAS Regulation (No 910/2014), as retained in UK law, provides a framework for electronic identification and trust services. It establishes three tiers of electronic signature:

- **Simple Electronic Signature (SES):** Data in electronic form attached to or logically associated with other data, used by the signatory to sign. Low assurance but legally admissible.
- **Advanced Electronic Signature (AES):** Uniquely linked to the signatory, capable of identifying the signatory, created under the signatory's sole control, and linked to the signed data in a way that detects subsequent changes.
- **Qualified Electronic Signature (QES):** An advanced electronic signature created by a qualified signature creation device and based on a qualified certificate. Carries the presumption of legal equivalence with a handwritten signature.

#### Blockchain-Anchored Signatures

NextRoof's use of blockchain-anchored digital signatures for tenancy agreements must be assessed against the above framework. Where blockchain signatures satisfy the criteria for AES or QES (uniqueness, sole control, integrity detection), they carry strong legal admissibility. NextRoof should engage qualified trust service providers (QTSPs) for QES issuance where maximum legal certainty is required.

---

## 3. Nigeria Regulatory Framework

### 3.1 Data Protection

#### Nigeria Data Protection Act (NDPA) 2023

The Nigeria Data Protection Act 2023 provides the primary legal framework for the processing of personal data in Nigeria. It supersedes the Nigeria Data Protection Regulation (NDPR) 2019 and establishes the **Nigeria Data Protection Commission (NDPC)** as the regulatory authority.

**NDPC Registration**

All data controllers and data processors operating in Nigeria or processing personal data of Nigerian residents must register with the NDPC. Registration must be renewed annually. NextRoof must complete NDPC registration prior to launching Nigerian operations and maintain a Data Protection Compliance Organisation (DPCO) relationship for ongoing compliance support.

**Data Protection Impact Assessments**

The NDPA requires DPIAs for processing activities likely to result in high risk, including large-scale processing, automated decision-making, and processing of sensitive personal data. NextRoof must conduct DPIAs for all Nigerian processing activities and submit assessments to the NDPC where required.

**Consent Requirements**

The NDPA requires explicit, informed, and freely given consent for processing personal data unless another lawful basis applies. Consent must be documented and individuals must have the right to withdraw consent at any time.

**Cross-Border Transfer Rules**

Under the NDPA, personal data may only be transferred outside Nigeria where:

- The recipient country provides adequate data protection
- Appropriate safeguards are in place (e.g., standard contractual clauses, binding corporate rules)
- The data subject has given explicit consent
- The transfer is necessary for the performance of a contract

NextRoof must implement appropriate transfer mechanisms (including UK adequacy or appropriate safeguards) for any transfer of Nigerian user data to UK servers.

**Penalties**

Non-compliance with the NDPA attracts penalties of up to **2% of annual gross revenue** or **₦10 million**, whichever is higher. The NDPC has enforcement powers including issuance of compliance orders, fines, and criminal prosecution for serious offences.

### 3.2 Property/Real Estate

#### Land Use Act 1978

The Land Use Act 1978 vests all land in each state in the Governor, who grants rights of occupancy. Property transactions require:

- **Certificate of Occupancy (C of O):** The primary document evidencing a right of occupancy. All property listings on NextRoof's Nigerian platform must reference valid C of O status.
- **Governor's Consent:** Required for all assignments, sub-leases, and mortgages of land held under a statutory right of occupancy. Transactions without Governor's Consent are void.

#### Tenancy Law (State-Specific)

**Lagos Tenancy Law 2011**

For Lagos operations, the Lagos Tenancy Law 2011 governs residential and commercial tenancies. Key requirements include:

- Written tenancy agreements for tenancies exceeding 3 years
- Rent receipt requirements (landlords must issue receipts for all rent payments)
- Notice requirements for termination (minimum 6 months for monthly tenants, 12 months for yearly tenants)
- Court-ordered eviction procedures (self-help evictions are prohibited)

### 3.3 Financial Services

#### Central Bank of Nigeria (CBN)

**Payment Service Provider (PSP) Licensing**

NextRoof must obtain appropriate CBN licensing for payment processing activities in Nigeria. Applicable categories include:

- **Payment Service Provider (PSP) licence:** Required for platforms facilitating payment transactions
- **Payment Service Bank (PSB) licence:** Where NextRoof offers limited banking services
- **Mobile Money Operator (MMO) licence:** Where NextRoof facilitates mobile money transactions

**Fintech Licensing Framework**

The CBN's Regulatory Framework for Virtual Assets Service Providers (VASPs) and the Guidelines on Operations of Electronic Payment Channels may apply to NextRoof's transaction processing. NextRoof must assess its licensing requirements against the CBN's tiered framework.

#### Nigeria Inter-Bank Settlement System (NIBSS)

NextRoof must integrate with NIBSS infrastructure for Nigerian payment processing:

- **NIBSS Instant Payment (NIP):** Real-time interbank transfer processing
- **BVN Verification:** Bank Verification Number (BVN) validation for KYC purposes. BVN is the primary identity verification mechanism for Nigerian financial services.

---

## 4. Ghana Regulatory Framework

### 4.1 Data Protection

#### Data Protection Act 2012 (Act 843)

Ghana's Data Protection Act 2012 establishes the **Data Protection Commission** and governs the processing of personal information.

**Data Protection Commission Registration**

All data controllers processing personal data in Ghana must register with the Data Protection Commission. Registration must be renewed annually.

**Consent Requirements**

The Act requires informed consent for processing personal data, with exceptions for contractual necessity, legal obligation, and legitimate interest. Consent must be specific and may be withdrawn.

**Cross-Border Transfer Rules**

Personal data may be transferred outside Ghana where:

- The destination country provides adequate protection
- Appropriate safeguards are in place
- The transfer is necessary for the performance of a contract
- The data subject has given explicit consent

### 4.2 Property/Real Estate

#### Land Use and Spatial Planning Act 2016

The Act governs land use planning and spatial development. Property transactions require:

- **Land Title Certificate:** Evidence of registered land ownership. NextRoof must verify Land Title Certificate status for listed properties.
- **Land Use Planning Compliance:** Properties must comply with approved land use plans and zoning requirements.

#### Estate Agents Act 1973

All estate agents operating in Ghana must be licensed under the Estate Agents Act 1973. NextRoof must verify that agents using the platform hold valid licences and comply with the professional standards prescribed under the Act.

### 4.3 Financial Services

#### Bank of Ghana

**Payment Service Provider Licensing**

The Bank of Ghana regulates payment services under the Payment Systems and Services Act 2019 (Act 987). NextRoof must obtain appropriate licensing for payment processing in Ghana, which may include:

- **Payment Service Provider (PSP) licence**
- **Electronic Money Issuer (EMI) licence** (where applicable)

**Mobile Money Regulations**

Ghana has a mature mobile money ecosystem. NextRoof must comply with the Bank of Ghana's Guidelines on Mobile Money Services and integrate with the Ghana Interbank Payment and Settlement Systems (GhIPSS) for interoperable payment processing.

---

## 5. Kenya Regulatory Framework

### 5.1 Data Protection

#### Data Protection Act 2019

Kenya's Data Protection Act 2019 establishes a comprehensive data protection framework and creates the **Office of the Data Protection Commissioner (ODPC)**.

**ODPC Registration**

All data controllers and data processors must register with the ODPC. Registration must be renewed annually. Failure to register attracts penalties of up to **KES 5 million** or **1% of annual turnover**.

**Data Protection Impact Assessments**

The Act mandates DPIAs for high-risk processing, including large-scale profiling, automated decision-making, and processing of sensitive personal data. DPIAs must be submitted to the ODPC before processing commences.

**Consent Requirements**

Explicit consent is required for processing sensitive personal data and for direct marketing. Consent must be documented and revocable.

**Cross-Border Transfer Rules**

Personal data may only be transferred outside Kenya where:

- The recipient jurisdiction provides adequate protection
- Appropriate safeguards are in place
- The transfer is necessary for the performance of a contract
- The data subject has given explicit consent

### 5.2 Property/Real Estate

#### Land Registration Act 2012

The Act governs the registration of land and interests in land in Kenya. Property transactions require registration with the relevant land registry, and NextRoof must verify the registration status of listed properties.

#### Landlord and Tenant (Shops, Hotels and Catering Establishments) Act

This Act governs commercial tenancy arrangements. Key provisions include regulated tenancies, rent assessment, and dispute resolution procedures through the Business Premises Rent Tribunal.

### 5.3 Financial Services

#### Central Bank of Kenya (CBK)

**Payment Service Provider Licensing**

The National Payment System Act 2011 and the National Payment System Regulations 2014 govern payment service provision in Kenya. NextRoof must obtain a PSP licence from the CBK for payment processing activities.

**Digital Credit Provider Regulations**

The Central Bank of Kenya (Amendment) Act 2021 introduced a licensing framework for digital credit providers. If NextRoof offers any credit-related services, CBK licensing is required.

**M-Pesa Integration**

Kenya's M-Pesa mobile money platform processes over 90% of the country's GDP. NextRoof must integrate with M-Pesa (via Safaricom's Daraja API) for tenant and landlord payment processing, ensuring compliance with CBK's mobile money guidelines.

---

## 6. South Africa Regulatory Framework

### 6.1 Data Protection

#### Protection of Personal Information Act (POPIA) 2013

POPIA is South Africa's comprehensive data protection legislation, fully enforced from 1 July 2022. The **Information Regulator** is the supervisory authority.

**Information Regulator Registration**

All responsible parties (data controllers) must notify the Information Regulator before processing personal information. Registration must be renewed as prescribed.

**Eight Conditions for Lawful Processing**

POPIA establishes eight conditions that must be satisfied for lawful processing:

1. **Accountability:** The responsible party must ensure compliance with POPIA
2. **Processing Limitation:** Processing must be lawful, minimised, and adequate
3. **Purpose Specification:** Processing must be for a specific, explicitly defined purpose
4. **Further Processing Limitation:** Processing must be compatible with the original purpose
5. **Information Quality:** Personal information must be complete, accurate, and up to date
6. **Openness:** Data subjects must be notified of processing
7. **Security Safeguards:** Appropriate technical and organisational measures must be implemented
8. **Data Subject Participation:** Data subjects have rights of access, correction, and deletion

**Prior Authorisation Requirements**

Certain processing activities require prior authorisation from the Information Regulator, including:

- Processing for purposes of cross-border transfer
- Processing of special personal information (e.g., health, biometric data)
- Processing of personal information for historical, statistical, or research purposes

**Cross-Border Transfer Rules**

Under Section 72 POPIA, personal information may only be transferred outside South Africa where:

- The recipient is subject to binding law, corporate rules, or a contract ensuring substantially similar protection
- The data subject consents
- The transfer is necessary for the performance of a contract

**Penalties**

POPIA penalties include administrative fines of up to **ZAR 10 million** or **2% of annual turnover** (whichever is greater) and criminal offences for certain violations (imprisonment of up to 10 years or fines of up to ZAR 10 million).

### 6.2 Property/Real Estate

#### Rental Housing Act 1999

The Rental Housing Act governs residential rental relationships in South Africa. Key provisions include:

- **Rental Tribunal:** Each province operates a Rental Tribunal with jurisdiction over residential rental disputes. The Tribunal can adjudicate complaints regarding unfair practices, excessive deposits, and failure to maintain premises.
- **Lease Agreement Requirements:** All residential lease agreements must be in writing and contain prescribed particulars (parties, property details, rental amount, deposit amount, lease duration, and maintenance obligations).
- **Deposit Protection:** Landlords must hold tenancy deposits in a trust or interest-bearing account and refund the deposit with interest at the end of the lease, less any legitimate deductions.

#### Estate Agency Affairs Board (EAAB)

All estate agents must hold a valid **Fidelity Fund Certificate** issued by the EAAB. Agents operating without a valid certificate commit a criminal offence. NextRoof must verify Fidelity Fund Certificate status for all agents using the platform.

### 6.3 Financial Services

#### Financial Sector Conduct Authority (FSCA)

**Payment Service Provider Licensing**

The National Payment System Act 1998 (as amended) and associated regulations govern payment system participation in South Africa. NextRoof must obtain appropriate FSCA authorisation for payment processing activities and comply with the FSCA's conduct requirements, including treating customers fairly (Treating Customers Fairly framework).

---

## 7. UAE Regulatory Framework

### 7.1 Data Protection

#### Personal Data Protection Law (PDPL) 2021

The UAE enacted the Personal Data Protection Law (Federal Decree-Law No. 45 of 2021) in 2021, with implementing regulations issued in 2023. The law applies to all processing of personal data within the UAE, with specific provisions for free zones.

**DIFC Data Protection Law**

The Dubai International Financial Centre operates its own data protection framework under DIFC Law No. 5 of 2020, supervised by the Commissioner of Data Protection. NextRoof must comply with DIFC data protection requirements for processing activities conducted within or through the DIFC.

**ADGM Data Protection Regulations**

The Abu Dhabi Global Market operates its own framework under the ADGM Data Protection Regulations 2021. If NextRoof establishes operations within ADGM, compliance with ADGM-specific requirements is mandatory.

**Cross-Border Transfer Rules**

The UAE PDPL restricts transfers of personal data outside the UAE unless:

- The destination country provides adequate protection
- Appropriate safeguards are in place
- The transfer is necessary for the performance of a contract
- The data subject has given explicit consent

**Consent Requirements**

Explicit consent is required for processing sensitive personal data, direct marketing, and automated decision-making. Consent must be freely given, specific, informed, and unambiguous.

### 7.2 Property/Real Estate

#### Real Estate Regulatory Agency (RERA)

RERA, operating under the Dubai Land Department (DLD), regulates real estate brokerage and rental activities in Dubai.

**Broker Licensing Requirements**

All real estate brokers and agencies operating in Dubai must hold a valid RERA broker card (BRN — Broker Registration Number). NextRoof must verify RERA licence status for all Dubai-based agents and agencies.

**Ejari Registration (Dubai)**

The **Ejari system** is the mandatory tenancy contract registration system operated by the Dubai Land Department. All tenancy contracts in Dubai must be registered through Ejari within a prescribed period. Ejari registration provides:

- Legal recognition of the tenancy
- Access to dispute resolution
- Proof of tenancy for visa and utility connections

NextRoof must integrate with the Ejari system to facilitate tenancy contract registration for Dubai-based users.

**DLD (Dubai Land Department)**

The DLD oversees property registration, off-plan regulations, and real estate transaction oversight. All property transactions (sale, mortgage, lease) must be registered with the DLD. NextRoof must comply with DLD requirements for any property transaction facilitation and ensure property listing accuracy against DLD records.

### 7.3 Financial Services

#### Central Bank of UAE (CBUAE)

**Payment Service Provider Licensing**

The CBUAE regulates payment services under Federal Decree-Law No. 14 of 2018 on Financial Services and its implementing regulations. NextRoof must obtain appropriate CBUAE licensing for payment processing in the UAE, which may include:

- **Stored Value Facility (SVF) licence:** Where NextRoof stores customer funds
- **Retail Payment Services and Card Schemes Regulation compliance**
- **Licensed Financial Institution registration**

**Open Banking Framework (2020)**

The CBUAE's Open Banking Framework, introduced in 2020, establishes the regulatory basis for open banking services in the UAE. The framework is implemented through the UAE Open Banking Framework by the UAE Banks Federation. NextRoof must comply with the framework's requirements for data sharing, consent management, and API standards when integrating with UAE banking systems.

---

## 8. Cross-Cutting Compliance Requirements

### 8.1 PCI DSS

**When Required**

The Payment Card Industry Data Security Standard (PCI DSS) applies to any organisation that stores, processes, or transmits cardholder data. NextRoof processes card payments (through Stripe and Paystack) and must comply with PCI DSS requirements.

**Level Requirements by Transaction Volume**

| Level | Annual Transactions | Requirements |
|-------|---------------------|-------------|
| Level 1 | >6 million | Annual on-site audit (QSA), quarterly ASV scans |
| Level 2 | 1–6 million | Annual SAQ, quarterly ASV scans |
| Level 3 | 20,000–1 million | Annual SAQ, quarterly ASV scans |
| Level 4 | <20,000 | Annual SAQ, quarterly ASV scans (recommended) |

**Compliance Scope for NextRoof**

NextRoof's PCI DSS scope is significantly reduced by routing all card payments through Stripe and Paystack, which are PCI DSS Level 1 certified service providers. NextRoof must:

- Complete the appropriate Self-Assessment Questionnaire (SAQ) annually
- Conduct quarterly external vulnerability scans (ASV)
- Implement the relevant PCI DSS controls based on the applicable SAQ type (likely SAQ A or SAQ A-EP for redirect-based payment flows)
- Maintain a network diagram and data flow diagram showing card data movement

### 8.2 AML/CFT

**Global Standards (FATF Recommendations)**

The Financial Action Task Force (FATF) Recommendations provide the global standard for AML/CFT. NextRoof must align its AML programme with the FATF 40 Recommendations, including:

- Risk-based approach to AML/CFT
- Customer due diligence and ongoing monitoring
- Suspicious transaction reporting
- Record keeping
- International cooperation

**Risk-Based Approach**

NextRoof must conduct an enterprise-wide money laundering and terrorist financing risk assessment, considering:

- **Customer risk:** PEPs, high-risk jurisdictions, non-face-to-face customers
- **Product risk:** Open banking, cross-border payments, anonymous transactions
- **Geographic risk:** High-risk jurisdictions as identified by FATF, OFSI, and local lists
- **Delivery channel risk:** Online-only onboarding, mobile payments

**Beneficial Ownership Requirements**

Under all operating jurisdictions, NextRoof must identify and verify the beneficial owners of corporate customers (individuals owning or controlling 25% or more of the entity, or exercising control through other means).

### 8.3 Sanctions

**Relevant Sanctions Lists**

NextRoof must screen against:

- **UN Security Council Consolidated Sanctions List**
- **OFSI Consolidated List** (UK)
- **OFAC Specially Designated Nationals (SDN) List** (US — relevant for USD transactions)
- **EU Consolidated List of Sanctions**
- **Local sanctions lists** (where applicable in each operating jurisdiction)

**Screening Requirements**

Screening must be:

- Automated through a sanctions screening service provider (e.g., Refinitiv World-Check, Dow Jones Risk & Compliance, ComplyAdvantage)
- Performed at onboarding, at periodic intervals, and when lists are updated
- Conducted against exact and fuzzy name matching with configurable thresholds
- Documented for audit trail purposes

**Ongoing Monitoring**

Transaction monitoring must be implemented to detect:

- Transactions involving sanctioned jurisdictions or entities
- Unusual transaction patterns potentially indicating sanctions evasion
- Attempts to circumvent sanctions through layering or structuring

### 8.4 Accessibility

**Web Content Accessibility Guidelines (WCAG) 2.1 AA**

NextRoof's digital platform must conform to WCAG 2.1 Level AA. This includes:

- **Perceivable:** Text alternatives for non-text content, captions for audio/video, adaptable content layout
- **Operable:** Keyboard accessibility, sufficient time to read content, no seizure-inducing content, navigable structure
- **Understandable:** Readable text, predictable functionality, input assistance
- **Robust:** Compatible with current and future user agents, including assistive technologies

**Equality Act 2010 (UK)**

Under the Equality Act 2010, NextRoof must make reasonable adjustments to ensure that disabled persons are not placed at a substantial disadvantage in accessing its services. Digital accessibility failures may constitute a failure to make reasonable adjustments.

**Americans with Disabilities Act (ADA)**

If NextRoof targets US-based users (including property investors), compliance with ADA Title III (public accommodations) is advisable. US courts have increasingly interpreted websites as places of public accommodation, and non-compliance may expose NextRoof to litigation.

**Implementation Requirements**

- Conduct an accessibility audit using an independent auditor prior to launch
- Implement automated accessibility testing in CI/CD pipelines (e.g., axe-core, Lighthouse)
- Maintain an accessibility statement and feedback mechanism
- Train development staff on accessible coding practices
- Conduct user testing with assistive technology users

---

## 9. Compliance Implementation Roadmap

| Phase | Timeline | Activities | Estimated Investment |
|-------|----------|-----------|---------------------|
| **Phase 1** | Month 1–3 | ICO registration, UK GDPR compliance framework, privacy policy, cookie consent mechanism, DPIA template development, staff privacy training | £5,000–£10,000 |
| **Phase 2** | Month 3–6 | AML framework design, KYC integration (Sumsub/Onfido), sanctions screening provider onboarding, MLRO appointment, SAR procedures, AML staff training | £15,000–£25,000 |
| **Phase 3** | Month 6–9 | FCA regulatory assessment and application (if required), open banking registration (FCA), AIS/PIS registration, PCI DSS SAQ completion, accessibility audit | £20,000–£40,000 |
| **Phase 4** | Month 9–12 | Nigeria NDPC registration, Ghana Data Protection Commission registration, local legal partnerships (Nigeria, Ghana), Land Use Act compliance, CBN/PSP licensing (Nigeria), Bank of Ghana PSP licensing | £10,000–£20,000 |
| **Phase 5** | Year 2 | Kenya ODPC registration, CBK PSP licensing, South Africa Information Regulator registration, POPIA compliance, FSCA licensing, UAE PDPL compliance, RERA licensing, CBUAE licensing | £25,000–£50,000 |

**Total Estimated Year 1 Investment:** £50,000–£95,000  
**Total Estimated Year 2 Investment:** £25,000–£50,000

---

## 10. Compliance Team Requirements

### Core Roles

| Role | Responsibility | Allocation | Estimated Cost (Year 1) |
|------|---------------|-----------|------------------------|
| **Data Protection Officer (DPO)** | UK GDPR, NDPA, POPIA, DPA Kenya, PDPL compliance oversight | Outsourced initially (can transition to in-house) | £15,000–£30,000/year |
| **Money Laundering Reporting Officer (MLRO)** | AML/CFT programme oversight, SAR submission, sanctions compliance | Internal (senior management level) | Included in senior salary |
| **Compliance Consultant (per market)** | Local regulatory interpretation, registration facilitation, ongoing advisory | Outsourced per jurisdiction | £5,000–£15,000/jurisdiction |
| **Legal Counsel** | Contract review, regulatory interpretation, dispute resolution | UK-based firm + local counsel per market | £20,000–£40,000/year (UK); £5,000–£15,000/year (per local market) |
| **External Audit** | Annual compliance audit, PCI DSS assessment, financial audit | Big Four or specialist firm | £10,000–£25,000/year |

### Outsourcing Strategy

For the initial 12–18 months, NextRoof should outsource:

- DPO function to a specialist data protection consultancy
- Local legal counsel in each non-UK jurisdiction
- AML transaction monitoring to a specialist RegTech provider
- Sanctions screening to a third-party screening service
- PCI DSS assessment to a Qualified Security Assessor (QSA)

This approach minimises fixed cost exposure while maintaining compliance, enabling transition to in-house roles as the platform scales.

---

## 11. Ongoing Compliance Calendar

### Monthly

| Activity | Responsible | Deadline |
|----------|------------|---------|
| AML transaction monitoring review | MLRO | Last business day of month |
| Suspicious activity review and SAR assessment | MLRO | Last business day of month |
| Sanctions list update review | Compliance team | Within 5 business days of list publication |
| Data breach log review | DPO | First business day of month |
| New staff privacy induction | HR / DPO | Within 14 days of start date |

### Quarterly

| Activity | Responsible | Deadline |
|----------|------------|---------|
| DPIA review (new and amended processing activities) | DPO | End of quarter |
| AML policy and procedure review | MLRO | Mid-quarter |
| Staff AML refresher training | MLRO | End of quarter |
| Compliance reporting to Board/Investors | CCO | Within 15 days of quarter end |
| Accessibility testing cycle | Engineering / QA | End of quarter |
| Third-party vendor compliance review | Compliance team | Mid-quarter |

### Annually

| Activity | Responsible | Deadline |
|----------|------------|---------|
| ICO registration renewal | DPO | Anniversary of registration |
| Data protection fee payment | Finance / DPO | As invoiced by ICO |
| UK GDPR privacy notice update | DPO / Legal | Q1 |
| AML risk assessment (enterprise-wide) | MLRO | Q1 |
| Staff AML annual training | MLRO | Q2 |
| PCI DSS Self-Assessment Questionnaire (SAQ) | Compliance / Engineering | Anniversary of previous SAQ |
| Quarterly ASV vulnerability scan (4x per year) | Compliance / Engineering | Quarterly |
| Annual penetration test | External provider | Q2 |
| FCA regulatory return (if applicable) | Compliance | As prescribed |
| Nigeria NDPC annual renewal | Local compliance | Anniversary of registration |
| Ghana DPC annual renewal | Local compliance | Anniversary of registration |
| Kenya ODPC annual renewal | Local compliance | Anniversary of registration |
| South Africa Information Regulator notification | Local compliance | As prescribed |
| UAE PDPL compliance review | Local compliance | Q3 |
| Annual compliance audit | External auditor | Q4 |
| Insurance policy renewal (cyber, professional indemnity, D&O) | Finance | Anniversary of current policy |
| Board compliance report and risk register update | CCO | Q4 |

---

## 12. Cost of Compliance

### Estimated Compliance Expenditure

| Category | Year 1 | Year 2 | Year 3+ |
|----------|--------|--------|---------|
| **Data Protection (DPO, ICO, registration)** | £20,000–£35,000 | £15,000–£25,000 | £15,000–£25,000 |
| **AML/CFT (MLRO, screening, training)** | £15,000–£25,000 | £10,000–£20,000 | £10,000–£20,000 |
| **FCA/Financial Services (if applicable)** | £20,000–£40,000 | £15,000–£25,000 | £10,000–£20,000 |
| **Local Market Compliance (registrations, counsel)** | £10,000–£20,000 | £25,000–£50,000 | £20,000–£40,000 |
| **Legal Counsel (UK + local)** | £20,000–£40,000 | £25,000–£40,000 | £20,000–£35,000 |
| **PCI DSS & Security** | £5,000–£10,000 | £5,000–£10,000 | £5,000–£10,000 |
| **External Audit** | £10,000–£25,000 | £10,000–£20,000 | £10,000–£20,000 |
| **Technology (screening tools, CMP, monitoring)** | £10,000–£15,000 | £10,000–£15,000 | £10,000–£15,000 |
| **Training & Awareness** | £5,000–£10,000 | £5,000–£10,000 | £5,000–£10,000 |
| **Total** | **£50,000–£100,000** | **£80,000–£150,000** | **£120,000–£200,000** |

### Compliance as Percentage of Revenue

| Period | Estimated Revenue | Compliance Spend | Compliance % of Revenue |
|--------|-------------------|------------------|------------------------|
| Year 1 | £500K–£1M | £50K–£100K | 10–20% |
| Year 2 | £1M–£2M | £80K–£150K | 8–15% |
| Year 3+ | £1.5M–£5M | £120K–£200K | 4–13% |

As revenue scales through transaction fees, subscription income, and open banking service fees, compliance costs as a percentage of revenue will decrease toward the **8–12%** range by Year 3, falling below **8%** at scale. This trajectory is consistent with comparable multi-jurisdictional fintech and PropTech platforms.

### Return on Compliance Investment

Compliance expenditure delivers measurable returns through:

- **Regulatory fine avoidance:** UK GDPR fines up to £17.5M or 4% of global annual turnover; POPIA fines up to ZAR 10M; NDPA fines up to 2% of annual revenue
- **Institutional partner access:** Banks, payment processors, and insurance providers require compliance certification before integration
- **Investor confidence:** Compliance readiness is a key due diligence criterion for Series A and beyond
- **Market access:** Operating licences and registrations are prerequisites for market entry
- **Reputational value:** Consumer trust directly impacts adoption rates and transaction volumes

---

*This document is intended for internal use by NextRoof Ltd management, board members, investors, and authorised advisors. It does not constitute legal advice. NextRoof should engage qualified legal counsel in each operating jurisdiction to confirm specific compliance obligations and obtain jurisdiction-specific legal advice.*

*Document maintained by: Chief Compliance Officer*  
*Next review date: October 2026*
