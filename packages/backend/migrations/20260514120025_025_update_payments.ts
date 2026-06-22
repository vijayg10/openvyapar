import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE payments
      ADD COLUMN verification_status varchar(20)
        CHECK (verification_status IN ('pending','verified','failed','timeout','manual')),
      ADD COLUMN gateway_payment_id varchar(100);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE payments
      DROP COLUMN IF EXISTS gateway_payment_id,
      DROP COLUMN IF EXISTS verification_status;
  `);
}
