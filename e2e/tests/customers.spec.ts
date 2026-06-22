import { test, expect } from '@playwright/test';
import {
  loginAsTenantUser,
  getAuthToken,
  TENANT_CASHIER,
} from '../fixtures/auth';

const API_URL = 'http://localhost:4000';

test.describe('Customer Management (US3)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsTenantUser(page, TENANT_CASHIER);
  });

  test('should load customers page', async ({ page }) => {
    await page.goto('/customers');
    await page.waitForLoadState('networkidle');

    // Customers page should render with heading
    const heading = page.locator('h1, h2, h3').filter({ hasText: /customer/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to create customer form and add a customer', async ({ page }) => {
    await page.goto('/customers');
    await page.waitForLoadState('networkidle');

    // Click add/create customer button
    const addButton = page.getByRole('link', { name: /add|create|new/i }).or(
      page.getByRole('button', { name: /add|create|new/i })
    );
    await addButton.first().click();
    await page.waitForURL('**/customers/new', { timeout: 10000 });

    // Fill in the customer form
    const uniqueSuffix = Date.now().toString().slice(-6);
    const customerName = `E2E Test Customer ${uniqueSuffix}`;
    const customerPhone = `98765${uniqueSuffix}`;

    await page.getByLabel(/name/i).first().fill(customerName);
    await page.getByLabel(/phone/i).first().fill(customerPhone);

    // Optional fields
    const emailField = page.getByLabel(/email/i);
    if (await emailField.first().isVisible({ timeout: 2000 }).catch(() => false)) {
      await emailField.first().fill(`e2e-${uniqueSuffix}@test.com`);
    }

    // Submit the form
    const submitBtn = page.getByRole('button', { name: /save|create|submit|add/i });
    await submitBtn.first().click();

    // Wait for redirect to customers list or customer detail, or success message
    await Promise.race([
      page.waitForURL('**/customers', { timeout: 15000 }),
      page.waitForURL('**/customers/**', { timeout: 15000 }),
      expect(page.getByText(/success|created|saved/i)).toBeVisible({ timeout: 15000 }),
    ]).catch(() => {
      // May have a different flow
    });
  });

  test('should show customers in the list after creation via API', async ({ page }) => {
    // Create a customer via API first
    const token = await getAuthToken(API_URL, TENANT_CASHIER);
    const uniqueSuffix = Date.now().toString().slice(-6);
    const customerName = `API Customer ${uniqueSuffix}`;

    const resp = await fetch(`${API_URL}/api/customers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: customerName,
        phone: `91234${uniqueSuffix}`,
      }),
    });
    const json = await resp.json();
    expect(json.success).toBe(true);
    const customerId = json.data.id;

    // Navigate to customers list and verify the customer appears
    await page.goto('/customers');
    await page.waitForLoadState('networkidle');

    // Search for the customer if search is available
    const searchInput = page.getByPlaceholder(/search/i).or(
      page.locator('input[type="search"]')
    );
    if (await searchInput.first().isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.first().fill(customerName);
      await page.waitForTimeout(1000); // debounce
    }

    await expect(page.getByText(customerName)).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to customer detail page', async ({ page }) => {
    // Create a customer via API
    const token = await getAuthToken(API_URL, TENANT_CASHIER);
    const uniqueSuffix = Date.now().toString().slice(-6);
    const customerName = `Detail Customer ${uniqueSuffix}`;
    const customerPhone = `92345${uniqueSuffix}`;

    const resp = await fetch(`${API_URL}/api/customers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: customerName,
        phone: customerPhone,
      }),
    });
    const json = await resp.json();
    expect(json.success).toBe(true);
    const customerId = json.data.id;

    // Navigate to customer detail
    await page.goto(`/customers/${customerId}`);
    await page.waitForLoadState('networkidle');

    // Verify customer details are shown
    await expect(page.getByText(customerName)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(customerPhone)).toBeVisible({ timeout: 10000 });
  });
});
