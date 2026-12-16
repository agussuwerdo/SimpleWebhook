import { useEffect, useState } from 'react';

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [dark, setDark] = useState(true);
  useEffect(() => setDark(document.documentElement.classList.contains('dark')), []);

  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
    setDark(next);
  };

  return (
    <button onClick={toggle} title={dark ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Toggle theme"
      className={`rounded-md border border-zinc-700 px-2 py-1 text-sm text-zinc-300 transition hover:bg-zinc-800 hover:text-zinc-50 ${className}`}>
      {dark ? '☀️' : '🌙'}
    </button>
  );
}
