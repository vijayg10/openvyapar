import { test, expect } from '@playwright/test';

test.describe('Stock Transfer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="phone"]', '9876543210');
    await page.fill('input[name="password"]', 'owner123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
  });

  test('stock transfer page loads', async ({ page }) => {
    await page.goto('/stock-transfers/new');
    await expect(page.locator('h2')).toContainText('Transfer');
  });

  test('transfer history page loads', async ({ page }) => {
    await page.goto('/stock-transfers');
    await expect(page.locator('h2')).toContainText('Transfer');
  });
});
