import type { NextApiRequest, NextApiResponse } from 'next';
import { pool } from '../../../../../lib/db';
import { requireUser, methodNotAllowed, UUID_RE } from '../../../../../lib/api';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  const user = await requireUser(req, res);
  if (!user) return;
  const { id, rid } = req.query as Record<string, string>;
  if (!UUID_RE.test(id) || !UUID_RE.test(rid)) return res.status(404).json({ error: 'Not found' });

  const { rows } = await pool.query(
    `SELECT r.seq::int AS seq, r.id, r.method, r.path, r.query, r.headers, r.body, r.content_type, r.size, r.ip, r.created_at
     FROM requests r JOIN endpoints e ON e.id = r.endpoint_id
     WHERE r.id = $1 AND e.id = $2 AND e.user_id = $3`,
    [rid, id, user.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Not found' });
  res.json({ request: rows[0] });
}
