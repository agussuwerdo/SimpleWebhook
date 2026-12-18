import type { NextApiRequest, NextApiResponse } from 'next';
import { pool } from '../../lib/db';
import { requireUser, methodNotAllowed, UUID_RE, validateSlug } from '../../lib/api';

// GET /api/slug-available?slug=my-url&id=<endpoint id being edited>
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  const user = await requireUser(req, res);
  if (!user) return;

  const slug = String(req.query.slug ?? '').trim();
  const problem = validateSlug(slug);
  if (problem) return res.json({ available: false, reason: problem });

  const id = String(req.query.id ?? '');
  const { rows } = await pool.query('SELECT id, user_id FROM endpoints WHERE slug = $1', [slug]);
  const mine = rows[0] && UUID_RE.test(id) && rows[0].id === id && rows[0].user_id === user.id;
  if (rows.length && !mine) return res.json({ available: false, reason: 'That URL is already taken.' });
  res.json({ available: true });
}
