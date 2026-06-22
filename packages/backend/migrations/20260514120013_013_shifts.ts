import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE shifts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      cashier_id uuid NOT NULL REFERENCES tenant_users(id) ON DELETE RESTRICT,
      opened_at timestamptz NOT NULL,
      closed_at timestamptz,
      opening_cash numeric(12,2) NOT NULL CHECK (opening_cash >= 0),
      closing_cash numeric(12,2),
      expected_cash numeric(12,2),
      cash_discrepancy numeric(12,2),
      status varchar(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
      notes text
    );
    CREATE INDEX idx_shifts_tenant_cashier_status ON shifts(tenant_id, cashier_id, status);
    CREATE UNIQUE INDEX idx_shifts_tenant_cashier_open ON shifts(tenant_id, cashier_id) WHERE status = 'open';

    -- Add FK from sales to shifts
    ALTER TABLE sales ADD CONSTRAINT fk_sales_shift FOREIGN KEY (shift_id) REFERENCES shifts(id) ON DELETE SET NULL;
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE sales DROP CONSTRAINT IF EXISTS fk_sales_shift;
    DROP TABLE IF EXISTS shifts CASCADE;
  `);
}
