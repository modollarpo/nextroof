# nextroof — Enterprise Property Management Platform

AI-powered PropTech SaaS serving agents, landlords, tenants, contractors, and investors across the UK and 6 global markets.

[![Deploy to Azure](https://github.com/nextroof/platform/actions/workflows/deploy-azure.yml/badge.svg)](https://github.com/nextroof/platform/actions)

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  CLIENTS                                                     │
│  Web (Next.js 14 · App Router · PWA)                        │
│  Mobile (React Native · Expo SDK 52 · iOS + Android)        │
└────────────────┬───────────────────────────────┬────────────┘
                 │ HTTPS / WSS                   │
┌────────────────▼───────────────────────────────▼────────────┐
│  API GATEWAY  (Azure API Management · OIDC · Rate limiting) │
└────────────────┬────────────────────────────────────────────┘
                 │
┌────────────────▼────────────────────────────────────────────┐
│  BACKEND  (NestJS · TypeScript · AKS · 3 replicas)          │
│  Auth · CRM · Properties · Payments · Tenancies · Contracts │
│  Kiki AI · Compliance · Blockchain · Contractors · Regions  │
│  GDPR · Maintenance · Analytics · Open Banking · Diaspora   │
└──┬──────────┬────────────┬────────────┬──────────┬──────────┘
   │          │            │            │          │
 PG DB      Redis       Kafka/EH    Key Vault   Blob/CDN
(Azure)    (Cache)   (Event Hubs)  (Secrets)   (Media)
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, App Router, TypeScript, Tailwind CSS, PWA (next-pwa) |
| Backend | NestJS, TypeScript, 33 modules, REST + WebSocket |
| Mobile | React Native, Expo SDK 52, EAS Build |
| Database | PostgreSQL (Azure Flexible Server) + TypeORM |
| Cache | Redis (Azure Cache for Redis) |
| Events | Azure Event Hubs (Kafka protocol) |
| Infra | Terraform → Azure AKS, ACR, Key Vault, SWA, CDN |
| CI/CD | GitHub Actions (OIDC auth, ACR Tasks — no Docker Desktop) |
| AI | OpenAI GPT-4o, Azure OpenAI, custom Kiki AI layer |
| Payments | Stripe (UK/Global), Paystack (NG/GH/KE) |
| Comms | SendGrid, Twilio, WhatsApp 360dialog |
| KYC | Onfido, SumSub |

## Quick Start (Local Development)

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- Redis 7+
- Azure CLI (for secrets sync)

### Setup

```bash
# Clone
git clone https://github.com/nextroof/platform.git
cd platform

# Backend
cd backend
cp .env.example .env.local    # fill in DATABASE_URL, REDIS_URL, JWT_SECRET etc.
npm install
npm run migration:run
npm run start:dev

# Frontend (separate terminal)
cd frontend
cp .env.example .env.local
npm install
npm run dev

# Mobile (separate terminal)
cd mobile
npm install
npx expo start
```

### Environment Variables
See [`.env.deploy.template`](.env.deploy.template) for a complete reference of all required variables with descriptions.

---

## Deployment

### First-time setup
```bash
# 1. Bootstrap Azure infrastructure (Terraform)
./scripts/deploy-azure.sh bootstrap --env staging

# 2. Sync secrets from .env.deploy to Azure Key Vault
./scripts/deploy-azure.sh secrets --env staging

# 3. Build and push images via ACR Tasks (no Docker Desktop required)
./scripts/deploy-azure.sh build --env staging

# 4. Run database migrations
./scripts/deploy-azure.sh migrate --env staging

# 5. Deploy to AKS via Helm
./scripts/deploy-azure.sh deploy --env staging

# 6. Deploy frontend to Azure Static Web Apps
./scripts/deploy-azure.sh frontend --env staging
```

### CI/CD (GitHub Actions)
Push to `main` → staging auto-deploy.  
Push to `release/*` → production deploy with Terraform gating.

All builds use **ACR Tasks** — no Docker Desktop required anywhere.

Required GitHub secrets:
| Secret | Description |
|--------|-------------|
| `AZURE_CLIENT_ID` | OIDC federated identity client ID |
| `AZURE_TENANT_ID` | Azure tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Azure subscription ID |
| `AZURE_STATIC_WEB_APPS_API_TOKEN` | SWA deployment token |
| `EXPO_TOKEN` | Expo EAS build token |
| `SLACK_WEBHOOK_URL` | Deployment notifications |

See [`scripts/GITHUB_SECRETS.md`](scripts/GITHUB_SECRETS.md) for full setup guide.

---

## Project Structure

```
nextroof/
├── frontend/                  # Next.js 14 web app (77 pages)
│   ├── src/app/
│   │   ├── (public)/          # Marketing pages (homepage, pricing, etc.)
│   │   └── dashboard/         # All authenticated dashboard pages
│   ├── src/components/        # Reusable React components
│   │   ├── ui/                # Design system (atoms, HelperText, etc.)
│   │   └── layout/            # Sidebar, PublicHeader, PublicFooter
│   └── public/                # Static assets, SVG logo files
│
├── backend/                   # NestJS API (126 TypeScript files, 33 modules)
│   └── src/
│       ├── auth/              # Authentication, JWT, Google OAuth, GDPR
│       ├── kiki/              # AI intelligence layer
│       ├── properties/        # Property CRUD, search, media
│       ├── payments/          # Stripe, Paystack, wallet
│       ├── tenancies/         # Tenancy lifecycle
│       ├── contracts/         # E-signing, blockchain handshakes
│       ├── communications/    # Email, SMS, WhatsApp, push
│       ├── vision/            # Maintenance photo AI triage
│       └── [20+ more modules]
│
├── mobile/                    # React Native / Expo (30 screens)
│   ├── src/screens/           # Role-based screen components
│   └── src/components/        # Shared mobile UI components
│
├── infra/
│   ├── terraform/             # Azure infrastructure as code
│   │   ├── azure-main.tf      # Main resources (AKS, ACR, DB, Event Hubs)
│   │   ├── modules/           # Reusable modules (aks, keyvault, networking)
│   │   └── environments/      # staging.tfvars, production.tfvars
│   └── helm/                  # Kubernetes deployment chart
│
└── scripts/
    ├── deploy-azure.sh        # One-script deployment (14 commands)
    └── GITHUB_SECRETS.md      # CI/CD secrets setup guide
```

---

## Key Features

### Kiki AI
- **AVM** — Automated rental valuation via comparable analysis
- **Arrears Prediction** — 30-day early warning before missed payments
- **Lead Scoring** — CRM intent scoring 0–100
- **Maintenance Triage** — Photo AI classifies severity + suggests contractor
- **Listing Quality** — Score and improve listing completeness

### Tenant Passport
Portable rental credit history. Verify identity, link open banking, and build a payment track record that landlords can instantly check — reducing referencing from weeks to hours.

### Digital Handshake
Blockchain-anchored mutual agreements for accepted offers, contractor quotes, rent increases, and other key property decisions. Every handshake is timestamped and cryptographically verifiable.

### Multi-market
UK (GBP), Nigeria (NGN), Ghana (GHS), Kenya (KES), South Africa (ZAR), UAE (AED). Local payment rails, compliance frameworks, and currencies — one codebase.

### GDPR
Full Art.15 (Subject Access Request), Art.17 (Right to Erasure), and Art.20 (Data Portability) support built in. Erasure blockers prevent deletion during active tenancies. ICO registered.

---

## API Documentation

Swagger UI is available in staging/development at:
```
https://api-staging.nextroof.co.uk/api/docs
```

---

## Supported Roles
- **Agents** — CRM, listings, viewings, tenancy management, AVM
- **Landlords** — Portfolio, rent collection, arrears, compliance
- **Tenants** — Rent payment, maintenance, documents, passport
- **Contractors** — Job matching, invoicing, payments
- **Investors** — Yield calculator, market heatmap
- **Developers** — Unit inventory, off-plan pipeline
- **Admins** — Platform oversight, analytics

---

## Compliance
- UK GDPR (ICO registered)
- Nigerian Data Protection Act
- Kenyan Data Protection Act
- UAE PDPL
- PCI DSS (via Stripe/Paystack — no card data stored on nextroof servers)
- FCA registered (for financial services features)

---

## Support
- Help Centre: https://nextroof.co.uk/help
- Developer Docs: https://docs.nextroof.co.uk
- System Status: https://status.nextroof.co.uk
- Privacy: privacy@nextroof.co.uk
