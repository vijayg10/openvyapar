import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE branches (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      code varchar(20) NOT NULL,
      name varchar(255) NOT NULL,
      address text,
      phone varchar(15),
      email varchar(255),
      state_code varchar(2),
      manager_id uuid REFERENCES tenant_users(id) ON DELETE SET NULL,
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX idx_branches_tenant_code ON branches(tenant_id, code);
    CREATE INDEX idx_branches_tenant_active ON branches(tenant_id, is_active);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS branches CASCADE;
  `);
}
