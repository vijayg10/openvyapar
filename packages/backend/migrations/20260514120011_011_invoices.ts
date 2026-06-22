import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE invoices (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      sale_id uuid NOT NULL UNIQUE REFERENCES sales(id) ON DELETE CASCADE,
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      invoice_number varchar(50) NOT NULL,
      financial_year varchar(7) NOT NULL,
      sequence_number integer NOT NULL,
      seller_gstin varchar(15),
      seller_address text,
      seller_state_code varchar(2),
      buyer_name varchar(255),
      buyer_phone varchar(15),
      buyer_gstin varchar(15),
      pdf_path varchar(500),
      thermal_data jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX idx_invoices_tenant_fy_seq ON invoices(tenant_id, financial_year, sequence_number);
    CREATE INDEX idx_invoices_tenant_fy_seq_desc ON invoices(tenant_id, financial_year, sequence_number DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS invoices CASCADE;
  `);
}
