import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE products (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      category_id uuid REFERENCES product_categories(id) ON DELETE SET NULL,
      name varchar(255) NOT NULL,
      sku varchar(100),
      barcode varchar(100),
      hsn_sac_code varchar(20),
      selling_price numeric(12,2) NOT NULL,
      cost_price numeric(12,2),
      tax_rate numeric(5,2) CHECK (tax_rate IN (0, 5, 12, 18, 28)),
      is_tax_inclusive boolean NOT NULL DEFAULT false,
      description text,
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX idx_products_tenant_sku ON products(tenant_id, sku) WHERE sku IS NOT NULL;
    CREATE UNIQUE INDEX idx_products_tenant_barcode ON products(tenant_id, barcode) WHERE barcode IS NOT NULL;
    CREATE INDEX idx_products_tenant_name ON products(tenant_id, name);
    CREATE INDEX idx_products_tenant_barcode_lookup ON products(tenant_id, barcode);
    CREATE INDEX idx_products_tenant_active ON products(tenant_id, is_active);

    CREATE TABLE product_variants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      name varchar(255) NOT NULL,
      sku varchar(100),
      barcode varchar(100),
      selling_price numeric(12,2),
      cost_price numeric(12,2),
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_product_variants_tenant_product ON product_variants(tenant_id, product_id);
    CREATE UNIQUE INDEX idx_product_variants_tenant_sku ON product_variants(tenant_id, sku) WHERE sku IS NOT NULL;
    CREATE UNIQUE INDEX idx_product_variants_tenant_barcode ON product_variants(tenant_id, barcode) WHERE barcode IS NOT NULL;
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS product_variants CASCADE;
    DROP TABLE IF EXISTS products CASCADE;
  `);
}
