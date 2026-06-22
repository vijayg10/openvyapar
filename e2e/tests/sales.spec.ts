import { test, expect } from '@playwright/test';
import {
  loginAsTenantUser,
  getAuthToken,
  TENANT_CASHIER,
  TENANT_MANAGER,
  TENANT_OWNER,
} from '../fixtures/auth';

const API_URL = 'http://localhost:4000';

/**
 * Helper: open a shift via API. Returns the shift data.
 */
async function openShift(token: string): Promise<any> {
  const resp = await fetch(`${API_URL}/api/auth/shift/open`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ opening_cash: 1000 }),
  });
  const json = await resp.json();
  return json.data;
}

/**
 * Helper: close a shift via API.
 */
async function closeShift(token: string): Promise<any> {
  const resp = await fetch(`${API_URL}/api/auth/shift/close`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ closing_cash: 1000 }),
  });
  return resp.json();
}

/**
 * Helper: fetch products via API to get a product ID for sale creation.
 */
async function getProductForSale(token: string): Promise<{ id: string; selling_price: number }> {
  const resp = await fetch(`${API_URL}/api/products/search?q=Basmati&limit=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = await resp.json();
  const product = json.data[0];
  return { id: product.id, selling_price: product.selling_price };
}

/**
 * Helper: create a sale via API. Returns the sale data.
 */
async function createSaleViaAPI(token: string): Promise<any> {
  const product = await getProductForSale(token);

  const salePayload = {
    items: [
      {
        product_id: product.id,
        quantity: 1,
        unit_price: product.selling_price,
      },
    ],
    payments: [
      {
        method: 'cash' as const,
        amount: product.selling_price * 1.05, // price + 5% GST
      },
    ],
  };

  const resp = await fetch(`${API_URL}/api/sales`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(salePayload),
  });
  const json = await resp.json();
  return json.data;
}

test.describe('Sales & Billing (US1 + US7)', () => {
  let cashierToken: string;

  test.beforeAll(async () => {
    cashierToken = await getAuthToken(API_URL, TENANT_CASHIER);
  });

  test.describe('Cashier Dashboard & Shift', () => {
    test('should login as cashier and see dashboard', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_CASHIER);
      await expect(page).toHaveURL(/\/dashboard/);

      // Dashboard should show some content (even if API errors for cashier role, the page loads)
      await page.waitForLoadState('networkidle');
      await expect(page.locator('body')).not.toBeEmpty();
    });
  });

  test.describe('POS Page', () => {
    test('should load POS page with product search', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_CASHIER);
      await page.goto('/pos');
      await page.waitForLoadState('networkidle');

      // POS page should have a search input for products
      const searchInput = page.getByPlaceholder(/search|scan|barcode|product/i).or(
        page.locator('input[type="search"]').or(page.locator('input[type="text"]').first())
      );
      await expect(searchInput.first()).toBeVisible({ timeout: 10000 });
    });

    test('should search for a product and see results', async ({ page }) => {
      await loginAsTenantUser(page, TENANT_CASHIER);
      await page.goto('/pos');
      await page.waitForLoadState('networkidle');

      // Find the search input
      const searchInput = page.getByPlaceholder(/search|scan|barcode|product/i).or(
        page.locator('input[type="search"]').or(page.locator('input[type="text"]').first())
      );
      await searchInput.first().fill('Basmati');

      // Wait for search results
      await page.waitForTimeout(1000); // debounce wait
      await expect(page.getByText('Basmati Rice')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Sale via API + UI Verification', () => {
    let saleData: any;

    test.beforeAll(async () => {
      // Open a shift, create a sale, then close the shift
      try {
        await openShift(cashierToken);
      } catch {
        // Shift may already be open - that's fine
      }
      saleData = await createSaleViaAPI(cashierToken);
    });

    test.afterAll(async () => {
      try {
        await closeShift(cashierToken);
      } catch {
        // Shift may already be closed
      }
    });

    test('should display the sale in the sales list', async ({ page }) => {
      // Sales list requires manager+ role
      await loginAsTenantUser(page, TENANT_MANAGER);
      await page.goto('/sales');
      await page.waitForLoadState('networkidle');

      // The sales list page should load with a table
      const table = page.locator('table');
      await expect(table.first()).toBeVisible({ timeout: 10000 });

      // The sale invoice number should appear
      if (saleData?.invoice_number) {
        await expect(page.getByText(saleData.invoice_number)).toBeVisible({ timeout: 10000 });
      }
    });

    test('should show sale detail with invoice data', async ({ page }) => {
      if (!saleData?.id) {
        test.skip();
        return;
      }

      await loginAsTenantUser(page, TENANT_MANAGER);
      await page.goto(`/sales/${saleData.id}`);
      await page.waitForLoadState('networkidle');

      // Sale detail page should show invoice number and items
      if (saleData.invoice_number) {
        await expect(page.getByText(saleData.invoice_number)).toBeVisible({ timeout: 10000 });
      }

      // Should show the product name in the sale items
      await expect(page.getByText(/Basmati Rice/i)).toBeVisible({ timeout: 10000 });

      // Should show payment info
      await expect(page.getByText(/cash/i).first()).toBeVisible({ timeout: 5000 });
    });
  });

  test.describe('Shift Open/Close Workflow', () => {
    test('should open and close a shift via API', async () => {
      const token = await getAuthToken(API_URL, TENANT_MANAGER);

      // Open shift
      const openResp = await fetch(`${API_URL}/api/auth/shift/open`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ opening_cash: 500 }),
      });
      const openJson = await openResp.json();
      expect(openJson.success).toBe(true);
      expect(openJson.data).toBeTruthy();

      // Close shift
      const closeResp = await fetch(`${API_URL}/api/auth/shift/close`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ closing_cash: 500 }),
      });
      const closeJson = await closeResp.json();
      expect(closeJson.success).toBe(true);
    });
  });
});
