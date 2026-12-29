import React, { useState, useEffect, useMemo } from 'react';
import { Sparkles, Check, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { parseDateKey } from '../../lib/dates';

export default function OneLineView({
  oneLines = [],
  decryptedOneLines = {},
  todayKey,
  passphrase,
  onSaveOneLine,
}) {
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setText(decryptedOneLines[selectedDate]?.line || '');
  }, [selectedDate, decryptedOneLines]);

  const pastYears = useMemo(() => {
    const mmdd = selectedDate.slice(5);
    return oneLines
      .filter((d) => d.monthDay === mmdd && d.date !== selectedDate && decryptedOneLines[d.date])
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [oneLines, selectedDate, decryptedOneLines]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!text.trim() || !passphrase) return;
    setSaving(true);
    try {
      await onSaveOneLine(selectedDate, { line: text.trim() }, passphrase);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSave}
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-serif-display font-semibold">One Line a Day</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {format(parseDateKey(selectedDate), 'EEEE, MMMM d, yyyy')}
            </p>
          </div>
          <input
            type="date"
            value={selectedDate}
            max={todayKey}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            maxLength={200}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Capture today in one honest sentence..."
            className="flex-1 px-4 py-3 rounded-2xl border border-[var(--border-subtle)] diary-paper font-handwriting text-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={saving || !text.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-2xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Line'}
          </button>
        </div>
      </form>

      {/* Same date from past years */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
          Same Date in Past Years ({selectedDate.slice(5)})
        </h3>
        {pastYears.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No one-line entries from previous years on this date yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {pastYears.map((item) => (
              <div
                key={item.date}
                className="p-3.5 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] space-y-1"
              >
                <span className="text-[11px] font-semibold text-[var(--accent)] flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> {item.date.slice(0, 4)}
                </span>
                <p className="font-handwriting text-lg">{decryptedOneLines[item.date]?.line}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
