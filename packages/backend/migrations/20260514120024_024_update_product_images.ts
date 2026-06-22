import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE product_images
      ADD COLUMN storage_type varchar(20) NOT NULL DEFAULT 'local',
      ADD COLUMN storage_key varchar(500),
      ADD COLUMN cdn_url varchar(500),
      ADD COLUMN cdn_thumbnail_url varchar(500);

    ALTER TABLE product_images
      ADD CONSTRAINT chk_storage_type CHECK (storage_type IN ('local', 'cloud'));

    CREATE INDEX idx_product_images_storage_type ON product_images(tenant_id, storage_type);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP INDEX IF EXISTS idx_product_images_storage_type;
    ALTER TABLE product_images DROP CONSTRAINT IF EXISTS chk_storage_type;
    ALTER TABLE product_images
      DROP COLUMN IF EXISTS cdn_thumbnail_url,
      DROP COLUMN IF EXISTS cdn_url,
      DROP COLUMN IF EXISTS storage_key,
      DROP COLUMN IF EXISTS storage_type;
  `);
}
