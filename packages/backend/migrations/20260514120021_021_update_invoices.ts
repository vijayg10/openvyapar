import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    -- Add branch_id and branch_code to invoices
    ALTER TABLE invoices ADD COLUMN branch_id uuid REFERENCES branches(id) ON DELETE RESTRICT;
    ALTER TABLE invoices ADD COLUMN branch_code varchar(20);

    -- Backfill from sales and branches
    UPDATE invoices SET
      branch_id = s.branch_id,
      branch_code = b.code
    FROM sales s
    JOIN branches b ON b.id = s.branch_id
    WHERE invoices.sale_id = s.id;

    -- Set NOT NULL after backfill
    ALTER TABLE invoices ALTER COLUMN branch_id SET NOT NULL;
    ALTER TABLE invoices ALTER COLUMN branch_code SET NOT NULL;

    -- Update unique constraint
    DROP INDEX IF EXISTS idx_invoices_tenant_fy_seq;
    CREATE UNIQUE INDEX idx_invoices_tenant_branch_fy_seq ON invoices(tenant_id, branch_id, financial_year, sequence_number);

    -- Update DESC index too
    DROP INDEX IF EXISTS idx_invoices_tenant_fy_seq_desc;
    CREATE INDEX idx_invoices_tenant_branch_fy_seq_desc ON invoices(tenant_id, branch_id, financial_year, sequence_number DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    -- Drop new indexes
    DROP INDEX IF EXISTS idx_invoices_tenant_branch_fy_seq_desc;
    DROP INDEX IF EXISTS idx_invoices_tenant_branch_fy_seq;

    -- Restore old indexes
    CREATE UNIQUE INDEX idx_invoices_tenant_fy_seq ON invoices(tenant_id, financial_year, sequence_number);
    CREATE INDEX idx_invoices_tenant_fy_seq_desc ON invoices(tenant_id, financial_year, sequence_number DESC);

    -- Drop columns
    ALTER TABLE invoices DROP COLUMN IF EXISTS branch_code;
    ALTER TABLE invoices DROP COLUMN IF EXISTS branch_id;
  `);
}
