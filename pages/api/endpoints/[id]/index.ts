import type { NextApiRequest, NextApiResponse } from 'next';
import { pool } from '../../../../lib/db';
import { requireUser, methodNotAllowed, UUID_RE, validateSlug } from '../../../../lib/api';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await requireUser(req, res);
  if (!user) return;
  const id = String(req.query.id);
  if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Not found' });

  if (req.method === 'PATCH') {
    const b = req.body ?? {};
    const sets: string[] = [];
    const vals: unknown[] = [];
    const add = (col: string, v: unknown) => { vals.push(v); sets.push(`${col} = $${vals.length}`); };

    if (typeof b.name === 'string') add('name', b.name.trim().slice(0, 60) || 'Untitled webhook');
    if (typeof b.slug === 'string') {
      const slug = b.slug.trim();
      const problem = validateSlug(slug);
      if (problem) return res.status(400).json({ error: problem });
      add('slug', slug);
    }
    if (b.response_status !== undefined) {
      const s = Number(b.response_status);
      if (!Number.isInteger(s) || s < 200 || s > 599) return res.status(400).json({ error: 'Status must be 200-599' });
      add('response_status', s);
    }
    if (typeof b.response_body === 'string') add('response_body', b.response_body.slice(0, 10_000));
    if (typeof b.response_content_type === 'string') {
      const ct = b.response_content_type.trim().slice(0, 100);
      if (!/^[\w.+-]+\/[\w.+-]+(;.*)?$/.test(ct)) return res.status(400).json({ error: 'Invalid content type' });
      add('response_content_type', ct);
    }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });

    vals.push(id, user.id);
    let rows;
    try {
      ({ rows } = await pool.query(
        `UPDATE endpoints SET ${sets.join(', ')} WHERE id = $${vals.length - 1} AND user_id = $${vals.length}
         RETURNING id, name, slug, response_status, response_body, response_content_type, created_at`,
        vals
      ));
    } catch (err) {
      // unique_violation on endpoints.slug
      if ((err as { code?: string }).code === '23505') return res.status(409).json({ error: 'That URL is already taken. Try another one.' });
      throw err;
    }
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    return res.json({ endpoint: rows[0] });
  }

  if (req.method === 'DELETE') {
    const r = await pool.query('DELETE FROM endpoints WHERE id = $1 AND user_id = $2', [id, user.id]);
    return r.rowCount ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' });
  }

  methodNotAllowed(res, ['PATCH', 'DELETE']);
}
