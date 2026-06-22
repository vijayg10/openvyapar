import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE stock_transfers (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      from_branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
      to_branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
      product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      variant_id uuid REFERENCES product_variants(id) ON DELETE RESTRICT,
      quantity integer NOT NULL CHECK (quantity > 0),
      transferred_by uuid NOT NULL REFERENCES tenant_users(id) ON DELETE RESTRICT,
      reason text,
      notes text,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT chk_different_branches CHECK (from_branch_id != to_branch_id)
    );
    CREATE INDEX idx_stock_transfers_from ON stock_transfers(tenant_id, from_branch_id, created_at DESC);
    CREATE INDEX idx_stock_transfers_to ON stock_transfers(tenant_id, to_branch_id, created_at DESC);
    CREATE INDEX idx_stock_transfers_product ON stock_transfers(tenant_id, product_id);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS stock_transfers;
  `);
}
