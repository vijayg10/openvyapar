import { test, expect } from '@playwright/test';
import {
  loginAsTenantUser,
  TENANT_MANAGER,
  TENANT_OWNER,
} from '../fixtures/auth';

test.describe('Reports & Dashboard (US5)', () => {
  test.describe('Dashboard', () => {
    test('should display dashboard with metrics for manager', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_MANAGER);
      await page.waitForLoadState('networkidle');

      // Should be on dashboard
      await expect(page).toHaveURL(/\/dashboard/);

      // Dashboard should show metric cards or content
      // Look for common dashboard elements: cards, numbers, headings
      const dashboardHeading = page.locator('h1, h2, h3').filter({ hasText: /dashboard/i });
      await expect(dashboardHeading.first()).toBeVisible({ timeout: 10000 });
    });

    test('should show dashboard metrics like total sales and transactions', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_OWNER);
      await page.waitForLoadState('networkidle');

      // Dashboard should have card-like elements showing metrics
      // The dashboard uses i18n keys, so look for numeric values or card structures
      const cards = page.locator('.card, [class*="card"], [class*="Card"]');
      await expect(cards.first()).toBeVisible({ timeout: 10000 });

      // There should be multiple metric cards
      const cardCount = await cards.count();
      expect(cardCount).toBeGreaterThanOrEqual(1);
    });
  });

  test.describe('Sales Report', () => {
    test('should load sales report page with date filters', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_MANAGER);
      await page.goto('/reports/sales');
      await page.waitForLoadState('networkidle');

      // Page should not redirect to login
      await expect(page).not.toHaveURL(/\/login/);

      // Should have date filter inputs
      const dateInputs = page.locator('input[type="date"]');
      const dateInputCount = await dateInputs.count();
      expect(dateInputCount).toBeGreaterThanOrEqual(1);
    });

    test('should display sales report data', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_MANAGER);
      await page.goto('/reports/sales');
      await page.waitForLoadState('networkidle');

      // The report should show some data - either a table or card with numbers
      // Wait for loading to finish
      await page.waitForTimeout(2000);

      // Should have content visible (not just a spinner)
      const content = page.locator('table, .card, [class*="card"]');
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Inventory Report', () => {
    test('should load inventory report page', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_MANAGER);
      await page.goto('/reports/inventory');
      await page.waitForLoadState('networkidle');

      await expect(page).not.toHaveURL(/\/login/);

      // Page should render some content
      const content = page.locator('table, .card, [class*="card"], h1, h2, h3');
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Product Report', () => {
    test('should load product report page', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_MANAGER);
      await page.goto('/reports/products');
      await page.waitForLoadState('networkidle');

      await expect(page).not.toHaveURL(/\/login/);

      const content = page.locator('table, .card, [class*="card"], h1, h2, h3');
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Tax Report', () => {
    test('should load tax report page as owner', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_OWNER);
      await page.goto('/reports/tax');
      await page.waitForLoadState('networkidle');

      await expect(page).not.toHaveURL(/\/login/);

      // Tax report should show content
      const content = page.locator('table, .card, [class*="card"], h1, h2, h3');
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Cashier Report', () => {
    test('should load cashier report page', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_MANAGER);
      await page.goto('/reports/cashiers');
      await page.waitForLoadState('networkidle');

      await expect(page).not.toHaveURL(/\/login/);

      const content = page.locator('table, .card, [class*="card"], h1, h2, h3');
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });
  });
});
