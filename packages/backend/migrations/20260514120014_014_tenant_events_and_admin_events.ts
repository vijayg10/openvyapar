import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE tenant_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      actor_id uuid NOT NULL REFERENCES tenant_users(id) ON DELETE RESTRICT,
      action varchar(100) NOT NULL,
      target_type varchar(50),
      target_id uuid,
      details jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_tenant_events_tenant_date ON tenant_events(tenant_id, created_at DESC);
    CREATE INDEX idx_tenant_events_tenant_action ON tenant_events(tenant_id, action);
    CREATE INDEX idx_tenant_events_tenant_target ON tenant_events(tenant_id, target_type, target_id);

    CREATE TABLE admin_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_id uuid NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
      action varchar(100) NOT NULL,
      target_type varchar(50),
      target_id uuid,
      details jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_admin_events_actor_date ON admin_events(actor_id, created_at DESC);
    CREATE INDEX idx_admin_events_action ON admin_events(action);
    CREATE INDEX idx_admin_events_target ON admin_events(target_type, target_id);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS admin_events CASCADE;
    DROP TABLE IF EXISTS tenant_events CASCADE;
  `);
}
