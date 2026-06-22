import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  DB_SSL: z.string().transform((v) => v === 'true').default('false'),

  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('24h'),
  ADMIN_JWT_SECRET: z.string().min(32),
  ADMIN_JWT_EXPIRES_IN: z.string().default('8h'),

  PORT: z.string().transform(Number).default('4000'),
  ADMIN_PORT: z.string().transform(Number).default('5001'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  API_CORS_ORIGIN: z.string().default('http://localhost:5173'),
  ADMIN_CORS_ORIGIN: z.string().default('http://localhost:3001'),

  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_FILE_SIZE: z.string().transform(Number).default('10485760'),

  DEFAULT_GST_STATE_CODE: z.string().default('29'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
