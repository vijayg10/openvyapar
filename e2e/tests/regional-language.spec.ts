import { test, expect } from '@playwright/test';

test.describe('Regional Language Support', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="phone"]', '9876543210');
    await page.fill('input[name="password"]', 'owner123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
  });

  test('language toggle appears in navigation', async ({ page }) => {
    await page.goto('/dashboard');
    const langSelector = page.locator('select[aria-label="Select language"]');
    await expect(langSelector).toBeVisible();
  });

  test('can switch to Hindi', async ({ page }) => {
    await page.goto('/dashboard');
    const langSelector = page.locator('select[aria-label="Select language"]');
    await langSelector.selectOption('hi');
    // After language switch, navigation items should be in Hindi
    await expect(page.locator('text=डैशबोर्ड')).toBeVisible();
  });

  test('settings page shows language configuration', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.locator('text=Language Settings')).toBeVisible();
  });
});
