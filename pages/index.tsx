import { useState } from 'react';
import type { GetServerSideProps } from 'next';
import { getUser } from '../lib/auth';
import ThemeToggle from '../components/ThemeToggle';
import { authClient } from '../lib/auth-client';

export const getServerSideProps: GetServerSideProps = async ({ req }) => {
  const user = await getUser(req);
  if (user) return { redirect: { destination: '/dashboard', permanent: false } };
  return { props: {} };
};

const features = [
  ['Private by default', 'Sign in with Google and get your own webhook URLs. Nobody else sees your traffic.'],
  ['Live inbox', 'Requests appear the moment they arrive, with headers, query, body and sender IP.'],
  ['Persistent', 'Everything is stored in Postgres and stays until you clear it. Reloading loses nothing.'],
  ['Custom responses', 'Choose the status code and body your endpoint answers with, to test retries and errors.'],
];

export default function Landing() {
  const [busy, setBusy] = useState(false);
  const signIn = async () => {
    setBusy(true);
    await authClient.signIn.social({ provider: 'google', callbackURL: '/dashboard' });
  };

  return (
    <main className="mx-auto flex min-h-full max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-6">
        <span className="text-lg font-semibold tracking-tight text-zinc-50">⚡ SimpleWebhook</span>
        <div className="flex items-center gap-2"><ThemeToggle /><button onClick={signIn} disabled={busy} className="btn-ghost">Sign in</button></div>
      </header>
      <section className="flex flex-1 flex-col items-center justify-center py-16 text-center">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-zinc-50 sm:text-5xl">
          Catch, inspect and debug webhooks in real time
        </h1>
        <p className="mt-5 max-w-xl text-lg text-zinc-400">
          Create your own webhook URLs, point any service at them and watch requests arrive live.
        </p>
        <button onClick={signIn} disabled={busy} className="mt-8 inline-flex items-center gap-3 rounded-lg border border-zinc-300 bg-white px-5 py-3 text-sm font-medium text-[#1f1f1f] shadow transition hover:bg-zinc-100 disabled:opacity-60">
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/>
            <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/>
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>
          </svg>
          {busy ? 'Redirecting…' : 'Continue with Google'}
        </button>
      </section>
      <section className="grid gap-4 pb-16 sm:grid-cols-2">
        {features.map(([t, d]) => (
          <div key={t} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
            <h3 className="font-medium text-zinc-50">{t}</h3>
            <p className="mt-1 text-sm text-zinc-400">{d}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
