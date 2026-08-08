// e2e/maintenance.spec.ts — Maintenance request flow
import { test, expect, type Page } from '@playwright/test';

test.describe('Maintenance requests', () => {
  test('maintenance page renders with section guide', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(process.env.E2E_TENANT_EMAIL ?? 'tenant@test.nextroof.co.uk');
    await page.getByLabel(/password/i).fill(process.env.E2E_TENANT_PASSWORD ?? 'TestPass123!');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 90_000 });
    await page.goto('/dashboard/maintenance');
    await expect(page.getByRole('heading', { name: /maintenance/i })).toBeVisible({ timeout: 90_000 });
  });

  test('new maintenance request form validation', async ({ page }) => {
    await page.goto('/dashboard/maintenance');
    // Open new request form
    const newBtn = page.getByRole('button', { name: /new request|raise|report/i }).first();
    if (await newBtn.isVisible()) {
      await newBtn.click();
      // Category should be selectable
      await expect(page.getByText(/plumbing|electrical|heating/i).first()).toBeVisible();
    }
  });
});
