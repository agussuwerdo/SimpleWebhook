import { betterAuth } from 'better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import { oAuthProxy } from 'better-auth/plugins';
import type { IncomingMessage } from 'http';
import { pool } from './db';

// Env values are used by origin only: Better Auth derives its route prefix from any path in
// the base URL, so a value like https://example.com/api would make every /api/auth/* 404.
// A missing scheme is tolerated too.
function originOf(raw?: string): string | undefined {
  const v = raw?.trim();
  if (!v) return undefined;
  try {
    return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).origin;
  } catch {
    return undefined;
  }
}

// Better Auth is the engine behind Neon Auth; here users, sessions and linked
// Google accounts live in the same Neon Postgres database as the app data.
export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: originOf(process.env.BETTER_AUTH_URL),
  basePath: '/api/auth',
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 30 },
  // Preview deployments sign in through production: Google only ever redirects to
  // OAUTH_PROXY_PRODUCTION_URL (the one registered redirect URI) and production hands the
  // login back to the preview. Inactive when the variable is unset (local dev, production).
  plugins: [
    oAuthProxy({
      productionURL: originOf(process.env.OAUTH_PROXY_PRODUCTION_URL),
      secret: process.env.OAUTH_PROXY_SECRET,
    }),
  ],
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
