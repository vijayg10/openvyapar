import { Page } from '@playwright/test';

export const TENANT_OWNER = { phone: '9876543210', password: 'owner123' };
export const TENANT_CASHIER = { phone: '9876543211', password: 'cashier123' };
export const TENANT_MANAGER = { phone: '9876543212', password: 'manager123' };
export const PLATFORM_ADMIN = { email: 'admin@openvyapar.com', password: 'admin123' };

export async function loginAsTenantUser(page: Page, credentials: { phone: string; password: string }) {
  // Get token via API
  const resp = await page.request.post('http://localhost:4000/api/auth/login', {
    data: credentials,
  });
  const json = await resp.json();
  if (!json.success) throw new Error(`Login API failed: ${JSON.stringify(json)}`);

  const { token, user, tenant } = json.data;
  const userData = JSON.stringify({
    id: user.id, name: user.name, phone: user.phone,
    role: user.role, tenantId: user.tenant_id,
  });
  const tenantData = JSON.stringify({
    id: tenant.id, name: tenant.name,
    gstin: tenant.gstin, stateCode: tenant.state_code,
  });

  // Set storage state directly via CDP
  const context = page.context();
  await context.addCookies([]);
  // Navigate to origin first so we can set localStorage
  await page.goto('http://localhost:5173/login', { waitUntil: 'commit' });
  await page.evaluate(({ token, userData, tenantData }) => {
    window.localStorage.setItem('token', token);
    window.localStorage.setItem('user', userData);
    window.localStorage.setItem('tenant', tenantData);
  }, { token, userData, tenantData });
  // Now navigate — the AuthContext useEffect will pick up the token
  await page.goto('http://localhost:5173/dashboard');
  // Wait for either dashboard content or a redirect
  await page.waitForTimeout(2000);
}

export async function loginAsAdmin(page: Page) {
  const resp = await page.request.post('http://localhost:5001/api/admin/auth/login', {
    data: { email: PLATFORM_ADMIN.email, password: PLATFORM_ADMIN.password },
  });
  const json = await resp.json();
  if (!json.success) throw new Error(`Admin login API failed: ${JSON.stringify(json)}`);

  const { token, admin } = json.data;

  await page.goto('http://localhost:3001/login', { waitUntil: 'commit' });
  await page.evaluate(({ token, admin }) => {
    window.localStorage.setItem('admin_token', token);
    window.localStorage.setItem('admin_user', JSON.stringify(admin));
  }, { token, admin });
  await page.goto('http://localhost:3001/dashboard');
  await page.waitForTimeout(2000);
}

export async function getAuthToken(baseURL: string, credentials: { phone: string; password: string }): Promise<string> {
  const resp = await fetch(`${baseURL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  const json = await resp.json();
  if (!json.success || !json.data?.token) {
    throw new Error(`Login failed: ${json.error?.message ?? JSON.stringify(json)}`);
  }
  return json.data.token;
}
