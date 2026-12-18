import { ReactNode, useEffect, useRef } from 'react';

interface Props {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md';
  /** Stops Esc / backdrop clicks from closing (e.g. while saving). */
  locked?: boolean;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Accessible modal: role=dialog, Esc to close, focus moves in, is trapped, and returns on close. */
export default function Modal({ title, description, onClose, children, footer, size = 'md', locked }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current!;
    const first = node.querySelector<HTMLElement>('[data-autofocus]') || node.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !lockedRef.current) { e.stopPropagation(); onCloseRef.current(); }
      if (e.key !== 'Tab') return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const a = items[0], b = items[items.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
      else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center modal-backdrop"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !locked) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title}
        className={`modal-panel w-full ${size === 'sm' ? 'max-w-sm' : 'max-w-lg'} rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl`}>
        <div className="p-6">
          <h2 className="text-lg font-semibold text-zinc-50">{title}</h2>
          {description && <p className="mt-1.5 text-sm text-zinc-400">{description}</p>}
          {children && <div className="mt-4">{children}</div>}
        </div>
        {footer && <div className="flex items-center justify-end gap-2 rounded-b-2xl border-t border-zinc-800 bg-zinc-950/40 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}
