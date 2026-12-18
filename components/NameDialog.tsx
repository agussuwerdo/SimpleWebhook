import { FormEvent, useState } from 'react';
import Modal from './Modal';

interface Props {
  title: string;
  description?: string;
  initial: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}

export default function NameDialog({ title, description, initial, submitLabel, onSubmit, onClose }: Props) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setErr('Please enter a name.'); return; }
    setBusy(true); setErr('');
    try { await onSubmit(name.trim()); }
    catch (e2) { setErr(e2 instanceof Error ? e2.message : 'Something went wrong'); setBusy(false); }
  };

  return (
    <Modal title={title} description={description} size="sm" onClose={onClose} locked={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className="btn-secondary">Cancel</button>
          <button type="submit" form="name-form" disabled={busy} className="btn-primary">{busy ? 'Creating…' : submitLabel}</button>
        </>
      }>
      <form id="name-form" onSubmit={submit}>
        <label htmlFor="name-input" className="label">Name</label>
        <input id="name-input" data-autofocus className="input" value={name} maxLength={60}
          onChange={(e) => { setName(e.target.value); setErr(''); }} onFocus={(e) => e.currentTarget.select()}
          aria-invalid={!!err} aria-describedby={err ? 'name-err' : undefined} />
        {err && <p id="name-err" role="alert" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{err}</p>}
      </form>
    </Modal>
  );
}
