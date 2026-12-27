import React, { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { getPeriodBounds } from '../../lib/dates';

export default function GoalModal({
  initialGoal = null,
  yearlyGoals = [],
  todayKey,
  onSave,
  onClose,
}) {
  const [title, setTitle] = useState(initialGoal?.title || '');
  const [whyMatters, setWhyMatters] = useState(initialGoal?.whyMatters || '');
  const [period, setPeriod] = useState(initialGoal?.period || 'monthly');
  const [deadline, setDeadline] = useState(
    initialGoal?.deadline || getPeriodBounds(initialGoal?.period || 'monthly', todayKey).end
  );
  const [progressType, setProgressType] = useState(initialGoal?.progressType || 'numeric');
  const [currentValue, setCurrentValue] = useState(initialGoal?.currentValue ?? 0);
  const [targetValue, setTargetValue] = useState(initialGoal?.targetValue ?? 10);
  const [unit, setUnit] = useState(initialGoal?.unit || '');
  const [milestones, setMilestones] = useState(initialGoal?.milestones || []);
  const [newMilestone, setNewMilestone] = useState('');
  const [parentGoalId, setParentGoalId] = useState(initialGoal?.parentGoalId || '');

  const handlePeriodChange = (nextPeriod) => {
    setPeriod(nextPeriod);
    if (!initialGoal) {
      setDeadline(getPeriodBounds(nextPeriod, todayKey).end);
    }
  };

  const addMilestone = () => {
    if (!newMilestone.trim()) return;
    setMilestones((prev) => [
      ...prev,
      { id: `ms_${crypto.randomUUID().slice(0, 6)}`, title: newMilestone.trim(), done: false },
    ]);
    setNewMilestone('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const bounds = getPeriodBounds(period, todayKey);
    onSave({
      id: initialGoal?.id || `goal_${crypto.randomUUID().slice(0, 8)}`,
      title: title.trim(),
      whyMatters: whyMatters.trim(),
      period,
      periodKey: bounds.key,
      deadline,
      progressType,
      currentValue: Number(currentValue) || 0,
      targetValue: Math.max(1, Number(targetValue) || 1),
      unit: unit.trim(),
      milestones,
      parentGoalId: period === 'monthly' && parentGoalId ? parentGoalId : null,
      status: initialGoal?.status || 'active',
      createdAt: initialGoal?.createdAt || todayKey,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={initialGoal ? 'Edit goal' : 'New goal'}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-serif-display font-semibold">
            {initialGoal ? 'Edit Goal' : 'New Goal'}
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
              Goal title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Run 100 km, Finish Spanish A2"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Why this matters
            </label>
            <textarea
              rows={2}
              value={whyMatters}
              onChange={(e) => setWhyMatters(e.target.value)}
              placeholder="Your deeper reason for pursuing this..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Timeframe
              </label>
              <select
                value={period}
                onChange={(e) => handlePeriodChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Deadline
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
            </div>
          </div>

          {period === 'monthly' && yearlyGoals.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Part of Yearly Goal (optional)
              </label>
              <select
                value={parentGoalId}
                onChange={(e) => setParentGoalId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                <option value="">Standalone monthly goal</option>
                {yearlyGoals.map((yg) => (
                  <option key={yg.id} value={yg.id}>
                    {yg.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Progress tracking
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setProgressType('numeric')}
                className={`flex-1 py-2 rounded-xl border text-xs font-medium ${
                  progressType === 'numeric'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-transparent'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                Numeric
              </button>
              <button
                type="button"
                onClick={() => setProgressType('milestone')}
                className={`flex-1 py-2 rounded-xl border text-xs font-medium ${
                  progressType === 'milestone'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-transparent'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                Milestones
              </button>
            </div>
          </div>

          {progressType === 'numeric' ? (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Current</label>
                <input
                  type="number"
                  value={currentValue}
                  onChange={(e) => setCurrentValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Target</label>
                <input
                  type="number"
                  min={1}
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Unit</label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="km, books"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newMilestone}
                  onChange={(e) => setNewMilestone(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addMilestone();
                    }
                  }}
                  placeholder="Add milestone..."
                  className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                />
                <button
                  type="button"
                  onClick={addMilestone}
                  className="px-3 py-2 rounded-xl bg-[var(--bg-muted)]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1.5">
                {milestones.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-xs px-2 py-1 rounded-lg bg-[var(--bg-muted)]/60">
                    <span>{m.title}</span>
                    <button
                      type="button"
                      onClick={() => setMilestones((prev) => prev.filter((x) => x.id !== m.id))}
                      className="text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[var(--border-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-medium"
            >
              Save Goal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
