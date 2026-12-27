import React from 'react';
import { Sparkles, CheckCircle2, Target, Lock } from 'lucide-react';
import { useApp } from '../app/AppContext';

export default function OnboardingGuide() {
  const { profile, updatePreferences } = useApp();

  if (!profile || profile.preferences?.onboardingSeen) return null;

  const dismiss = () => updatePreferences({ onboardingSeen: true });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome guide"
    >
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-serif-display font-semibold">Welcome to Bloom</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Your start date is set to {profile.startDate}.
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs text-[var(--text-secondary)]">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <p>
              <strong>Today:</strong> Build routines with up to 3 daily targets. Rest days and
              vacation mode protect your streaks.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <Target className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <p>
              <strong>Goals:</strong> Link habits to numeric goals or split yearly goals into
              monthly steps.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <p>
              <strong>Diary:</strong> A calm, encrypted journal. Your passphrase stays only in your
              memory.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={dismiss}
          className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-sm font-medium"
        >
          Let’s begin
        </button>
      </div>
    </div>
  );
}
