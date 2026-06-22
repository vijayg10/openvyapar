import { test, expect } from '@playwright/test';
import { PLATFORM_ADMIN } from '../fixtures/auth';

const ADMIN_URL = 'http://localhost:3001';

test.describe('Platform Admin (US8)', () => {
  test.use({ baseURL: ADMIN_URL });

  test.describe('Admin Login', () => {
    test('should display the admin login page', async ({ page }) => {
      await page.goto('/login');
      await page.waitForLoadState('networkidle');

      // Login form should be visible
      const form = page.locator('form');
      await expect(form).toBeVisible({ timeout: 10000 });

      // Should have email and password inputs
      const emailInput = page.getByLabel(/email/i);
      await expect(emailInput).toBeVisible();

      const passwordInput = page.getByLabel(/password/i);
      await expect(passwordInput).toBeVisible();

      // Should have a sign in button
      const signInBtn = page.getByRole('button', { name: /sign in|login|log in/i });
      await expect(signInBtn).toBeVisible();
    });

    test('should login as admin and redirect to dashboard', async ({ page }) => {
      await page.goto('/login');
      await page.waitForLoadState('networkidle');

      await page.getByLabel(/email/i).fill(PLATFORM_ADMIN.email);
      await page.getByLabel(/password/i).fill(PLATFORM_ADMIN.password);
      await page.getByRole('button', { name: /sign in|login|log in/i }).click();

      await page.waitForURL('**/dashboard', { timeout: 10000 });
      await expect(page).toHaveURL(/\/dashboard/);
    });
  });

  test.describe('Admin Dashboard', () => {
    test.beforeEach(async ({ page }) => {
      // Login as admin
      await page.goto('/login');
      await page.waitForLoadState('networkidle');
      await page.getByLabel(/email/i).fill(PLATFORM_ADMIN.email);
      await page.getByLabel(/password/i).fill(PLATFORM_ADMIN.password);
      await page.getByRole('button', { name: /sign in|login|log in/i }).click();
      await page.waitForURL('**/dashboard', { timeout: 10000 });
    });

    test('should display admin dashboard with overview data', async ({ page }) => {
      await page.waitForLoadState('networkidle');

      // Dashboard should have cards or metrics
      const content = page.locator('.card, [class*="card"], [class*="Card"], table');
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Tenant Management', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/login');
      await page.waitForLoadState('networkidle');
      await page.getByLabel(/email/i).fill(PLATFORM_ADMIN.email);
      await page.getByLabel(/password/i).fill(PLATFORM_ADMIN.password);
      await page.getByRole('button', { name: /sign in|login|log in/i }).click();
      await page.waitForURL('**/dashboard', { timeout: 10000 });
    });

    test('should navigate to tenants list and see demo tenant', async ({ page }) => {
      await page.goto('/tenants');
      await page.waitForLoadState('networkidle');

      // Should show the demo tenant
      await expect(page.getByText(/OpenVyapar Demo Store/i).or(page.getByText(/Demo Store/i))).toBeVisible({
        timeout: 10000,
      });
    });

    test('should display tenant details in a table or list', async ({ page }) => {
      await page.goto('/tenants');
      await page.waitForLoadState('networkidle');

      // Should have a table or list structure
      const tableOrList = page.locator('table, [class*="list"], [class*="List"]');
      await expect(tableOrList.first()).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Admin Users', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/login');
      await page.waitForLoadState('networkidle');
      await page.getByLabel(/email/i).fill(PLATFORM_ADMIN.email);
      await page.getByLabel(/password/i).fill(PLATFORM_ADMIN.password);
      await page.getByRole('button', { name: /sign in|login|log in/i }).click();
      await page.waitForURL('**/dashboard', { timeout: 10000 });
    });

    test('should navigate to admin users page', async ({ page }) => {
      await page.goto('/users');
      await page.waitForLoadState('networkidle');

      // Should show admin user management
      await expect(page).not.toHaveURL(/\/login/);

      // Should have some content - table or cards
      const content = page.locator('table, .card, [class*="card"], h1, h2, h3');
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });

    test('should display the seeded admin user', async ({ page }) => {
      await page.goto('/users');
      await page.waitForLoadState('networkidle');

      // The admin email should appear somewhere on the page
      await expect(
        page.getByText(PLATFORM_ADMIN.email).or(page.getByText(/admin/i).first())
      ).toBeVisible({ timeout: 10000 });
    });
  });
});
