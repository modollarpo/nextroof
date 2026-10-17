# HMRC APIs to subscribe to (production) — only what's actually used
Based on code in backend/apps/api-gateway/src/mtd-compliance/hmrc/*

## Required APIs
- Agent Authorisation - 2.0
- VAT (MTD) - 1.0 (returns, obligations, liabilities, payments, penalties, customer-info)
- Business Details (MTD) - 2.0
- Self Assessment Individual Details (MTD) - 2.0
- Individual Calculations (MTD) - 8.0
- Self Assessment Accounts (MTD) - 4.0
- Obligations (MTD) - 3.0
- Individual Income - 1.2 (employment/self-employment/property income)
- Property Business (MTD) - 6.0 (UK + foreign property flows used)
- Individual Losses (MTD) - 7.0

## OAuth scopes (already configured)
- openid, profile, email
- read:vat, write:vat
- read:self-assessment, write:self-assessment
- read:agent-authorisation, write:agent-authorisation

## Recommendation
Subscribe ONLY to the above. The long list you pasted includes many endpoints (Benefits, Pensions, Dividends, Expenses, CIS, Reliefs, Charges, Foreign Income, IRR, VAT number check, SA Assist) that are NOT implemented in the codebase — subscribing to unused APIs will block getting production credentials per HMRC warning.