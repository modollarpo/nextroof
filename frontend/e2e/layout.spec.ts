import { test, expect } from '@playwright/test';

test.describe('Cross-Browser Layout Stability', () => {
  test('Hero section uses correct height on mobile viewports', async ({ page, isMobile, browserName }) => {
    await page.goto('/');
    
    // Wait for the hero section to be visible
    const hero = page.locator('section').first();
    await expect(hero).toBeVisible();

    // Check dimensions
    const box = await hero.boundingBox();
    expect(box).not.toBeNull();
    
    // Ensure height is reasonable (at least 300px) and not 0, which would indicate a broken layout
    expect(box!.height).toBeGreaterThan(300);

    // If it's Safari (WebKit) on Mobile, ensure we don't have horizontal scroll
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });

  test('Navigation menu is accessible across browsers', async ({ page, isMobile }) => {
    await page.goto('/');

    if (isMobile) {
      // Assuming there is a hamburger menu
      const mobileMenuBtn = page.getByRole('button', { name: /menu/i }).first();
      if (await mobileMenuBtn.isVisible()) {
        await mobileMenuBtn.click();
        // Just verify clicking it doesn't crash
      }
    } else {
      const nav = page.locator('nav').first();
      await expect(nav).toBeVisible();
    }
  });
});
