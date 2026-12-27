import React, { useState } from 'react';
import { X } from 'lucide-react';
import { HABIT_COLORS, WEEKDAY_LABELS } from './habitTemplates';

export default function HabitModal({
  initialHabit = null,
  habits = [],
  goals = [],
  onSave,
  onClose,
}) {
  const [title, setTitle] = useState(initialHabit?.title || '');
  const [type, setType] = useState(initialHabit?.type || 'boolean');
  const [targetValue, setTargetValue] = useState(initialHabit?.targetValue || 1);
  const [unit, setUnit] = useState(initialHabit?.unit || '');
  const [scheduleKind, setScheduleKind] = useState(initialHabit?.schedule?.kind || 'daily');
  const [weekdays, setWeekdays] = useState(initialHabit?.schedule?.weekdays || [1, 2, 3, 4, 5]);
  const [periodCount, setPeriodCount] = useState(initialHabit?.schedule?.count || 3);
  const [routine, setRoutine] = useState(initialHabit?.routine || 'morning');
  const [stackAfterHabitId, setStackAfterHabitId] = useState(
    initialHabit?.stackAfterHabitId || ''
  );
  const [category, setCategory] = useState(initialHabit?.category || 'General');
  const [color, setColor] = useState(initialHabit?.color || 'terracotta');
  const [minimumVersion, setMinimumVersion] = useState(initialHabit?.minimumVersion || '');
  const [notes, setNotes] = useState(initialHabit?.notes || '');
  const [linkedGoalId, setLinkedGoalId] = useState(initialHabit?.linkedGoalId || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const schedule = { kind: scheduleKind };
    if (scheduleKind === 'weekdays') schedule.weekdays = weekdays;
    if (scheduleKind === 'weekly_count' || scheduleKind === 'monthly_count') {
      schedule.count = Math.max(1, Number(periodCount) || 1);
    }

    onSave({
      id: initialHabit?.id || `hab_${crypto.randomUUID().slice(0, 8)}`,
      title: title.trim(),
      type,
      targetValue: type === 'boolean' || type === 'avoid' ? 1 : Math.max(1, Number(targetValue) || 1),
      unit: type === 'timer' ? unit || 'min' : unit.trim(),
      schedule,
      routine,
      stackAfterHabitId: stackAfterHabitId || null,
      category: category.trim() || 'General',
      color,
      minimumVersion: minimumVersion.trim(),
      notes: notes.trim(),
      linkedGoalId: linkedGoalId || null,
      status: initialHabit?.status || 'active',
      createdAt: initialHabit?.createdAt,
      order: initialHabit?.order,
    });
    onClose();
  };

  const toggleWeekday = (dayId) => {
    setWeekdays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={initialHabit ? 'Edit habit' : 'New habit'}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-serif-display font-semibold">
            {initialHabit ? 'Edit Habit' : 'New Habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-full hover:bg-[var(--bg-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Habit name
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Morning walk, Drink water, No sugar"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Type
              </label>
              <select
                value={type}
                onChange={(e) => {
                  const val = e.target.value;
                  setType(val);
                  if (val === 'count') {
                    setTargetValue(8);
                    setUnit('glasses');
                  } else if (val === 'timer') {
                    setTargetValue(30);
                    setUnit('min');
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                <option value="boolean">Yes / No</option>
                <option value="count">Count (e.g. 8 glasses)</option>
                <option value="timer">Timer (e.g. 30 min)</option>
                <option value="avoid">Avoid (e.g. no junk food)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Routine
              </label>
              <select
                value={routine}
                onChange={(e) => setRoutine(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="evening">Evening</option>
                <option value="anytime">Anytime</option>
              </select>
            </div>
          </div>

          {(type === 'count' || type === 'timer') && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Target
                </label>
                <input
                  type="number"
                  min={1}
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Unit
                </label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder={type === 'timer' ? 'min' : 'glasses / pages'}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Schedule
            </label>
            <select
              value={scheduleKind}
              onChange={(e) => setScheduleKind(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            >
              <option value="daily">Every day</option>
              <option value="weekdays">Chosen weekdays</option>
              <option value="weekly_count">X times per week</option>
              <option value="monthly_count">X times per month</option>
            </select>

            {scheduleKind === 'weekdays' && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {WEEKDAY_LABELS.map((d) => {
                  const active = weekdays.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleWeekday(d.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-transparent'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>
            )}

            {(scheduleKind === 'weekly_count' || scheduleKind === 'monthly_count') && (
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="number"
                  min={1}
                  max={scheduleKind === 'weekly_count' ? 7 : 31}
                  value={periodCount}
                  onChange={(e) => setPeriodCount(e.target.value)}
                  className="w-20 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                />
                <span className="text-xs text-[var(--text-secondary)]">
                  times per {scheduleKind === 'weekly_count' ? 'week' : 'month'}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Minimum version (optional)
              </label>
              <input
                type="text"
                value={minimumVersion}
                onChange={(e) => setMinimumVersion(e.target.value)}
                placeholder="e.g. Just 2 minutes"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Health, Study, Mind..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Habit stack (after)
              </label>
              <select
                value={stackAfterHabitId}
                onChange={(e) => setStackAfterHabitId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                <option value="">None</option>
                {habits
                  .filter((h) => h.id !== initialHabit?.id)
                  .map((h) => (
                    <option key={h.id} value={h.id}>
                      After: {h.title}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Link to Goal (optional)
              </label>
              <select
                value={linkedGoalId}
                onChange={(e) => setLinkedGoalId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                <option value="">None</option>
                {goals
                  .filter((g) => g.status === 'active' && g.progressType === 'numeric')
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Colour
            </label>
            <div className="flex items-center gap-2">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  aria-label={c.label}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${
                    color === c.id ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Cue, context, or why it helps..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-sm font-medium"
            >
              Save Habit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
