import type { Knex } from 'knex';
import bcrypt from 'bcryptjs';

export async function seed(knex: Knex): Promise<void> {
  const SALT_ROUNDS = 10;

  // Clear existing data in reverse dependency order
  await knex.raw('TRUNCATE TABLE sync_conflicts, stock_transfers, held_sales, admin_events, tenant_events, refund_items, refunds, invoices, payments, sale_items, sales, shifts, inventory_adjustments, inventory, product_images, product_variants, products, product_categories, customers, tax_configs, tenant_users, branches, admin_users, tenants CASCADE');

  // 1. Create admin user
  const adminPassword = await bcrypt.hash('admin123', SALT_ROUNDS);
  await knex('admin_users').insert({
    name: 'Platform Admin',
    email: 'admin@openvyapar.com',
    password_hash: adminPassword,
    role: 'admin',
  });

  // 2. Create sample tenant
  const [tenant] = await knex('tenants')
    .insert({
      business_name: 'OpenVyapar Demo Store',
      address: '123 MG Road, Bengaluru, Karnataka 560001',
      gstin: '29AABCU9603R1ZM',
      state_code: '29',
      phone: '9876543200',
      email: 'demo@openvyapar.com',
      settings: JSON.stringify({
        tax_inclusive_pricing: false,
        invoice_prefix: 'DEMO',
        max_discount_percent: 20,
        max_refund_amount: 5000,
        default_low_stock_threshold: 10,
        language: 'en',
        currency: 'INR',
        currency_symbol: '₹',
        default_language: 'en',
        offline_enabled: false,
        offline_max_duration_hours: 48,
        offline_max_discount_percent: 10,
        offline_catalog_sync_interval_minutes: 15,
        payment_gateway_provider: null,
        payment_verification_timeout_seconds: 120,
        image_storage_type: 'local',
      }),
      subscription_status: 'active',
    })
    .returning('id');

  const tenantId = tenant.id;

  // 3. Create default branch
  const [mainBranch] = await knex('branches')
    .insert({
      tenant_id: tenantId,
      code: 'MAIN',
      name: 'OpenVyapar Demo Store - Main',
      address: '123 MG Road, Bengaluru, Karnataka 560001',
      phone: '9876543200',
      email: 'demo@openvyapar.com',
      state_code: '29',
      is_active: true,
    })
    .returning('id');

  const branchId = mainBranch.id;

  // 4. Create tenant users
  const ownerPassword = await bcrypt.hash('owner123', SALT_ROUNDS);
  const cashierPassword = await bcrypt.hash('cashier123', SALT_ROUNDS);
  const managerPassword = await bcrypt.hash('manager123', SALT_ROUNDS);

  await knex('tenant_users').insert([
    {
      tenant_id: tenantId,
      name: 'Store Owner',
      phone: '9876543210',
      password_hash: ownerPassword,
      role: 'owner',
      assigned_branch_id: null,
    },
    {
      tenant_id: tenantId,
      name: 'Store Manager',
      phone: '9876543212',
      password_hash: managerPassword,
      role: 'manager',
      assigned_branch_id: branchId,
    },
    {
      tenant_id: tenantId,
      name: 'Cashier One',
      phone: '9876543211',
      password_hash: cashierPassword,
      role: 'cashier',
      assigned_branch_id: branchId,
    },
  ]);

  // 5. Create tax configs for common GST slabs
  await knex('tax_configs').insert([
    { tenant_id: tenantId, hsn_sac_code: '0000', description: 'Exempt / Zero-rated', cgst_rate: 0, sgst_rate: 0, igst_rate: 0 },
    { tenant_id: tenantId, hsn_sac_code: '1001', description: 'Essential items (5% GST)', cgst_rate: 2.5, sgst_rate: 2.5, igst_rate: 5 },
    { tenant_id: tenantId, hsn_sac_code: '6101', description: 'Clothing (12% GST)', cgst_rate: 6, sgst_rate: 6, igst_rate: 12 },
    { tenant_id: tenantId, hsn_sac_code: '8517', description: 'Electronics (18% GST)', cgst_rate: 9, sgst_rate: 9, igst_rate: 18 },
    { tenant_id: tenantId, hsn_sac_code: '2402', description: 'Luxury items (28% GST)', cgst_rate: 14, sgst_rate: 14, igst_rate: 28 },
  ]);

  // 6. Create sample categories
  const [groceryCategory] = await knex('product_categories')
    .insert({ tenant_id: tenantId, name: 'Grocery', sort_order: 1 })
    .returning('id');

  const [electronicsCategory] = await knex('product_categories')
    .insert({ tenant_id: tenantId, name: 'Electronics', sort_order: 2 })
    .returning('id');

  await knex('product_categories').insert([
    { tenant_id: tenantId, name: 'Snacks', parent_id: groceryCategory.id, sort_order: 1 },
    { tenant_id: tenantId, name: 'Beverages', parent_id: groceryCategory.id, sort_order: 2 },
  ]);

  // 7. Create sample products
  const [product1] = await knex('products')
    .insert({
      tenant_id: tenantId,
      category_id: groceryCategory.id,
      name: 'Basmati Rice 5kg',
      sku: 'GRO-RICE-5KG',
      barcode: '8901234567890',
      hsn_sac_code: '1001',
      selling_price: 450.00,
      cost_price: 380.00,
      tax_rate: 5,
      is_tax_inclusive: false,
    })
    .returning('id');

  const [product2] = await knex('products')
    .insert({
      tenant_id: tenantId,
      category_id: electronicsCategory.id,
      name: 'USB-C Cable',
      sku: 'ELE-USBC-1M',
      barcode: '8901234567891',
      hsn_sac_code: '8517',
      selling_price: 299.00,
      cost_price: 150.00,
      tax_rate: 18,
      is_tax_inclusive: false,
    })
    .returning('id');

  // 8. Create inventory for products (with branch_id)
  await knex('inventory').insert([
    { tenant_id: tenantId, branch_id: branchId, product_id: product1.id, quantity: 50, low_stock_threshold: 10 },
    { tenant_id: tenantId, branch_id: branchId, product_id: product2.id, quantity: 100, low_stock_threshold: 20 },
  ]);
}
