import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE refunds (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      original_sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
      new_sale_id uuid REFERENCES sales(id) ON DELETE SET NULL,
      processed_by uuid NOT NULL REFERENCES tenant_users(id) ON DELETE RESTRICT,
      approved_by uuid REFERENCES tenant_users(id) ON DELETE RESTRICT,
      refund_amount numeric(12,2) NOT NULL CHECK (refund_amount > 0),
      refund_method varchar(20) NOT NULL CHECK (refund_method IN ('cash','credit_note','original_method')),
      reason text,
      status varchar(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('pending_approval','completed','rejected')),
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_refunds_tenant_sale ON refunds(tenant_id, original_sale_id);
    CREATE INDEX idx_refunds_tenant_status ON refunds(tenant_id, status);
    CREATE INDEX idx_refunds_tenant_processed ON refunds(tenant_id, processed_by);

    CREATE TABLE refund_items (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      refund_id uuid NOT NULL REFERENCES refunds(id) ON DELETE CASCADE,
      sale_item_id uuid NOT NULL REFERENCES sale_items(id) ON DELETE RESTRICT,
      quantity integer NOT NULL CHECK (quantity > 0),
      refund_amount numeric(12,2) NOT NULL CHECK (refund_amount > 0)
    );
    CREATE INDEX idx_refund_items_refund ON refund_items(refund_id);
    CREATE INDEX idx_refund_items_sale_item ON refund_items(sale_item_id);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS refund_items CASCADE;
    DROP TABLE IF EXISTS refunds CASCADE;
  `);
}
