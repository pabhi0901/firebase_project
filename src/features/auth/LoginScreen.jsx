import React from 'react';
import { Sparkles, ShieldCheck, CloudOff, Flame } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { isFirebaseConfigured } from '../../lib/firebase';

export default function LoginScreen() {
  const { loginWithGoogle } = useApp();

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-base)] text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-sm space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Sparkles className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-serif-display font-semibold tracking-tight">
            Bloom
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            A calm, honest space for your daily habits, goals, insights, and encrypted private diary.
          </p>
        </div>

        <div className="space-y-3 text-xs text-[var(--text-secondary)] bg-[var(--bg-muted)]/60 rounded-2xl p-4">
          <div className="flex items-center gap-2.5">
            <Flame className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span>Flexible habits, rest days & vacation mode without streak anxiety.</span>
          </div>
          <div className="flex items-center gap-2.5">
            <CloudOff className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span>Works offline with automatic sync when you reconnect.</span>
          </div>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span>Diary entries are encrypted on your device before saving.</span>
          </div>
        </div>

        {!isFirebaseConfigured ? (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs space-y-1.5 text-amber-800 dark:text-amber-200">
            <p className="font-semibold">Firebase environment variables missing</p>
            <p>
              Copy <code>.env.example</code> to <code>.env</code> and add your{' '}
              <code>VITE_FIREBASE_*</code> keys, then restart the dev server.
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={loginWithGoogle}
            className="w-full py-3 px-4 rounded-2xl font-medium text-sm bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-95 transition-opacity flex items-center justify-center gap-2.5 shadow-sm cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
              />
            </svg>
            Continue with Google
          </button>
        )}
      </div>
    </div>
  );
}
