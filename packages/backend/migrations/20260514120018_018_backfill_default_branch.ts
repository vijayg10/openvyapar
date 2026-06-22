import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    -- Create default branch for each tenant
    INSERT INTO branches (tenant_id, code, name, address, state_code, is_active)
    SELECT id, 'MAIN', business_name || ' - Main', address, state_code, true
    FROM tenants;

    -- Backfill branch_id on existing records
    UPDATE sales SET branch_id = b.id FROM branches b WHERE b.tenant_id = sales.tenant_id AND b.code = 'MAIN';
    UPDATE shifts SET branch_id = b.id FROM branches b WHERE b.tenant_id = shifts.tenant_id AND b.code = 'MAIN';
    UPDATE inventory SET branch_id = b.id FROM branches b WHERE b.tenant_id = inventory.tenant_id AND b.code = 'MAIN';
    UPDATE inventory_adjustments SET branch_id = b.id FROM branches b WHERE b.tenant_id = inventory_adjustments.tenant_id AND b.code = 'MAIN';
    UPDATE held_sales SET branch_id = b.id FROM branches b WHERE b.tenant_id = held_sales.tenant_id AND b.code = 'MAIN';
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    UPDATE sales SET branch_id = NULL;
    UPDATE shifts SET branch_id = NULL;
    UPDATE inventory SET branch_id = NULL;
    UPDATE inventory_adjustments SET branch_id = NULL;
    UPDATE held_sales SET branch_id = NULL;
    DELETE FROM branches WHERE code = 'MAIN';
  `);
}
