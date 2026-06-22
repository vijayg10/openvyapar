import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    -- Add assigned_branch_id to tenant_users
    ALTER TABLE tenant_users ADD COLUMN assigned_branch_id uuid REFERENCES branches(id) ON DELETE SET NULL;

    -- Backfill non-owner users to default branch
    UPDATE tenant_users SET assigned_branch_id = b.id
    FROM branches b
    WHERE b.tenant_id = tenant_users.tenant_id
    AND b.code = 'MAIN'
    AND tenant_users.role != 'owner';

    -- Add index
    CREATE INDEX idx_tenant_users_tenant_branch ON tenant_users(tenant_id, assigned_branch_id);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP INDEX IF EXISTS idx_tenant_users_tenant_branch;
    ALTER TABLE tenant_users DROP COLUMN IF EXISTS assigned_branch_id;
  `);
}
