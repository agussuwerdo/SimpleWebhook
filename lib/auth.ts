import { betterAuth } from 'better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { IncomingMessage } from 'http';
import { pool } from './db';

// Better Auth is the engine behind Neon Auth; here users, sessions and linked
// Google accounts live in the same Neon Postgres database as the app data.
export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 30 },
});

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export async function getUser(req: { headers: IncomingMessage['headers'] }): Promise<SessionUser | null> {
  try {
    const s = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!s) return null;
    return { id: s.user.id, name: s.user.name, email: s.user.email, image: s.user.image ?? null };
  } catch {
    return null;
  }
}
