import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../app/AppContext';
import { toast } from 'sonner';
import CustomSelect from './CustomSelect';

export default function QuickAddModal() {
  const {
    quickAddOpen,
    setQuickAddOpen,
    todayKey,
    selectedDate,
    ensureDayLoaded,
    daysMap,
    upsertHabit,
    saveTargets,
  } = useApp();

  const [kind, setKind] = useState('habit'); // habit | target
  const [title, setTitle] = useState('');
  const [routine, setRoutine] = useState('morning');
  const [targetDate, setTargetDate] = useState(todayKey);

  useEffect(() => {
    if (quickAddOpen) {
      setTargetDate(selectedDate && selectedDate >= todayKey ? selectedDate : todayKey);
    }
  }, [quickAddOpen, selectedDate, todayKey]);

  useEffect(() => {
    if (quickAddOpen && kind === 'target' && targetDate && targetDate !== todayKey) {
      ensureDayLoaded(targetDate);
    }
  }, [quickAddOpen, kind, targetDate, todayKey, ensureDayLoaded]);

  if (!quickAddOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (kind === 'habit') {
      await upsertHabit({
        id: `hab_${crypto.randomUUID().slice(0, 8)}`,
        title: title.trim(),
        type: 'boolean',
        targetValue: 1,
        unit: '',
        schedule: { kind: 'daily' },
        routine,
        category: 'General',
        color: 'terracotta',
        status: 'active',
        createdAt: todayKey,
      });
    } else {
      const dateToUse = targetDate >= todayKey ? targetDate : todayKey;
      const targets = daysMap[dateToUse]?.targets || [];
      await saveTargets(dateToUse, [
        ...targets,
        {
          id: `tgt_${crypto.randomUUID().slice(0, 8)}`,
          title: title.trim(),
          completed: false,
          subtasks: [],
        },
      ]);
      toast.success(`Target added for ${dateToUse === todayKey ? 'today' : dateToUse}`);
    }

    setTitle('');
    setQuickAddOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick add"
    >
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-serif-display font-semibold">Quick Add</h2>
          <button
            type="button"
            onClick={() => setQuickAddOpen(false)}
            aria-label="Close"
            className="p-1.5 rounded-full hover:bg-[var(--bg-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setKind('habit')}
            className={`flex-1 py-1.5 rounded-xl text-xs font-medium ${
              kind === 'habit'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
            }`}
          >
            Daily Habit
          </button>
          <button
            type="button"
            onClick={() => setKind('target')}
            className={`flex-1 py-1.5 rounded-xl text-xs font-medium ${
              kind === 'target'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
            }`}
          >
            Today’s Target
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <input
            autoFocus
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === 'habit' ? 'e.g. 10 min stretching' : 'e.g. Finish project outline'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
          />
          {kind === 'habit' ? (
            <CustomSelect
              ariaLabel="Routine"
              value={routine}
              onChange={setRoutine}
              options={[
                { value: 'morning', label: 'Morning' },
                { value: 'afternoon', label: 'Afternoon' },
                { value: 'evening', label: 'Evening' },
                { value: 'anytime', label: 'Anytime' },
              ]}
            />
          ) : (
            <label className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs text-[var(--text-secondary)]">
              <span>Date</span>
              <input
                type="date"
                value={targetDate}
                min={todayKey}
                onChange={(e) => e.target.value && setTargetDate(e.target.value)}
                className="bg-transparent text-[var(--text-primary)] font-medium focus:outline-none"
              />
            </label>
          )}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-medium"
          >
            Add
          </button>
        </form>
      </div>
    </div>
  );
}
