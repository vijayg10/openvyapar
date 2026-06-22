import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE payments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      method varchar(20) NOT NULL CHECK (method IN ('cash','upi','card','credit_note')),
      amount numeric(12,2) NOT NULL CHECK (amount > 0),
      reference_number varchar(100),
      change_given numeric(12,2) NOT NULL DEFAULT 0 CHECK (change_given >= 0),
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_payments_sale ON payments(sale_id);
    CREATE INDEX idx_payments_tenant_method ON payments(tenant_id, method, created_at);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS payments CASCADE;
  `);
}
