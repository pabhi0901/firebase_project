import React, { useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Download,
  Upload,
  Trash2,
  Bell,
  Sliders,
  History,
  HelpCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '../../app/AppContext';
import {
  exportAllDataAsJSON,
  exportDaysAsCSV,
  importDataFromJSON,
  triggerDownload,
} from '../../lib/exportImport';

const ACCENTS = [
  { id: 'terracotta', hex: '#d97757', label: 'Terracotta' },
  { id: 'sage', hex: '#4c8c6a', label: 'Sage' },
  { id: 'ocean', hex: '#3e7cb1', label: 'Ocean' },
  { id: 'plum', hex: '#8a5a8c', label: 'Plum' },
  { id: 'amber', hex: '#c9832b', label: 'Amber' },
];

export default function SettingsPage() {
  const {
    user,
    profile,
    habits,
    daysMap,
    todayKey,
    timezone,
    theme,
    accent,
    toggleTheme,
    updatePreferences,
    loadUserData,
    wipeAllData,
  } = useApp();

  const fileInputRef = useRef(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const prefs = profile?.preferences || {};
  const features = prefs.features || {};

  const toggleFeature = (key) => {
    updatePreferences({
      features: { ...features, [key]: features[key] === false },
    });
  };

  const handleExportJSON = async () => {
    if (!user) return;
    try {
      const data = await exportAllDataAsJSON(user.uid, profile);
      triggerDownload(`bloom-backup-${todayKey}.json`, JSON.stringify(data, null, 2));
      toast.success('JSON backup downloaded');
    } catch (err) {
      toast.error(err?.message || 'Export failed (check Firestore connection)');
    }
  };

  const handleExportCSV = () => {
    const csv = exportDaysAsCSV(daysMap, habits);
    triggerDownload(`bloom-habits-${todayKey}.csv`, csv, 'text/csv');
    toast.success('CSV exported');
  };

  const handleImportJSON = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await importDataFromJSON(user.uid, parsed);
      await loadUserData(user, 365);
      toast.success('Backup imported');
    } catch (err) {
      toast.error(err?.message || 'Import failed');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Appearance */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-sm font-semibold">Appearance & Accessibility</h2>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Theme</p>
            <p className="text-xs text-[var(--text-secondary)]">Warm light or calm dark mode</p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Accent colour</p>
            <p className="text-xs text-[var(--text-secondary)]">Personalize highlights</p>
          </div>
          <div className="flex items-center gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => updatePreferences({ accent: a.id })}
                aria-label={a.label}
                className={`w-7 h-7 rounded-full border-2 ${
                  accent === a.id ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: a.hex }}
              />
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between cursor-pointer">
          <div>
            <p className="text-sm font-medium">Reduce motion</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Disables wipes, page turns, and swipe animations
            </p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(prefs.reducedMotion)}
            onChange={(e) => updatePreferences({ reducedMotion: e.target.checked })}
            className="accent-[var(--accent)] w-4 h-4"
          />
        </label>
      </section>

      {/* Optional Features */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[var(--accent)]" />
          Show or Hide Optional Features
        </h2>
        {[
          { key: 'goals', label: 'Goals & Milestones' },
          { key: 'visionBoard', label: 'Vision Board' },
          { key: 'insights', label: 'Insights & Reviews' },
          { key: 'diary', label: 'Encrypted Diary' },
          { key: 'money', label: 'Money Tracker' },
          { key: 'knowledge', label: 'Knowledge Base' },
          { key: 'coding', label: 'Coding Practice' },
          { key: 'focusTimer', label: 'Focus (Pomodoro) Timer' },
        ].map((f) => (
          <label key={f.key} className="flex items-center justify-between text-sm cursor-pointer py-1">
            <span>{f.label}</span>
            <input
              type="checkbox"
              checked={features[f.key] !== false}
              onChange={() => toggleFeature(f.key)}
              className="accent-[var(--accent)] w-4 h-4"
            />
          </label>
        ))}

        {features.coding !== false && (
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              LeetCode Username (optional, for manual sync — no password needed)
            </label>
            <input
              type="text"
              value={prefs.leetcodeUsername || ''}
              onChange={(e) => updatePreferences({ leetcodeUsername: e.target.value.trim() })}
              placeholder="e.g. tourist"
              className="w-full sm:w-64 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm"
            />
          </div>
        )}
      </section>

      {/* Reminders */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Bell className="w-4 h-4 text-[var(--accent)]" />
          In-App Reminders
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(prefs.remindersEnabled)}
              onChange={(e) => updatePreferences({ remindersEnabled: e.target.checked })}
              className="accent-[var(--accent)] w-4 h-4"
            />
            Remind me while the app is open
          </label>
          <input
            type="time"
            value={prefs.reminderTime || '20:00'}
            onChange={(e) => updatePreferences({ reminderTime: e.target.value })}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm"
          />
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Start date: <strong>{profile?.startDate}</strong> • Local timezone:{' '}
          <strong>{timezone}</strong>
        </p>
      </section>

      {/* Data, Export, Import, Wipe */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-sm font-semibold">Data & Privacy</h2>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
          >
            <Upload className="w-3.5 h-3.5" /> Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleImportJSON}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              loadUserData(user, 365);
              toast.success('Loaded up to 365 days of history');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
          >
            <History className="w-3.5 h-3.5" /> Load 1-Year History
          </button>
          <button
            type="button"
            onClick={() => updatePreferences({ onboardingSeen: false })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
          >
            <HelpCircle className="w-3.5 h-3.5" /> Show Guide Again
          </button>
        </div>

        <div className="pt-3 border-t border-[var(--border-subtle)]">
          {!confirmWipe ? (
            <button
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-medium"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete all my data
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-rose-600 font-medium">
                Permanently erase all habits, goals, logs, and diary entries?
              </span>
              <button
                type="button"
                onClick={async () => {
                  await wipeAllData();
                  setConfirmWipe(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-medium"
              >
                Yes, delete everything
              </button>
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
