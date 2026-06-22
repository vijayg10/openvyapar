import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE tenant_users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      name varchar(255) NOT NULL,
      phone varchar(15) NOT NULL,
      password_hash varchar(255) NOT NULL,
      role varchar(20) NOT NULL CHECK (role IN ('owner','manager','cashier')),
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(tenant_id, phone)
    );
    CREATE INDEX idx_tenant_users_tenant_id ON tenant_users(tenant_id);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS tenant_users CASCADE;
  `);
}
