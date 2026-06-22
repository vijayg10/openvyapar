import { test, expect } from '@playwright/test';

test.describe('Multi-Branch Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="phone"]', '9876543210');
    await page.fill('input[name="password"]', 'owner123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
  });

  test('owner can create a new branch', async ({ page }) => {
    await page.goto('/branches/new');
    await page.fill('input[name="code"]', 'BR02');
    await page.fill('input[name="name"]', 'Test Branch');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Branch created')).toBeVisible();
  });

  test('branch list shows all branches', async ({ page }) => {
    await page.goto('/branches');
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('text=MAIN')).toBeVisible();
  });

  test('branch selector appears in navigation', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.locator('select').first()).toBeVisible();
  });

  test('consolidated dashboard shows cross-branch data', async ({ page }) => {
    await page.goto('/dashboard/consolidated');
    await expect(page.locator('h2')).toContainText('Consolidated');
  });
});
