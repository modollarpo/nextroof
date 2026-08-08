// e2e/auth.spec.ts — Authentication flows
import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('login page renders correctly', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
  });

  test('sign-in disabled until credentials are entered', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: /sign in/i })).toBeDisabled();
    await page.getByLabel(/email/i).fill('agent@test.nextroof.co.uk');
    await page.getByLabel(/password/i).fill('TestPass123!');
    await expect(page.getByRole('button', { name: /sign in/i })).toBeEnabled();
  });

  test('shows an error for invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('agent@test.nextroof.co.uk');
    await page.getByLabel(/password/i).fill('wrongpass123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByText(/invalid credentials/i)).toBeVisible();
  });

  test('redirects unauthenticated users from dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('Google OAuth link present', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('link', { name: /google/i })).toBeVisible();
  });
});
