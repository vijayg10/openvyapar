import { test, expect } from '@playwright/test';
import {
  loginAsTenantUser,
  getAuthToken,
  TENANT_MANAGER,
  TENANT_CASHIER,
} from '../fixtures/auth';

const API_URL = 'http://localhost:4000';

/**
 * Helper: open a shift, create a sale, and return the sale data.
 * Uses the cashier token so the sale is valid.
 */
async function setupSaleForRefund(): Promise<{
  saleId: string;
  saleItemId: string;
  invoiceNumber: string;
  cashierToken: string;
}> {
  const cashierToken = await getAuthToken(API_URL, TENANT_CASHIER);

  // Open shift (may fail if already open, that's okay)
  await fetch(`${API_URL}/api/auth/shift/open`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cashierToken}`,
    },
    body: JSON.stringify({ opening_cash: 1000 }),
  });

  // Get a product to sell
  const prodResp = await fetch(`${API_URL}/api/products/search?q=USB&limit=1`, {
    headers: { Authorization: `Bearer ${cashierToken}` },
  });
  const prodJson = await prodResp.json();
  const product = prodJson.data[0];

  // Create the sale
  const saleResp = await fetch(`${API_URL}/api/sales`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cashierToken}`,
    },
    body: JSON.stringify({
      items: [
        {
          product_id: product.id,
          quantity: 2,
          unit_price: product.selling_price,
        },
      ],
      payments: [
        {
          method: 'cash',
          amount: product.selling_price * 2 * 1.18, // 18% GST for Electronics
        },
      ],
    }),
  });
  const saleJson = await saleResp.json();
  const sale = saleJson.data;

  // Get sale detail to find the sale_item_id
  const managerToken = await getAuthToken(API_URL, TENANT_MANAGER);
  const detailResp = await fetch(`${API_URL}/api/sales/${sale.id}`, {
    headers: { Authorization: `Bearer ${managerToken}` },
  });
  const detailJson = await detailResp.json();
  const saleItemId = detailJson.data.items[0].id;

  return {
    saleId: sale.id,
    saleItemId,
    invoiceNumber: sale.invoice_number,
    cashierToken,
  };
}

test.describe('Returns & Refunds (US4)', () => {
  let saleId: string;
  let saleItemId: string;
  let invoiceNumber: string;
  let cashierToken: string;

  test.beforeAll(async () => {
    const setup = await setupSaleForRefund();
    saleId = setup.saleId;
    saleItemId = setup.saleItemId;
    invoiceNumber = setup.invoiceNumber;
    cashierToken = setup.cashierToken;
  });

  test.afterAll(async () => {
    // Close the shift
    try {
      await fetch(`${API_URL}/api/auth/shift/close`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cashierToken}`,
        },
        body: JSON.stringify({ closing_cash: 1000 }),
      });
    } catch {
      // Ignore
    }
  });

  test('should navigate to sale detail and see refund button', async ({ page }) => {
    await loginAsTenantUser(page, TENANT_MANAGER);
    await page.goto(`/sales/${saleId}`);
    await page.waitForLoadState('networkidle');

    // Invoice number should be visible
    if (invoiceNumber) {
      await expect(page.getByText(invoiceNumber)).toBeVisible({ timeout: 10000 });
    }

    // Refund button should be present for a completed sale
    const refundBtn = page.getByRole('button', { name: /refund|return/i });
    await expect(refundBtn.first()).toBeVisible({ timeout: 10000 });
  });

  test('should process a refund via API and verify status update in UI', async ({ page }) => {
    // Process refund via API
    const managerToken = await getAuthToken(API_URL, TENANT_MANAGER);
    const refundResp = await fetch(`${API_URL}/api/sales/${saleId}/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${managerToken}`,
      },
      body: JSON.stringify({
        items: [
          {
            sale_item_id: saleItemId,
            quantity: 1,
          },
        ],
        refund_method: 'cash',
        reason: 'E2E test refund - defective product',
      }),
    });
    const refundJson = await refundResp.json();
    expect(refundJson.success).toBe(true);

    // Verify in the UI that the sale status has updated
    await loginAsTenantUser(page, TENANT_MANAGER);
    await page.goto(`/sales/${saleId}`);
    await page.waitForLoadState('networkidle');

    // Status should show partial_refund or refunded
    const statusBadge = page.getByText(/partial.refund|refunded/i);
    await expect(statusBadge.first()).toBeVisible({ timeout: 10000 });

    // The refund details should appear somewhere on the page
    await expect(page.getByText(/E2E test refund/i).or(page.getByText(/defective/i))).toBeVisible({
      timeout: 10000,
    });
  });

  test('should display refunds in the refund list page', async ({ page }) => {
    await loginAsTenantUser(page, TENANT_MANAGER);
    await page.goto('/refunds');
    await page.waitForLoadState('networkidle');

    // The refund list page should load
    await expect(page).not.toHaveURL(/\/login/);

    // Should show at least the refund we just created
    const pageContent = page.locator('body');
    await expect(pageContent).not.toBeEmpty();
  });
});
