import { useState } from 'react';
import type { Endpoint } from '../lib/types';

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
    if (!confirm(`Delete "${endpoint.name}" and all its requests? This cannot be undone.`)) return;
    setBusy(true);
    await onDelete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold text-zinc-50">Webhook settings</h2>
        <div className="mt-4 space-y-4">
          <label className="block">
            <span className="label">Name</span>
            <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </label>
          <p className="-mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500">Response sent to the caller</p>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="label">Status</span>
              <input className="input" value={status} inputMode="numeric" onChange={(e) => setStatus(e.target.value)} />
            </label>
            <label className="col-span-2 block">
              <span className="label">Content type</span>
              <input className="input" value={contentType} onChange={(e) => setContentType(e.target.value)} />
            </label>
          </div>
          <label className="block">
            <span className="label">Body</span>
            <textarea className="input h-24 font-mono text-xs" value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          {err && <p className="text-sm text-rose-600 dark:text-rose-400">{err}</p>}
        </div>
        <div className="mt-6 flex items-center justify-between">
          <button onClick={remove} disabled={busy} className="text-sm text-rose-600 dark:text-rose-400 hover:text-rose-500">Delete webhook</button>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-ghost">Cancel</button>
            <button onClick={save} disabled={busy} className="btn-primary">Save</button>
          </div>
        </div>
      </div>
    </div>
  );
}
