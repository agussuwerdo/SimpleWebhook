import { Pool } from 'pg';

const g = globalThis as unknown as { __pgPool?: Pool };

// One pool per server process (survives hot reload). Neon needs SSL, which is
// requested through `?sslmode=require` in DATABASE_URL.
export const pool: Pool =
  g.__pgPool ??
  (g.__pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 10_000,
  }));
