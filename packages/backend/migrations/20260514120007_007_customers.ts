import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE customers (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      name varchar(255) NOT NULL,
      phone varchar(15),
      email varchar(255),
      address text,
      gstin varchar(15),
      notes text,
      credit_balance numeric(12,2) NOT NULL DEFAULT 0 CHECK (credit_balance >= 0),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_customers_tenant_phone ON customers(tenant_id, phone);
    CREATE INDEX idx_customers_tenant_name ON customers(tenant_id, name);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS customers CASCADE;
  `);
}
