import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE tenants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      business_name varchar(255) NOT NULL,
      address text,
      gstin varchar(15) UNIQUE,
      state_code varchar(2) NOT NULL,
      phone varchar(15),
      email varchar(255),
      logo_url varchar(500),
      settings jsonb NOT NULL DEFAULT '{}',
      subscription_status varchar(20) NOT NULL DEFAULT 'trial' CHECK (subscription_status IN ('trial','active','suspended','cancelled')),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX idx_tenants_gstin ON tenants(gstin) WHERE gstin IS NOT NULL;
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS tenants CASCADE;
  `);
}
