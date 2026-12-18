import { useEffect, useRef, useState } from 'react';
import { MoonIcon, SunIcon, useTheme } from './ThemeToggle';

interface Props {
  user: { name: string; email: string; image: string | null };
  onSignOut: () => Promise<void>;
  /** Where the dropdown opens: above the button (sidebar footer) or below it (top bar). */
  placement?: 'top' | 'bottom';
  compact?: boolean;
}

export default function UserMenu({ user, onSignOut, placement = 'top', compact }: Props) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const { dark, toggle } = useTheme();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase();
  const avatar = user.image
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={user.image} alt="" referrerPolicy="no-referrer" className="h-8 w-8 shrink-0 rounded-full" />
    : <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-sm font-semibold text-white">{initial}</span>;

  const signOut = async () => { setSigningOut(true); try { await onSignOut(); } catch { setSigningOut(false); } };

  return (
    <div ref={wrap} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Account menu"
        className={`flex items-center gap-3 rounded-lg text-left transition hover:bg-zinc-800/60 ${compact ? 'p-1' : 'w-full p-2'}`}>
        {avatar}
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-zinc-100">{user.name}</span>
              <span className="block truncate text-xs text-zinc-500">{user.email}</span>
            </span>
            <svg className="h-4 w-4 shrink-0 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
            </svg>
          </>
        )}
      </button>

      {open && (
        <div role="menu" className={`menu-panel absolute z-40 w-64 rounded-xl border border-zinc-800 bg-zinc-900 p-1.5 shadow-2xl ${placement === 'top' ? 'bottom-full left-0 mb-2' : 'right-0 top-full mt-2'}`}>
          <div className="border-b border-zinc-800 px-3 pb-2.5 pt-2">
            <p className="truncate text-sm font-medium text-zinc-100">{user.name}</p>
            <p className="truncate text-xs text-zinc-500">{user.email}</p>
          </div>
          <button role="menuitem" onClick={toggle} className="menu-item mt-1.5">
            {dark ? <SunIcon /> : <MoonIcon />} {dark ? 'Light mode' : 'Dark mode'}
          </button>
          <button role="menuitem" onClick={signOut} disabled={signingOut} className="menu-item menu-item-danger">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      )}
    </div>
  );
}
