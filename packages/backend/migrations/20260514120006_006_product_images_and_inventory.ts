import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE product_images (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      url varchar(500) NOT NULL,
      thumbnail_url varchar(500),
      sort_order integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_product_images_tenant_product ON product_images(tenant_id, product_id, sort_order);

    CREATE TABLE inventory (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      variant_id uuid REFERENCES product_variants(id) ON DELETE CASCADE,
      quantity integer NOT NULL DEFAULT 0,
      low_stock_threshold integer NOT NULL DEFAULT 10,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX idx_inventory_tenant_product_no_variant ON inventory(tenant_id, product_id) WHERE variant_id IS NULL;
    CREATE UNIQUE INDEX idx_inventory_tenant_product_variant ON inventory(tenant_id, product_id, variant_id) WHERE variant_id IS NOT NULL;
    CREATE INDEX idx_inventory_tenant_product ON inventory(tenant_id, product_id);

    CREATE TABLE inventory_adjustments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      inventory_id uuid NOT NULL REFERENCES inventory(id) ON DELETE RESTRICT,
      adjusted_by uuid NOT NULL REFERENCES tenant_users(id) ON DELETE RESTRICT,
      previous_quantity integer NOT NULL,
      new_quantity integer NOT NULL,
      reason text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_inventory_adj_tenant_inv ON inventory_adjustments(tenant_id, inventory_id, created_at);
    CREATE INDEX idx_inventory_adj_tenant_user ON inventory_adjustments(tenant_id, adjusted_by);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS inventory_adjustments CASCADE;
    DROP TABLE IF EXISTS inventory CASCADE;
    DROP TABLE IF EXISTS product_images CASCADE;
  `);
}
