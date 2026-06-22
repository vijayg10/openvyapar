import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE sync_conflicts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
      conflict_type varchar(50) NOT NULL,
      offline_invoice_number varchar(50) NOT NULL,
      synced_sale_id uuid REFERENCES sales(id) ON DELETE SET NULL,
      transaction_data jsonb NOT NULL,
      details jsonb,
      resolution_status varchar(20) NOT NULL DEFAULT 'pending',
      resolved_by uuid REFERENCES tenant_users(id) ON DELETE SET NULL,
      resolved_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT chk_conflict_type CHECK (conflict_type IN ('stock_negative', 'product_deleted', 'price_changed', 'product_deactivated')),
      CONSTRAINT chk_resolution_status CHECK (resolution_status IN ('pending', 'resolved', 'dismissed'))
    );
    CREATE INDEX idx_sync_conflicts_branch_status ON sync_conflicts(tenant_id, branch_id, resolution_status);
    CREATE INDEX idx_sync_conflicts_created ON sync_conflicts(tenant_id, created_at DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS sync_conflicts;
  `);
}
