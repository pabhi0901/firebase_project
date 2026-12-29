import React, { useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Flame,
  Trophy,
  Calendar,
  CheckCircle2,
  Edit2,
  Plus,
  Link2,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../app/AppContext';
import {
  resolveGoalHealth,
  calculateGoalStreak,
  getRecentDateKeys,
} from '../../lib/dates';
import { NumberOdometer } from '../../components/effects/Effects';
import GoalModal from './GoalModal';

function ProgressRing({ pct, size = 96, stroke = 8, reducedMotion = false }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(100, Math.max(0, pct)) / 100) * circ;

  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth={stroke}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#ffffff"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        initial={reducedMotion ? false : { strokeDashoffset: circ }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: reducedMotion ? 0 : 0.7, ease: 'easeOut' }}
      />
    </svg>
  );
}

export default function GoalDetailPage() {
  const { goalId } = useParams();
  const navigate = useNavigate();
  const {
    profile,
    goals,
    habits,
    daysMap,
    todayKey,
    reducedMotion,
    upsertGoal,
    logGoalProgress,
  } = useApp();

  const [editOpen, setEditOpen] = useState(false);

  const goal = goals.find((g) => g.id === goalId);
  const startDateKey = profile?.startDate;
  const vacationMode = profile?.vacationMode;

  const yearlyGoals = useMemo(
    () => goals.filter((g) => g.period === 'yearly' && g.status === 'active'),
    [goals]
  );

  const linkedHabits = useMemo(
    () => habits.filter((h) => h.linkedGoalId === goalId && h.status !== 'archived'),
    [habits, goalId]
  );

  const childMonthlyGoals = useMemo(
    () => goals.filter((g) => g.parentGoalId === goalId),
    [goals, goalId]
  );

  const heatmapDays = useMemo(() => {
    const keys = getRecentDateKeys(todayKey, 84, startDateKey);
    return keys.map((k) => {
      const dayDoc = daysMap[k];
      const done = Boolean(dayDoc?.goalLogs?.[goalId]?.done);
      const isRest = Boolean(dayDoc?.isRestDay || dayDoc?.isVacation);
      return { date: k, done, isRest };
    });
  }, [todayKey, startDateKey, daysMap, goalId]);

  if (!goal) {
    return (
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-4">
        <p className="font-serif-display text-xl">Goal not found</p>
        <button
          type="button"
          onClick={() => navigate('/goals')}
          className="px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-semibold"
        >
          Back to Goals
        </button>
      </div>
    );
  }

  const health = resolveGoalHealth(goal, todayKey);
  const streak = calculateGoalStreak({
    goal,
    daysMap,
    todayKey,
    startDateKey,
    vacationMode,
  });

  const totalCheckIns = Object.values(daysMap).filter(
    (d) => d?.goalLogs?.[goal.id]?.done
  ).length;
  const checkedToday = Boolean(daysMap[todayKey]?.goalLogs?.[goal.id]?.done);

  const handleIncrement = async () => {
    const nextVal = (Number(goal.currentValue) || 0) + 1;
    const done = nextVal >= Number(goal.targetValue || 1);
    await logGoalProgress(goal, {
      currentValue: nextVal,
      status: done ? 'completed' : 'active',
      completedAt: done ? todayKey : null,
    });
  };

  const handleToggleMilestone = async (msId) => {
    const updatedMs = (goal.milestones || []).map((m) =>
      m.id === msId ? { ...m, done: !m.done } : m
    );
    const allDone = updatedMs.length > 0 && updatedMs.every((m) => m.done);
    await logGoalProgress(goal, {
      milestones: updatedMs,
      status: allDone ? 'completed' : 'active',
      completedAt: allDone ? todayKey : null,
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Top Nav Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/goals')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium hover:border-[var(--accent)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Goals
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium hover:border-[var(--accent)]"
          >
            <Edit2 className="w-3.5 h-3.5" />
            Edit
          </button>
          {goal.status === 'active' && (
            <button
              type="button"
              onClick={() =>
                logGoalProgress(goal, { status: 'completed', completedAt: todayKey })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3f9468] text-white text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mark Complete
            </button>
          )}
        </div>
      </div>

      {/* Hero Card */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#ea7b58] via-[#c97463] to-[#7c4d7e] text-white p-6 sm:p-8 shadow-xl">
        <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-white/15 blur-3xl" />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-semibold uppercase tracking-wider">
                {goal.period} Goal
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-black/20 text-[11px] font-medium">
                {health.status === 'on_track'
                  ? 'On track'
                  : health.status === 'behind'
                  ? 'Behind schedule'
                  : health.status === 'missed'
                  ? 'Past deadline'
                  : 'Completed'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-serif-display font-semibold break-words">
              {goal.title}
            </h1>

            {goal.whyMatters && (
              <p className="text-sm text-white/90 italic break-words max-w-2xl">
                “{goal.whyMatters}”
              </p>
            )}

            <p className="text-xs text-white/80 pt-1">
              Deadline: <strong>{goal.deadline || 'Open'}</strong> •{' '}
              {health.daysLeft >= 0
                ? `${health.daysLeft} days left`
                : `${Math.abs(health.daysLeft)} days overdue`}
            </p>
          </div>

          <div className="relative flex items-center justify-center self-start sm:self-center">
            <ProgressRing pct={health.progressPct} reducedMotion={reducedMotion} />
            <span className="absolute text-lg font-bold tabular-nums">{health.progressPct}%</span>
          </div>
        </div>
      </section>

      {/* Streak & Consistency Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--card-shadow)]">
          <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[#ea7b58]" /> Current Streak
          </p>
          <p className="text-2xl font-bold mt-1 text-[#ea7b58]">
            <NumberOdometer value={streak.current} suffix="d" reducedMotion={reducedMotion} />
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--card-shadow)]">
          <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-500" /> Best Streak
          </p>
          <p className="text-2xl font-bold mt-1">
            <NumberOdometer value={streak.best} suffix="d" reducedMotion={reducedMotion} />
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--card-shadow)]">
          <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#3f9468]" /> Active Days
          </p>
          <p className="text-2xl font-bold mt-1">
            <NumberOdometer value={totalCheckIns} reducedMotion={reducedMotion} />
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--card-shadow)] flex flex-col justify-between">
          <p className="text-xs text-[var(--text-secondary)]">Today’s Check-in</p>
          <button
            type="button"
            onClick={() => logGoalProgress(goal, {}, todayKey, !checkedToday)}
            className={`mt-1.5 py-1.5 px-3 rounded-xl text-xs font-semibold transition-colors ${
              checkedToday
                ? 'bg-[#3f9468] text-white'
                : 'bg-[var(--accent-soft)] text-[var(--accent)]'
            }`}
          >
            {checkedToday ? 'Checked in ✓' : 'Check in today'}
          </button>
        </div>
      </div>

      {/* Progress & Milestones */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-serif-display font-medium">Progress</h2>
          {goal.progressType === 'numeric' && (
            <button
              type="button"
              onClick={handleIncrement}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />1 {goal.unit}
            </button>
          )}
        </div>

        {goal.progressType === 'numeric' ? (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="font-semibold tabular-nums">
                {goal.currentValue || 0} / {goal.targetValue} {goal.unit}
              </span>
              <span className="text-[var(--text-secondary)] tabular-nums">{health.progressPct}%</span>
            </div>
            <div className="h-3 rounded-full bg-[var(--bg-muted)] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ea7b58] to-[#9e6ca1] transition-all"
                style={{ width: `${health.progressPct}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {(goal.milestones || []).length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No milestones added yet.</p>
            ) : (
              goal.milestones.map((m) => (
                <label
                  key={m.id}
                  className="flex items-center gap-3 p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={m.done}
                    onChange={() => handleToggleMilestone(m.id)}
                    className="accent-[var(--accent)] w-4 h-4"
                  />
                  <span className={`text-sm ${m.done ? 'line-through text-[var(--text-secondary)]' : ''}`}>
                    {m.title}
                  </span>
                </label>
              ))
            )}
          </div>
        )}
      </section>

      {/* 12-Week Goal Consistency Heatmap */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#ea7b58]" />
          12-Week Goal Consistency
        </h2>
        <div className="grid grid-cols-12 sm:grid-cols-21 gap-1.5">
          {heatmapDays.map((d) => (
            <div
              key={d.date}
              title={`${d.date}: ${d.done ? 'Worked on goal' : d.isRest ? 'Rest day' : 'No check-in'}`}
              className={`h-4 rounded-xs ${
                d.done
                  ? 'bg-[#ea7b58]'
                  : d.isRest
                  ? 'bg-emerald-500/25'
                  : 'bg-[var(--bg-muted)]'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Linked Habits or Monthly Child Goals */}
      {(linkedHabits.length > 0 || childMonthlyGoals.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {linkedHabits.length > 0 && (
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#ea7b58]" />
                Linked Habits
              </h3>
              {linkedHabits.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] text-xs font-medium"
                >
                  {h.title}
                </div>
              ))}
            </section>
          )}

          {childMonthlyGoals.length > 0 && (
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold">Monthly Breakdown</h3>
              {childMonthlyGoals.map((cg) => {
                const cgHealth = resolveGoalHealth(cg, todayKey);
                return (
                  <Link
                    key={cg.id}
                    to={`/goals/${cg.id}`}
                    className="block p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs"
                  >
                    <div className="flex justify-between font-medium">
                      <span>{cg.title}</span>
                      <span>{cgHealth.progressPct}%</span>
                    </div>
                  </Link>
                );
              })}
            </section>
          )}
        </div>
      )}

      {editOpen && (
        <GoalModal
          initialGoal={goal}
          yearlyGoals={yearlyGoals}
          todayKey={todayKey}
          onSave={upsertGoal}
          onClose={() => setEditOpen(false)}
        />
      )}
    </div>
  );
}
