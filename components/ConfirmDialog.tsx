import Modal from './Modal';

interface Props {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({ title, message, confirmLabel, destructive, busy, onConfirm, onCancel }: Props) {
  return (
    <Modal title={title} description={message} size="sm" onClose={onCancel} locked={busy}
      footer={
        <>
          <button onClick={onCancel} disabled={busy} className="btn-secondary" data-autofocus>Cancel</button>
          <button onClick={onConfirm} disabled={busy} className={destructive ? 'btn-danger' : 'btn-primary'}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </>
      }>
      {null}
    </Modal>
  );
}
