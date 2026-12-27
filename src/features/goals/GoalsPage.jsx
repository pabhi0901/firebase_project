import React, { useState, useMemo } from 'react';
import {
  Plus,
  Target,
  Archive,
  Image as ImageIcon,
  CheckCircle2,
  Split,
  Trash2,
  Edit2,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { resolveGoalHealth } from '../../lib/dates';
import GoalModal from './GoalModal';
import { CarouselDepth } from '../../components/effects/Effects';

export default function GoalsPage() {
  const {
    profile,
    goals,
    vision,
    todayKey,
    reducedMotion,
    upsertGoal,
    removeGoal,
    upsertVision,
    removeVision,
  } = useApp();

  const [tab, setTab] = useState('active'); // active | vision | archive
  const [periodFilter, setPeriodFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);

  // Vision board form
  const [vTitle, setVTitle] = useState('');
  const [vCaption, setVCaption] = useState('');
  const [vImage, setVImage] = useState('');

  const showVision = profile?.preferences?.features?.visionBoard !== false;

  const activeGoals = useMemo(
    () =>
      goals.filter(
        (g) =>
          g.status === 'active' &&
          (periodFilter === 'all' || g.period === periodFilter)
      ),
    [goals, periodFilter]
  );

  const archivedGoals = useMemo(
    () => goals.filter((g) => g.status === 'completed' || g.status === 'archived'),
    [goals]
  );

  const yearlyGoals = useMemo(
    () => goals.filter((g) => g.period === 'yearly' && g.status === 'active'),
    [goals]
  );

  const handleToggleMilestone = async (goal, msId) => {
    const updatedMs = (goal.milestones || []).map((m) =>
      m.id === msId ? { ...m, done: !m.done } : m
    );
    const allDone = updatedMs.length > 0 && updatedMs.every((m) => m.done);
    await upsertGoal({
      ...goal,
      milestones: updatedMs,
      status: allDone ? 'completed' : 'active',
      completedAt: allDone ? todayKey : null,
    });
  };

  const handleIncrementNumeric = async (goal, delta) => {
    const nextVal = Math.max(0, (Number(goal.currentValue) || 0) + delta);
    const done = nextVal >= Number(goal.targetValue || 1);
    await upsertGoal({
      ...goal,
      currentValue: nextVal,
      status: done ? 'completed' : 'active',
      completedAt: done ? todayKey : null,
    });
  };

  const handleSplitYearlyToMonthly = (yearlyGoal) => {
    setEditingGoal({
      title: `${yearlyGoal.title} — This Month`,
      whyMatters: yearlyGoal.whyMatters,
      period: 'monthly',
      progressType: 'numeric',
      currentValue: 0,
      targetValue: Math.max(1, Math.ceil((yearlyGoal.targetValue || 12) / 12)),
      unit: yearlyGoal.unit || '',
      parentGoalId: yearlyGoal.id,
    });
    setModalOpen(true);
  };

  const handleAddVision = async (e) => {
    e.preventDefault();
    if (!vTitle.trim()) return;
    await upsertVision({
      id: `vis_${crypto.randomUUID().slice(0, 8)}`,
      title: vTitle.trim(),
      caption: vCaption.trim(),
      imageUrl: vImage.trim(),
      order: vision.length,
    });
    setVTitle('');
    setVCaption('');
    setVImage('');
  };

  const renderGoalCard = (goal) => {
    const health = resolveGoalHealth(goal, todayKey);
    const badgeColor =
      health.status === 'on_track'
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
        : health.status === 'behind'
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
        : health.status === 'missed'
        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
        : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]';

    return (
      <div
        key={goal.id}
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4 h-full"
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--accent)]">
                {goal.period}
              </span>
              <h3 className="font-serif-display font-semibold text-base leading-snug">
                {goal.title}
              </h3>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${badgeColor}`}>
              {health.status === 'on_track'
                ? 'On track'
                : health.status === 'behind'
                ? 'Behind'
                : health.status === 'missed'
                ? 'Past deadline'
                : 'Done'}
            </span>
          </div>

          {goal.whyMatters && (
            <p className="text-xs italic text-[var(--text-secondary)]">
              “{goal.whyMatters}”
            </p>
          )}

          {/* Progress Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-[var(--text-secondary)]">
              <span>{health.progressPct}%</span>
              <span>
                {health.daysLeft >= 0
                  ? `${health.daysLeft}d left`
                  : `${Math.abs(health.daysLeft)}d overdue`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all"
                style={{ width: `${health.progressPct}%` }}
              />
            </div>
          </div>

          {goal.progressType === 'numeric' ? (
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs tabular-nums">
                {goal.currentValue || 0} / {goal.targetValue} {goal.unit}
              </span>
              {goal.status === 'active' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleIncrementNumeric(goal, 1);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium"
                >
                  +1 {goal.unit}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-1 pt-1">
              {(goal.milestones || []).map((m) => (
                <label
                  key={m.id}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-2 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={m.done}
                    onChange={() => handleToggleMilestone(goal, m.id)}
                    className="accent-[var(--accent)]"
                  />
                  <span className={m.done ? 'line-through text-[var(--text-secondary)]' : ''}>
                    {m.title}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs">
          <div className="flex items-center gap-2">
            {goal.period === 'yearly' && goal.status === 'active' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSplitYearlyToMonthly(goal);
                }}
                className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
              >
                <Split className="w-3.5 h-3.5" />
                Split to monthly
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {goal.status === 'active' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  upsertGoal({ ...goal, status: 'completed', completedAt: todayKey });
                }}
                title="Mark completed"
                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-500/10"
              >
                <CheckCircle2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditingGoal(goal);
                setModalOpen(true);
              }}
              aria-label="Edit goal"
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeGoal(goal.id);
              }}
              aria-label="Delete goal"
              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-full bg-[var(--bg-muted)]">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
              tab === 'active' ? 'bg-[var(--bg-surface)] shadow-xs' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Target className="w-3.5 h-3.5" /> Active
          </button>
          {showVision && (
            <button
              type="button"
              onClick={() => setTab('vision')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                tab === 'vision' ? 'bg-[var(--bg-surface)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" /> Vision Board
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('archive')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
              tab === 'archive' ? 'bg-[var(--bg-surface)] shadow-xs' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Archive className="w-3.5 h-3.5" /> Archive ({archivedGoals.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingGoal(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)]"
        >
          <Plus className="w-3.5 h-3.5" /> New Goal
        </button>
      </div>

      {tab === 'active' && (
        <div className="space-y-6">
          <div className="flex gap-2">
            {['all', 'weekly', 'monthly', 'yearly'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriodFilter(p)}
                className={`px-3 py-1 rounded-full text-xs capitalize border ${
                  periodFilter === p
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-transparent font-medium'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {activeGoals.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] p-10 text-center space-y-2">
              <p className="font-serif-display text-lg">No active goals here yet</p>
              <p className="text-sm text-[var(--text-secondary)]">
                Set a weekly, monthly, or yearly goal and attach a “why this matters” note.
              </p>
            </div>
          ) : (
            <CarouselDepth
              items={activeGoals}
              renderItem={(g) => renderGoalCard(g)}
              reducedMotion={reducedMotion}
            />
          )}
        </div>
      )}

      {tab === 'vision' && showVision && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddVision}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm"
          >
            <input
              type="text"
              required
              value={vTitle}
              onChange={(e) => setVTitle(e.target.value)}
              placeholder="Vision title or affirmation"
              className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
            <input
              type="text"
              value={vCaption}
              onChange={(e) => setVCaption(e.target.value)}
              placeholder="Short caption (optional)"
              className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
            <input
              type="url"
              value={vImage}
              onChange={(e) => setVImage(e.target.value)}
              placeholder="Image URL (optional)"
              className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-medium"
            >
              Pin to Board
            </button>
          </form>

          {vision.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] p-10 text-center text-sm text-[var(--text-secondary)]">
              Pin inspiring images, places, or affirmations to your Vision Board.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {vision.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col"
                >
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-44 object-cover"
                    />
                  )}
                  <div className="p-4 flex-1 flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-serif-display font-semibold">{item.title}</h3>
                      {item.caption && (
                        <p className="text-xs text-[var(--text-secondary)] mt-1">{item.caption}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeVision(item.id)}
                      aria-label="Remove vision card"
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'archive' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {archivedGoals.length === 0 ? (
            <div className="col-span-full rounded-3xl border border-dashed border-[var(--border-subtle)] p-10 text-center text-sm text-[var(--text-secondary)]">
              Completed goals will be celebrated and archived here.
            </div>
          ) : (
            archivedGoals.map((g) => renderGoalCard(g))
          )}
        </div>
      )}

      {modalOpen && (
        <GoalModal
          initialGoal={editingGoal}
          yearlyGoals={yearlyGoals}
          todayKey={todayKey}
          onSave={upsertGoal}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
