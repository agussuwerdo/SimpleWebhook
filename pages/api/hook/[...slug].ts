import type { NextApiRequest, NextApiResponse } from 'next';
import { pool } from '../../../lib/db';
import { MAX_BODY_BYTES, MAX_REQUESTS_PER_ENDPOINT } from '../../../lib/api';

// Public receiver: /api/hook/<slug>[/any/extra/path][?query]  (any HTTP method)
export const config = { api: { bodyParser: false } };

async function readBody(req: NextApiRequest): Promise<{ text: string; size: number }> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size <= MAX_BODY_BYTES) chunks.push(buf);
  }
  return { text: Buffer.concat(chunks).toString('utf8'), size };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', '*');
  res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] || '*');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const parts = ([] as string[]).concat(req.query.slug || []);
  const [slug, ...rest] = parts;

  try {
    const ep = await pool.query(
      'SELECT id, response_status, response_body, response_content_type FROM endpoints WHERE slug = $1',
      [slug]
    );
    if (ep.rowCount === 0) return res.status(404).json({ error: 'Unknown webhook URL' });
    const endpoint = ep.rows[0];

    const { text, size } = await readBody(req);
    const url = new URL(req.url || '', 'http://x');
    const query: Record<string, string | string[]> = {};
    url.searchParams.forEach((v, k) => {
      const prev = query[k];
      query[k] = prev === undefined ? v : ([] as string[]).concat(prev, v);
    });
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

    await pool.query(
      `INSERT INTO requests (endpoint_id, method, path, query, headers, body, content_type, size, ip)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        endpoint.id,
        req.method || 'GET',
        '/' + rest.join('/'),
        JSON.stringify(query),
        JSON.stringify(Object.fromEntries(Object.entries(req.headers).filter(([k]) => !/^x-(invoke|middleware|matched)/.test(k)))),
        text,
        req.headers['content-type'] || null,
        size,
        ip || null,
      ]
    );

    // Keep only the newest MAX_REQUESTS_PER_ENDPOINT requests per endpoint.
    await pool.query(
      `DELETE FROM requests WHERE endpoint_id = $1 AND seq < COALESCE(
         (SELECT seq FROM requests WHERE endpoint_id = $1 ORDER BY seq DESC OFFSET $2 LIMIT 1), 0)`,
      [endpoint.id, MAX_REQUESTS_PER_ENDPOINT - 1]
    );

    res.status(endpoint.response_status);
    res.setHeader('Content-Type', endpoint.response_content_type);
    res.send(endpoint.response_body);
  } catch (err) {
    console.error('webhook receive failed', err);
    res.status(500).json({ error: 'Internal error' });
  }
}
