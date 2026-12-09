import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  SESSION_SECRET: z.string().min(16).default('sree-priya-clinic-dev-session-secret-key-2026'),
  SESSION_TTL_HOURS: z.coerce.number().default(12),
  SESSION_REMEMBER_DAYS: z.coerce.number().default(7),
});

export const env = envSchema.parse(process.env);
