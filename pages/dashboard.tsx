import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GetServerSideProps } from 'next';
import { useRouter } from 'next/router';
import { getUser, SessionUser } from '../lib/auth';
import { authClient } from '../lib/auth-client';
import { api, copyText, formatBytes, methodClass, timeAgo } from '../lib/client';
import type { Endpoint, RequestDetail, RequestSummary } from '../lib/types';
import RequestDetailPane from '../components/RequestDetailPane';
import SettingsModal from '../components/SettingsModal';
import ConfirmDialog from '../components/ConfirmDialog';
import NameDialog from '../components/NameDialog';
import UserMenu from '../components/UserMenu';
import { useToast } from '../components/Toast';

export const getServerSideProps: GetServerSideProps<{ user: SessionUser }> = async ({ req }) => {
  const user = await getUser(req);
  if (!user) return { redirect: { destination: '/', permanent: false } };
  return { props: { user } };
};

const POLL_MS = 2000;

export default function Dashboard({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [endpoints, setEndpoints] = useState<Endpoint[] | null>(null);
  const [requests, setRequests] = useState<RequestSummary[]>([]);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [filter, setFilter] = useState('');
  const [live, setLive] = useState(true);
  const [online, setOnline] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const toast = useToast();
  const [, setTick] = useState(0);
  const [origin, setOrigin] = useState('');

  const epId = typeof router.query.e === 'string' ? router.query.e : null;
  const endpoint = useMemo(() => endpoints?.find((e) => e.id === epId) ?? null, [endpoints, epId]);
  const lastSeq = useRef(0);


  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 15000); return () => clearInterval(t); }, []);

  // Load endpoints; keep counts fresh.
  const loadEndpoints = useCallback(async () => {
    try {
      const d = await api<{ endpoints: Endpoint[] }>('/api/endpoints');
      setEndpoints(d.endpoints);
    } catch { /* surfaced by the online indicator */ }
  }, []);
  useEffect(() => {
    loadEndpoints();
    const t = setInterval(() => { if (!document.hidden) loadEndpoints(); }, 6000);
    return () => clearInterval(t);
  }, [loadEndpoints]);

  // Default to the first endpoint (or fix a stale id).
  useEffect(() => {
    if (!router.isReady || !endpoints) return;
    if (endpoints.length && !endpoints.some((e) => e.id === epId)) {
      router.replace({ pathname: '/dashboard', query: { e: endpoints[0].id } }, undefined, { shallow: true });
    }
  }, [router, endpoints, epId]);

  // Initial load of requests when switching endpoint.
  useEffect(() => {
    setRequests([]); setSelectedId(null); setDetail(null); lastSeq.current = 0; setNewIds(new Set());
    if (!epId) return;
    let cancelled = false;
    api<{ requests: RequestSummary[] }>(`/api/endpoints/${epId}/requests`).then((d) => {
      if (cancelled) return;
      setRequests(d.requests);
      lastSeq.current = d.requests[0]?.seq ?? 0;
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [epId]);

  // Live updates: poll for requests newer than the last one we have.
  useEffect(() => {
    if (!epId || !live) return;
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const d = await api<{ requests: RequestSummary[] }>(`/api/endpoints/${epId}/requests?after=${lastSeq.current}`);
        if (stop) return;
        setOnline(true);
        if (d.requests.length) {
          lastSeq.current = d.requests[0].seq;
          setRequests((prev) => [...d.requests, ...prev].slice(0, 200));
          setNewIds((prev) => new Set([...Array.from(prev), ...d.requests.map((r) => r.id)]));
          setTimeout(() => setNewIds(new Set()), 1500);
          setEndpoints((eps) => eps && eps.map((e) => e.id === epId ? { ...e, request_count: (e.request_count || 0) + d.requests.length, last_request_at: d.requests[0].created_at } : e));
        }
      } catch { if (!stop) setOnline(false); }
    };
    const t = setInterval(tick, POLL_MS);
    const onVis = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [epId, live]);

  // Load detail for the selected request.
  useEffect(() => {
    if (!selectedId || !epId) { setDetail(null); return; }
    let cancelled = false;
    api<{ request: RequestDetail }>(`/api/endpoints/${epId}/requests/${selectedId}`)
      .then((d) => !cancelled && setDetail(d.request)).catch(() => {});
    return () => { cancelled = true; };
  }, [selectedId, epId]);

  const selectEndpoint = (id: string) => router.push({ pathname: '/dashboard', query: { e: id } }, undefined, { shallow: true });

  const createEndpoint = async (name: string) => {
    const d = await api<{ endpoint: Endpoint }>('/api/endpoints', { method: 'POST', json: { name } });
    setEndpoints((eps) => [...(eps || []), d.endpoint]);
    selectEndpoint(d.endpoint.id);
    setShowCreate(false);
    toast(`Created "${d.endpoint.name}"`);
  };

  const saveSettings = async (patch: Partial<Endpoint>) => {
    const d = await api<{ endpoint: Endpoint }>(`/api/endpoints/${epId}`, { method: 'PATCH', json: patch });
    setEndpoints((eps) => eps && eps.map((e) => (e.id === epId ? { ...e, ...d.endpoint } : e)));
    toast('Settings saved');
  };

  const deleteEndpoint = async () => {
    await api(`/api/endpoints/${epId}`, { method: 'DELETE' });
    const rest = (endpoints || []).filter((e) => e.id !== epId);
    setEndpoints(rest);
    setShowSettings(false);
    router.replace({ pathname: '/dashboard', query: rest[0] ? { e: rest[0].id } : {} }, undefined, { shallow: true });
    toast('Webhook deleted');
  };

  const removeRequest = async (id: string) => {
    try { await api(`/api/endpoints/${epId}/requests`, { method: 'DELETE', json: { ids: [id] } }); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not delete request', 'error'); return; }
    setRequests((rs) => rs.filter((r) => r.id !== id));
    if (selectedId === id) setSelectedId(null);
    toast('Request deleted');
    setEndpoints((eps) => eps && eps.map((e) => e.id === epId ? { ...e, request_count: Math.max(0, (e.request_count || 1) - 1) } : e));
  };

  const clearAll = async () => {
    setClearing(true);
    try {
      await api(`/api/endpoints/${epId}/requests`, { method: 'DELETE' });
      setRequests([]); setSelectedId(null);
      setEndpoints((eps) => eps && eps.map((e) => e.id === epId ? { ...e, request_count: 0, last_request_at: null } : e));
      toast('All requests cleared');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not clear requests', 'error'); }
    setClearing(false); setConfirmClear(false);
  };

  const url = endpoint ? `${origin}/api/hook/${endpoint.slug}` : '';
  const copy = async (text: string, msg: string) => (await copyText(text)) ? toast(msg) : toast('Copy failed', 'error');

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter((r) => `${r.method} ${r.path} ${r.preview} ${r.ip ?? ''}`.toLowerCase().includes(q));
  }, [requests, filter]);

  const signOut = async () => { await authClient.signOut(); window.location.href = '/'; };
  const openCreate = () => setShowCreate(true);

  return (
    <div className="flex h-full flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="flex shrink-0 flex-col border-b border-zinc-800 bg-zinc-950 md:w-64 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-4 py-3 md:py-4">
          <span className="font-semibold text-zinc-50">⚡ SimpleWebhook</span>
          <div className="flex items-center gap-2 md:hidden"><button onClick={openCreate} className="btn-ghost">+ New</button><UserMenu user={user} onSignOut={signOut} placement="bottom" compact /></div>
        </div>
        <div className="hidden min-h-0 flex-1 overflow-auto px-2 md:block">
          <div className="flex items-center justify-between px-2 pb-1 pt-2">
            <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Webhooks</span>
            <button onClick={openCreate} className="rounded px-1.5 text-lg leading-none text-zinc-400 hover:bg-zinc-800 hover:text-zinc-50" title="New webhook">+</button>
          </div>
          {endpoints?.map((e) => (
            <button key={e.id} onClick={() => selectEndpoint(e.id)}
              className={`mb-0.5 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${e.id === epId ? 'bg-indigo-500/15 text-zinc-50' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'}`}>
              <span className="truncate">{e.name}</span>
              <span className="ml-2 rounded-full bg-zinc-800 px-2 text-xs text-zinc-400">{e.request_count ?? 0}</span>
            </button>
          ))}
        </div>
        {endpoints && endpoints.length > 0 && (
          <select className="input mx-4 mb-3 mt-0 md:hidden" value={epId ?? ''} onChange={(e) => selectEndpoint(e.target.value)}>
            {endpoints.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.request_count ?? 0})</option>)}
          </select>
        )}
        <div className="hidden border-t border-zinc-800 p-2 md:block"><UserMenu user={user} onSignOut={signOut} /></div>
      </aside>

      {/* Main */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        {endpoints === null ? (
          <div className="m-auto text-sm text-zinc-500">Loading…</div>
        ) : !endpoint ? (
          <div className="m-auto max-w-sm p-6 text-center">
            <h2 className="text-xl font-semibold text-zinc-50">Create your first webhook</h2>
            <p className="mt-2 text-sm text-zinc-400">You&apos;ll get a unique URL. Anything sent to it shows up here instantly.</p>
            <button onClick={openCreate} className="btn-primary mt-5">+ New webhook</button>
          </div>
        ) : (
          <>
            <div className="border-b border-zinc-800 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="truncate text-lg font-semibold text-zinc-50">{endpoint.name}</h1>
                <span className={`flex items-center gap-1.5 text-xs ${!online ? 'text-rose-600 dark:text-rose-400' : live ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'}`}>
                  <span className={`h-2 w-2 rounded-full ${!online ? 'bg-rose-500' : live ? 'animate-pulse bg-emerald-500' : 'bg-zinc-500'}`} />
                  {!online ? 'Reconnecting…' : live ? 'Live' : 'Paused'}
                </span>
                <div className="ml-auto flex gap-2">
                  <button onClick={() => setLive((l) => !l)} className="btn-ghost">{live ? 'Pause' : 'Resume'}</button>
                  <button onClick={() => setConfirmClear(true)} disabled={!requests.length} className="btn-ghost">Clear all</button>
                  <button onClick={() => setShowSettings(true)} className="btn-ghost">Settings</button>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-indigo-600 dark:text-indigo-300">{url}</code>
                <button onClick={() => copy(url, 'URL copied')} className="btn-primary">Copy</button>
              </div>
              <p className="mt-2 text-xs text-zinc-500">
                Any HTTP method works, and extra paths and query strings are captured. Try:{' '}
                <button className="font-mono text-zinc-400 underline decoration-dotted hover:text-zinc-200"
                  onClick={() => copy(`curl -X POST '${url}' -H 'Content-Type: application/json' -d '{"hello":"world"}'`, 'cURL copied')}>
                  copy a test cURL
                </button>
              </p>
            </div>

            <div className="flex min-h-0 flex-1">
              {/* Request list */}
              <section className={`min-h-0 w-full flex-col border-zinc-800 lg:flex lg:w-[26rem] lg:shrink-0 lg:border-r ${selectedId ? 'hidden' : 'flex'}`}>
                <div className="border-b border-zinc-800 p-3">
                  <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by method, path, body…" className="input mt-0" />
                </div>
                <div className="min-h-0 flex-1 overflow-auto">
                  {shown.length === 0 ? (
                    <div className="p-8 text-center text-sm text-zinc-500">
                      {requests.length ? 'No requests match your filter.' : (<>Waiting for requests…<br />Send something to your webhook URL and it will appear here.</>)}
                    </div>
                  ) : shown.map((r) => (
                    <div key={r.id} onClick={() => setSelectedId(r.id)}
                      className={`group relative cursor-pointer border-b border-zinc-900 px-4 py-3 transition hover:bg-zinc-900 ${newIds.has(r.id) ? 'row-new' : ''} ${r.id === selectedId ? 'bg-zinc-900' : ''}`}>
                      <div className="flex items-center gap-2">
                        <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ring-1 ${methodClass(r.method)}`}>{r.method}</span>
                        <span className="min-w-0 flex-1 truncate font-mono text-xs text-zinc-300">{r.path}</span>
                        <span className="shrink-0 text-xs text-zinc-500">{timeAgo(r.created_at)}</span>
                      </div>
                      <p className="mt-1.5 truncate font-mono text-xs text-zinc-500">{r.preview || '(empty body)'}</p>
                      <div className="mt-1 flex gap-3 text-[11px] text-zinc-600"><span>{formatBytes(r.size)}</span>{r.ip && <span>{r.ip}</span>}</div>
                      <button onClick={(ev) => { ev.stopPropagation(); removeRequest(r.id); }} title="Delete request"
                        className="absolute bottom-2 right-3 hidden rounded px-1.5 text-xs text-zinc-500 hover:bg-zinc-800 hover:text-rose-600 dark:text-rose-400 group-hover:block">Delete</button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Detail */}
              <section className={`min-h-0 min-w-0 flex-1 flex-col lg:flex ${selectedId ? 'flex' : 'hidden'}`}>
                {selectedId && (
                  <button onClick={() => setSelectedId(null)} className="border-b border-zinc-800 px-4 py-2 text-left text-sm text-zinc-400 lg:hidden">← Back to requests</button>
                )}
                {detail && detail.id === selectedId ? (
                  <RequestDetailPane key={detail.id} req={detail} endpointUrl={url} />
                ) : (
                  <div className="m-auto p-8 text-center text-sm text-zinc-500">
                    {selectedId ? 'Loading…' : 'Select a request to see its details.'}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>

      {showSettings && endpoint && (
        <SettingsModal key={endpoint.id} endpoint={endpoint} origin={origin} onClose={() => setShowSettings(false)} onSave={saveSettings} onDelete={deleteEndpoint} />
      )}
      {showCreate && (
        <NameDialog title="New webhook" description="Give it a name so you can tell it apart. You'll get a unique URL right away."
          initial={`Webhook ${(endpoints?.length ?? 0) + 1}`} submitLabel="Create webhook" onSubmit={createEndpoint} onClose={() => setShowCreate(false)} />
      )}
      {confirmClear && (
        <ConfirmDialog title="Clear all requests?" message={`This permanently deletes all ${requests.length} captured request${requests.length === 1 ? '' : 's'} for "${endpoint?.name}". The webhook URL keeps working.`}
          confirmLabel="Clear all" destructive busy={clearing} onConfirm={clearAll} onCancel={() => setConfirmClear(false)} />
      )}
    </div>
  );
}
