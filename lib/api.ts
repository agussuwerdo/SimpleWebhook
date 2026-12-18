import type { NextApiRequest, NextApiResponse } from 'next';
import { getUser, SessionUser } from './auth';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_ENDPOINTS_PER_USER = 20;
export const MAX_REQUESTS_PER_ENDPOINT = 500;
export const MAX_BODY_BYTES = 1024 * 1024;

/** Resolves the signed-in user or answers 401. */
export async function requireUser(req: NextApiRequest, res: NextApiResponse): Promise<SessionUser | null> {
  const user = await getUser(req);
  if (!user) res.status(401).json({ error: 'Not signed in' });
  return user;
}

export function methodNotAllowed(res: NextApiResponse, allowed: string[]) {
  res.setHeader('Allow', allowed);
  res.status(405).json({ error: 'Method not allowed' });
}

// Custom webhook URL paths: /api/hook/<slug>
export const SLUG_RE = /^[a-z0-9][a-z0-9_-]{2,63}$/;
export function validateSlug(slug: string): string | null {
  if (slug.length < 3) return 'Use at least 3 characters.';
  if (slug.length > 64) return 'Use at most 64 characters.';
  if (!SLUG_RE.test(slug)) return 'Use only lowercase letters, numbers, hyphens and underscores, starting with a letter or number.';
  return null;
}
