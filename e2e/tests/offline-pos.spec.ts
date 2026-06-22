import { test, expect } from '@playwright/test';

test.describe('Offline POS Mode', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="phone"]', '9876543210');
    await page.fill('input[name="password"]', 'owner123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
  });

  test('offline indicator shows online status', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.locator('text=Online')).toBeVisible();
  });

  test('settings page shows offline mode toggle', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.locator('text=Offline Mode')).toBeVisible();
  });

  test('sync conflicts page loads', async ({ page }) => {
    await page.goto('/sync/conflicts');
    await expect(page.locator('h2')).toContainText('Conflict');
  });
});
