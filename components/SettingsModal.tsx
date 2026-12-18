import { useState } from 'react';
import type { Endpoint } from '../lib/types';
import Modal from './Modal';
import ConfirmDialog from './ConfirmDialog';

interface Props {
  endpoint: Endpoint;
  onClose: () => void;
  onSave: (patch: Partial<Endpoint>) => Promise<void>;
  onDelete: () => Promise<void>;
}

export default function SettingsModal({ endpoint, onClose, onSave, onDelete }: Props) {
  const [name, setName] = useState(endpoint.name);
  const [status, setStatus] = useState(String(endpoint.response_status));
  const [contentType, setContentType] = useState(endpoint.response_content_type);
  const [body, setBody] = useState(endpoint.response_body);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [err, setErr] = useState('');

  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      await onSave({ name, response_status: Number(status), response_content_type: contentType, response_body: body });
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
              <button onClick={save} disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        }>
        <div className="space-y-4">
          <div>
            <label htmlFor="s-name" className="label">Name</label>
            <input id="s-name" className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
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
