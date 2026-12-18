import { useEffect, useState } from 'react';
import type { Endpoint } from '../lib/types';
import { api } from '../lib/client';
import Modal from './Modal';
import ConfirmDialog from './ConfirmDialog';

interface Props {
  endpoint: Endpoint;
  origin: string;
  onClose: () => void;
  onSave: (patch: Partial<Endpoint>) => Promise<void>;
  onDelete: () => Promise<void>;
}

type SlugState = { kind: 'same' } | { kind: 'checking' } | { kind: 'ok' } | { kind: 'bad'; reason: string };

export default function SettingsModal({ endpoint, origin, onClose, onSave, onDelete }: Props) {
  const [name, setName] = useState(endpoint.name);
  const [slug, setSlug] = useState(endpoint.slug);
  const [slugState, setSlugState] = useState<SlugState>({ kind: 'same' });
  const [status, setStatus] = useState(String(endpoint.response_status));
  const [contentType, setContentType] = useState(endpoint.response_content_type);
  const [body, setBody] = useState(endpoint.response_body);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [err, setErr] = useState('');

  // Debounced availability check for a changed URL.
  useEffect(() => {
    if (slug === endpoint.slug) { setSlugState({ kind: 'same' }); return; }
    setSlugState({ kind: 'checking' });
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const d = await api<{ available: boolean; reason?: string }>(`/api/slug-available?slug=${encodeURIComponent(slug)}&id=${endpoint.id}`);
        if (!cancelled) setSlugState(d.available ? { kind: 'ok' } : { kind: 'bad', reason: d.reason || 'Not available.' });
      } catch {
        if (!cancelled) setSlugState({ kind: 'bad', reason: 'Could not check availability. Try again.' });
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(t); };
  }, [slug, endpoint.slug, endpoint.id]);

  const slugBlocked = slugState.kind === 'checking' || slugState.kind === 'bad';

  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      await onSave({ name, ...(slug !== endpoint.slug ? { slug } : {}), response_status: Number(status), response_content_type: contentType, response_body: body });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save');
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try { await onDelete(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Failed to delete'); setBusy(false); setConfirming(false); }
  };

  return (
    <>
      <Modal title="Webhook settings" onClose={onClose} locked={busy || confirming}
        footer={
          <div className="flex w-full items-center justify-between">
            <button onClick={() => setConfirming(true)} disabled={busy} className="rounded-lg px-2 py-1.5 text-sm font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400">
              Delete webhook
            </button>
            <div className="flex gap-2">
              <button onClick={onClose} disabled={busy} className="btn-secondary">Cancel</button>
              <button onClick={save} disabled={busy || slugBlocked} className="btn-primary">{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        }>
        <div className="space-y-4">
          <div>
            <label htmlFor="s-name" className="label">Name</label>
            <input id="s-name" className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="s-slug" className="label">Webhook URL</label>
            <div className="mt-1 flex items-stretch overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950 focus-within:border-indigo-400">
              <span className="hidden max-w-[55%] shrink-0 items-center truncate border-r border-zinc-800 bg-zinc-900 px-3 font-mono text-xs text-zinc-500 sm:flex">{origin}/api/hook/</span>
              <input id="s-slug" value={slug} maxLength={64} spellCheck={false} autoCapitalize="off" autoComplete="off"
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                aria-invalid={slugState.kind === 'bad'} aria-describedby="s-slug-help"
                className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-sm text-zinc-100 outline-none" />
            </div>
            <p id="s-slug-help" aria-live="polite" className={`mt-1.5 text-xs ${slugState.kind === 'bad' ? 'text-rose-600 dark:text-rose-400' : slugState.kind === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'}`}>
              {slugState.kind === 'checking' && 'Checking availability…'}
              {slugState.kind === 'ok' && '✓ Available. The old URL will stop working as soon as you save.'}
              {slugState.kind === 'bad' && slugState.reason}
              {slugState.kind === 'same' && 'Lowercase letters, numbers, - and _ (3–64 characters). Short or guessable URLs can receive requests from anyone.'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Response sent to the caller</p>
            <div className="mt-2 grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="s-status" className="label">Status</label>
                <input id="s-status" className="input" value={status} inputMode="numeric" onChange={(e) => setStatus(e.target.value)} />
              </div>
              <div className="col-span-2">
                <label htmlFor="s-ct" className="label">Content type</label>
                <input id="s-ct" className="input" value={contentType} onChange={(e) => setContentType(e.target.value)} />
              </div>
            </div>
          </div>
          <div>
            <label htmlFor="s-body" className="label">Body</label>
            <textarea id="s-body" className="input h-24 font-mono text-xs" value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          {err && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{err}</p>}
        </div>
      </Modal>
      {confirming && (
        <ConfirmDialog title={`Delete "${endpoint.name}"?`}
          message="This permanently deletes the webhook, its URL and every request it has received. This can't be undone."
          confirmLabel="Delete webhook" destructive busy={busy} onConfirm={remove} onCancel={() => setConfirming(false)} />
      )}
    </>
  );
}
