import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE held_sales (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      cashier_id uuid NOT NULL REFERENCES tenant_users(id) ON DELETE CASCADE,
      cart_data jsonb NOT NULL,
      customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
      notes text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_held_sales_tenant_cashier ON held_sales(tenant_id, cashier_id);
    CREATE INDEX idx_held_sales_tenant_date ON held_sales(tenant_id, created_at);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS held_sales CASCADE;
  `);
}
