import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { env } from './env';
import type { Database } from '../models/types';

const dialect = new PostgresDialect({
  pool: new Pool({
    connectionString: env.DATABASE_URL,
    ssl: env.DB_SSL ? { rejectUnauthorized: false } : false,
  }),
});

export const db = new Kysely<Database>({ dialect });
