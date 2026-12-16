export async function api<T = any>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init || {};
  const res = await fetch(url, {
    ...rest,
    headers: json !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) window.location.href = '/';
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const METHOD_COLORS: Record<string, string> = {
  GET: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30',
  POST: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 ring-sky-500/30',
  PUT: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-amber-500/30',
  PATCH: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 ring-violet-500/30',
  DELETE: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-rose-500/30',
};
export const methodClass = (m: string) =>
  METHOD_COLORS[m] || 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/30';

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
