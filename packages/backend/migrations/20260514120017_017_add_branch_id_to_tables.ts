import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE sales ADD COLUMN branch_id uuid REFERENCES branches(id) ON DELETE RESTRICT;
    ALTER TABLE shifts ADD COLUMN branch_id uuid REFERENCES branches(id) ON DELETE RESTRICT;
    ALTER TABLE inventory ADD COLUMN branch_id uuid REFERENCES branches(id) ON DELETE CASCADE;
    ALTER TABLE inventory_adjustments ADD COLUMN branch_id uuid REFERENCES branches(id) ON DELETE CASCADE;
    ALTER TABLE held_sales ADD COLUMN branch_id uuid REFERENCES branches(id) ON DELETE CASCADE;
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE held_sales DROP COLUMN IF EXISTS branch_id;
    ALTER TABLE inventory_adjustments DROP COLUMN IF EXISTS branch_id;
    ALTER TABLE inventory DROP COLUMN IF EXISTS branch_id;
    ALTER TABLE shifts DROP COLUMN IF EXISTS branch_id;
    ALTER TABLE sales DROP COLUMN IF EXISTS branch_id;
  `);
}
