import type { NextApiRequest, NextApiResponse } from 'next';
import { randomBytes } from 'crypto';
import { pool } from '../../../lib/db';
import { requireUser, methodNotAllowed, MAX_ENDPOINTS_PER_USER } from '../../../lib/api';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await requireUser(req, res);
  if (!user) return;

  if (req.method === 'GET') {
    const { rows } = await pool.query(
      `SELECT e.id, e.name, e.slug, e.response_status, e.response_body, e.response_content_type, e.created_at,
              COUNT(r.seq)::int AS request_count, MAX(r.created_at) AS last_request_at
       FROM endpoints e LEFT JOIN requests r ON r.endpoint_id = e.id
       WHERE e.user_id = $1 GROUP BY e.id ORDER BY e.created_at`,
      [user.id]
    );
    return res.json({ endpoints: rows });
  }

  if (req.method === 'POST') {
    const name = String(req.body?.name ?? '').trim().slice(0, 60) || 'Untitled webhook';
    const count = await pool.query('SELECT COUNT(*)::int AS n FROM endpoints WHERE user_id = $1', [user.id]);
    if (count.rows[0].n >= MAX_ENDPOINTS_PER_USER) {
      return res.status(400).json({ error: `You can have at most ${MAX_ENDPOINTS_PER_USER} webhooks` });
    }
    const slug = randomBytes(12).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO endpoints (user_id, name, slug) VALUES ($1,$2,$3)
       RETURNING id, name, slug, response_status, response_body, response_content_type, created_at,
                 0 AS request_count, NULL AS last_request_at`,
      [user.id, name, slug]
    );
    return res.status(201).json({ endpoint: rows[0] });
  }

  methodNotAllowed(res, ['GET', 'POST']);
}
