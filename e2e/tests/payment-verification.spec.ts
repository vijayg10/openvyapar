import { test, expect } from '@playwright/test';

test.describe('Payment Verification', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="phone"]', '9876543210');
    await page.fill('input[name="password"]', 'owner123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
  });

  test('payment gateway settings page loads', async ({ page }) => {
    await page.goto('/settings/payment-gateway');
    await expect(page.locator('h2')).toContainText('Payment Gateway');
  });
});
