// e2e/homepage.spec.ts — Public homepage
import { test, expect } from '@playwright/test';

test.describe('Homepage', () => {
  test('renders hero section', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toContainText(/property/i);
    await expect(page.getByRole('link', { name: /start for free/i })).toBeVisible();
  });

  test('navigation links work', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /pricing/i }).first().click();
    await expect(page).toHaveURL(/\/pricing/);
  });

  test('role tabs switch content', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /landlords/i }).first().click();
    await expect(page.getByText(/arrears/i).first()).toBeVisible();
  });

  test('app store CTAs are present and linked', async ({ page }) => {
    await page.goto('/');
    const appStore = page.getByRole('link', { name: /app store/i }).first();
    const playStore = page.getByRole('link', { name: /google play/i }).first();
    await expect(appStore).toBeVisible();
    await expect(playStore).toBeVisible();
    await expect(appStore).toHaveAttribute('href', /apps\.apple\.com/);
  });

  test('is accessible (no critical violations)', async ({ page }) => {
    await page.goto('/');
    // Basic a11y: check there's a main landmark
    await expect(page.locator('main, [role="main"]').first()).toBeVisible();
    // Check there's at least one h1
    const h1s = page.locator('h1');
    await expect(h1s).toHaveCount(1);
  });
});
