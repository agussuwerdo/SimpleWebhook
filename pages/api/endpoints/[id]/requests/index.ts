import type { NextApiRequest, NextApiResponse } from 'next';
import { pool } from '../../../../../lib/db';
import { requireUser, methodNotAllowed, UUID_RE } from '../../../../../lib/api';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await requireUser(req, res);
  if (!user) return;
  const id = String(req.query.id);
  if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Not found' });

  const owns = await pool.query('SELECT 1 FROM endpoints WHERE id = $1 AND user_id = $2', [id, user.id]);
  if (!owns.rowCount) return res.status(404).json({ error: 'Not found' });

  if (req.method === 'GET') {
    // Lightweight list; `after` returns only requests newer than that seq (used for live updates).
    const after = Number(req.query.after) || 0;
    const limit = Math.min(Number(req.query.limit) || 100, 200);
    const { rows } = await pool.query(
      `SELECT seq::int AS seq, id, method, path, content_type, size, ip, created_at, left(body, 160) AS preview
       FROM requests WHERE endpoint_id = $1 AND seq > $2 ORDER BY seq DESC LIMIT $3`,
      [id, after, limit]
    );
    return res.json({ requests: rows });
  }

  if (req.method === 'DELETE') {
    // Body { ids: [...] } deletes those requests; no ids clears everything.
    const ids: unknown = req.body?.ids;
    if (Array.isArray(ids)) {
      const valid = ids.filter((x): x is string => typeof x === 'string' && UUID_RE.test(x));
      const r = await pool.query('DELETE FROM requests WHERE endpoint_id = $1 AND id = ANY($2::uuid[])', [id, valid]);
      return res.json({ deleted: r.rowCount });
    }
    const r = await pool.query('DELETE FROM requests WHERE endpoint_id = $1', [id]);
    return res.json({ deleted: r.rowCount });
  }

  methodNotAllowed(res, ['GET', 'DELETE']);
}
