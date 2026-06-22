import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE tax_configs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      hsn_sac_code varchar(20) NOT NULL,
      description varchar(255),
      cgst_rate numeric(5,2) NOT NULL CHECK (cgst_rate >= 0),
      sgst_rate numeric(5,2) NOT NULL CHECK (sgst_rate >= 0),
      igst_rate numeric(5,2) NOT NULL CHECK (igst_rate >= 0),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(tenant_id, hsn_sac_code)
    );
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS tax_configs CASCADE;
  `);
}
