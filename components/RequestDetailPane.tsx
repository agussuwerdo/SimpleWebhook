import { useMemo, useState } from 'react';
import type { RequestDetail } from '../lib/types';
import { copyText, formatBytes, methodClass } from '../lib/client';

type Tab = 'body' | 'headers' | 'query' | 'raw';

function prettyBody(body: string, contentType: string | null): { text: string; isJson: boolean } {
  if (!body) return { text: '', isJson: false };
  try {
    return { text: JSON.stringify(JSON.parse(body), null, 2), isJson: true };
  } catch {
    if (contentType?.includes('application/x-www-form-urlencoded')) {
      const p = new URLSearchParams(body);
      const o: Record<string, string> = {};
      p.forEach((v, k) => (o[k] = v));
      return { text: JSON.stringify(o, null, 2), isJson: true };
    }
    return { text: body, isJson: false };
  }
}

function KeyValueTable({ data, empty }: { data: Record<string, string | string[]>; empty: string }) {
  const entries = Object.entries(data);
  if (!entries.length) return <p className="p-4 text-sm text-zinc-500">{empty}</p>;
  return (
    <table className="w-full text-sm">
      <tbody>
        {entries.map(([k, v]) => (
          <tr key={k} className="border-b border-zinc-800/70 align-top">
            <td className="w-1/3 py-2 pl-4 pr-3 font-mono text-xs text-zinc-400 break-all">{k}</td>
            <td className="py-2 pr-4 font-mono text-xs text-zinc-200 break-all">{Array.isArray(v) ? v.join(', ') : v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function RequestDetailPane({ req, endpointUrl }: { req: RequestDetail; endpointUrl: string }) {
  const [tab, setTab] = useState<Tab>('body');
  const [copied, setCopied] = useState('');
  const body = useMemo(() => prettyBody(req.body, req.content_type), [req]);

  const flash = async (label: string, text: string) => {
    if (await copyText(text)) {
      setCopied(label);
      setTimeout(() => setCopied(''), 1200);
    }
  };

  const curl = () => {
    const headers = Object.entries(req.headers)
      .filter(([k]) => !['host', 'content-length', 'connection', 'accept-encoding'].includes(k.toLowerCase()) && !k.toLowerCase().startsWith('x-forwarded') && !k.toLowerCase().startsWith('x-vercel'))
      .map(([k, v]) => `-H '${k}: ${String(Array.isArray(v) ? v.join(', ') : v).replace(/'/g, "'\\''")}'`)
      .join(' ');
    const qs = new URLSearchParams();
    Object.entries(req.query).forEach(([k, v]) => ([] as string[]).concat(v).forEach((x) => qs.append(k, x)));
    const url = endpointUrl + (req.path === '/' ? '' : req.path) + (qs.toString() ? `?${qs}` : '');
    const data = req.body ? ` --data-raw '${req.body.replace(/'/g, "'\\''")}'` : '';
    return `curl -X ${req.method} '${url}' ${headers}${data}`;
  };

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'body', label: 'Body' },
    { id: 'headers', label: 'Headers', count: Object.keys(req.headers).length },
    { id: 'query', label: 'Query', count: Object.keys(req.query).length },
    { id: 'raw', label: 'Raw' },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-zinc-800 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded px-2 py-0.5 text-xs font-bold ring-1 ${methodClass(req.method)}`}>{req.method}</span>
          <span className="font-mono text-sm text-zinc-200 break-all">{req.path}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          <span>{new Date(req.created_at).toLocaleString()}</span>
          <span>{formatBytes(req.size)}</span>
          {req.ip && <span>from {req.ip}</span>}
          {req.content_type && <span className="font-mono">{req.content_type}</span>}
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={() => flash('body', body.text || req.body)} className="btn-ghost">{copied === 'body' ? 'Copied ✓' : 'Copy body'}</button>
          <button onClick={() => flash('curl', curl())} className="btn-ghost">{copied === 'curl' ? 'Copied ✓' : 'Copy as cURL'}</button>
        </div>
      </div>
      <div className="flex gap-1 border-b border-zinc-800 px-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 text-sm transition ${tab === t.id ? 'border-b-2 border-indigo-400 text-zinc-50' : 'border-b-2 border-transparent text-zinc-400 hover:text-zinc-200'}`}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 rounded bg-zinc-800 px-1.5 text-[10px] text-zinc-400">{t.count}</span>}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === 'body' &&
          (req.body ? (
            <pre className="p-4 font-mono text-xs leading-relaxed text-zinc-200 whitespace-pre-wrap break-all">{body.text}</pre>
          ) : (
            <p className="p-4 text-sm text-zinc-500">This request had no body.</p>
          ))}
        {tab === 'headers' && <KeyValueTable data={req.headers} empty="No headers." />}
        {tab === 'query' && <KeyValueTable data={req.query} empty="No query parameters." />}
        {tab === 'raw' && (
          <pre className="p-4 font-mono text-xs leading-relaxed text-zinc-300 whitespace-pre-wrap break-all">
            {`${req.method} ${req.path}\n${Object.entries(req.headers).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('\n')}\n\n${req.body}`}
          </pre>
        )}
      </div>
    </div>
  );
}
