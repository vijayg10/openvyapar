import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    -- Set NOT NULL on branch_id columns
    ALTER TABLE sales ALTER COLUMN branch_id SET NOT NULL;
    ALTER TABLE shifts ALTER COLUMN branch_id SET NOT NULL;
    ALTER TABLE inventory ALTER COLUMN branch_id SET NOT NULL;
    ALTER TABLE inventory_adjustments ALTER COLUMN branch_id SET NOT NULL;
    ALTER TABLE held_sales ALTER COLUMN branch_id SET NOT NULL;

    -- Drop old unique constraints on inventory
    DROP INDEX IF EXISTS idx_inventory_tenant_product_no_variant;
    DROP INDEX IF EXISTS idx_inventory_tenant_product_variant;

    -- Add new branch-scoped unique constraints on inventory
    CREATE UNIQUE INDEX idx_inventory_tenant_branch_product_no_variant ON inventory(tenant_id, branch_id, product_id) WHERE variant_id IS NULL;
    CREATE UNIQUE INDEX idx_inventory_tenant_branch_product_variant ON inventory(tenant_id, branch_id, product_id, variant_id) WHERE variant_id IS NOT NULL;

    -- Update inventory index
    DROP INDEX IF EXISTS idx_inventory_tenant_product;
    CREATE INDEX idx_inventory_tenant_branch_product ON inventory(tenant_id, branch_id, product_id);

    -- Drop old unique constraint on shifts
    DROP INDEX IF EXISTS idx_shifts_tenant_cashier_open;

    -- Add new branch-scoped unique constraint on shifts
    CREATE UNIQUE INDEX idx_shifts_tenant_branch_cashier_open ON shifts(tenant_id, branch_id, cashier_id) WHERE status = 'open';

    -- Add branch-scoped indexes on sales, held_sales
    CREATE INDEX idx_sales_tenant_branch_date ON sales(tenant_id, branch_id, sale_date DESC);
    CREATE INDEX idx_held_sales_tenant_branch_cashier ON held_sales(tenant_id, branch_id, cashier_id);
    CREATE INDEX idx_inventory_adj_tenant_branch ON inventory_adjustments(tenant_id, branch_id, created_at DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    -- Drop new branch-scoped indexes
    DROP INDEX IF EXISTS idx_inventory_adj_tenant_branch;
    DROP INDEX IF EXISTS idx_held_sales_tenant_branch_cashier;
    DROP INDEX IF EXISTS idx_sales_tenant_branch_date;
    DROP INDEX IF EXISTS idx_shifts_tenant_branch_cashier_open;
    DROP INDEX IF EXISTS idx_inventory_tenant_branch_product;
    DROP INDEX IF EXISTS idx_inventory_tenant_branch_product_variant;
    DROP INDEX IF EXISTS idx_inventory_tenant_branch_product_no_variant;

    -- Restore old indexes
    CREATE UNIQUE INDEX idx_inventory_tenant_product_no_variant ON inventory(tenant_id, product_id) WHERE variant_id IS NULL;
    CREATE UNIQUE INDEX idx_inventory_tenant_product_variant ON inventory(tenant_id, product_id, variant_id) WHERE variant_id IS NOT NULL;
    CREATE INDEX idx_inventory_tenant_product ON inventory(tenant_id, product_id);
    CREATE UNIQUE INDEX idx_shifts_tenant_cashier_open ON shifts(tenant_id, cashier_id) WHERE status = 'open';

    -- Drop NOT NULL on branch_id columns
    ALTER TABLE held_sales ALTER COLUMN branch_id DROP NOT NULL;
    ALTER TABLE inventory_adjustments ALTER COLUMN branch_id DROP NOT NULL;
    ALTER TABLE inventory ALTER COLUMN branch_id DROP NOT NULL;
    ALTER TABLE shifts ALTER COLUMN branch_id DROP NOT NULL;
    ALTER TABLE sales ALTER COLUMN branch_id DROP NOT NULL;
  `);
}
