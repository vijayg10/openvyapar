import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE tenant_users
      ADD COLUMN language_preference varchar(5) NULL
        CONSTRAINT chk_language_preference CHECK (language_preference IN ('en','hi','ta','te','kn','mr','bn','gu'));
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE tenant_users DROP COLUMN IF EXISTS language_preference;
  `);
}
