// e2e/dashboard.spec.ts — Authenticated dashboard flows
import { test, expect, type Page } from '@playwright/test';

// Shared login helper
async function loginAsAgent(page: Page) {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(process.env.E2E_AGENT_EMAIL ?? 'agent@test.nextroof.co.uk');
  await page.getByLabel(/password/i).fill(process.env.E2E_AGENT_PASSWORD ?? 'TestPass123!');
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 90_000 });
}

test.describe('Dashboard — Agent', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAgent(page);
  });

  test('dashboard loads and shows KPIs', async ({ page }) => {
    await expect(page.locator('[data-testid="kpi-grid"]').first()).toBeVisible({ timeout: 90_000 });
  });

  test('sidebar navigation works', async ({ page }) => {
    await page.getByRole('link', { name: /properties/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/properties/, { timeout: 90_000 });
    await expect(page.getByRole('heading', { name: /properties/i })).toBeVisible({ timeout: 60_000 });
  });

  test('Kiki AVM page loads', async ({ page }) => {
    await page.goto('/dashboard/kiki/avm');
    await expect(page.getByRole('heading', { name: /kiki avm/i })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByPlaceholder(/postcode/i)).toBeVisible({ timeout: 60_000 });
  });
});

test.describe('Dashboard — Tenant', () => {
  test('tenant passport page loads', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(process.env.E2E_TENANT_EMAIL ?? 'tenant@test.nextroof.co.uk');
    await page.getByLabel(/password/i).fill(process.env.E2E_TENANT_PASSWORD ?? 'TestPass123!');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 90_000 });
    await page.goto('/dashboard/passport');
    await expect(page.getByRole('heading', { name: /tenant passport/i }).first()).toBeVisible({ timeout: 90_000 });
  });
});

test.describe('GDPR', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAgent(page);
  });

  test('GDPR page loads', async ({ page }) => {
    await page.goto('/dashboard/gdpr');
    await expect(page.getByRole('heading', { name: /privacy & data rights/i })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole('button', { name: /download my data/i })).toBeVisible({ timeout: 60_000 });
  });
});
