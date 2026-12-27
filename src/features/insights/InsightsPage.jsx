import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Award, Flame, TrendingUp, Calendar, Clock, Smile } from 'lucide-react';
import { format } from 'date-fns';
import { useApp } from '../../app/AppContext';
import {
  calculateHabitStreak,
  getRecentDateKeys,
  parseDateKey,
  resolveHabitDayStatus,
  getPeriodBounds,
} from '../../lib/dates';
import { NumberOdometer } from '../../components/effects/Effects';

const BADGE_DEFS = [
  { id: 'first_step', title: 'First Step', desc: 'Complete your first habit', threshold: 1 },
  { id: 'steady_week', title: 'Steady Rhythm', desc: 'Reach a 7-day streak', streakReq: 7 },
  { id: 'habit_25', title: 'Momentum', desc: '25 total completions', threshold: 25 },
  { id: 'habit_100', title: 'Centurion', desc: '100 total completions', threshold: 100 },
  { id: 'goal_finisher', title: 'Goal Finisher', desc: 'Complete a goal', goalReq: 1 },
];

export default function InsightsPage() {
  const { profile, habits, daysMap, goals, todayKey, reducedMotion } = useApp();
  const [trendRange, setTrendRange] = useState('weekly'); // weekly | monthly | yearly
  const [reviewTab, setReviewTab] = useState('weekly'); // weekly | monthly | yearly

  const startDateKey = profile?.startDate;
  const vacationMode = profile?.vacationMode;
  const activeHabits = useMemo(() => habits.filter((h) => h.status !== 'archived'), [habits]);

  // Overall stats & streaks
  const stats = useMemo(() => {
    let totalDone = 0;
    let totalScheduled = 0;
    let bestStreakOverall = 0;
    let currentStreakMax = 0;

    const recent30 = getRecentDateKeys(todayKey, 30, startDateKey);

    for (const h of activeHabits) {
      const s = calculateHabitStreak({
        habit: h,
        daysMap,
        todayKey,
        startDateKey,
        vacationMode,
      });
      if (s.best > bestStreakOverall) bestStreakOverall = s.best;
      if (s.current > currentStreakMax) currentStreakMax = s.current;
    }

    for (const dKey of recent30) {
      const dayDoc = daysMap[dKey];
      for (const h of activeHabits) {
        const res = resolveHabitDayStatus({
          habit: h,
          dateKey: dKey,
          todayKey,
          startDateKey,
          dayDoc,
          daysMap,
          vacationMode,
        });
        if (res.state === 'done' || res.state === 'done_late') {
          totalDone += 1;
          totalScheduled += 1;
        } else if (res.state === 'missed' || res.state === 'pending' || res.state === 'in_progress') {
          totalScheduled += 1;
        }
      }
    }

    // Also count all-time completions in loaded daysMap
    let allTimeCompletions = 0;
    for (const dayDoc of Object.values(daysMap)) {
      for (const log of Object.values(dayDoc?.habitLogs || {})) {
        if (log.status === 'done' || log.status === 'done_late') allTimeCompletions += 1;
      }
    }

    const rate = totalScheduled > 0 ? Math.round((totalDone / totalScheduled) * 100) : 0;
    const level = Math.floor(allTimeCompletions / 15) + 1;
    const nextLevelAt = level * 15;

    return {
      rate,
      currentStreakMax,
      bestStreakOverall,
      allTimeCompletions,
      level,
      nextLevelAt,
    };
  }, [activeHabits, daysMap, todayKey, startDateKey, vacationMode]);

  // Heatmap (last 84 days = 12 weeks)
  const heatmapDays = useMemo(() => {
    const keys = getRecentDateKeys(todayKey, 84, startDateKey);
    return keys.map((k) => {
      const dayDoc = daysMap[k];
      let done = 0;
      for (const log of Object.values(dayDoc?.habitLogs || {})) {
        if (log.status === 'done' || log.status === 'done_late') done += 1;
      }
      const ratio = activeHabits.length > 0 ? done / activeHabits.length : 0;
      return { date: k, done, ratio };
    });
  }, [todayKey, startDateKey, daysMap, activeHabits.length]);

  // Trend chart data
  const trendData = useMemo(() => {
    const count = trendRange === 'weekly' ? 7 : trendRange === 'monthly' ? 30 : 90;
    const keys = getRecentDateKeys(todayKey, count, startDateKey);
    return keys.map((k) => {
      const dayDoc = daysMap[k];
      let done = 0;
      for (const log of Object.values(dayDoc?.habitLogs || {})) {
        if (log.status === 'done' || log.status === 'done_late') done += 1;
      }
      const pct = activeHabits.length > 0 ? Math.round((done / activeHabits.length) * 100) : 0;
      return {
        label: format(parseDateKey(k), trendRange === 'weekly' ? 'EEE' : 'MMM d'),
        completion: pct,
        mood: dayDoc?.mood ? dayDoc.mood * 20 : null,
      };
    });
  }, [trendRange, todayKey, startDateKey, daysMap, activeHabits.length]);

  // Best & weakest weekdays + routine times
  const patterns = useMemo(() => {
    const weekdayTotals = Array.from({ length: 7 }, (_, i) => ({
      day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i],
      done: 0,
      total: 0,
    }));
    const routineTotals = {
      morning: { label: 'Morning', done: 0, total: 0 },
      afternoon: { label: 'Afternoon', done: 0, total: 0 },
      evening: { label: 'Evening', done: 0, total: 0 },
    };

    const keys = getRecentDateKeys(todayKey, 30, startDateKey);
    for (const k of keys) {
      const wd = parseDateKey(k).getDay();
      const dayDoc = daysMap[k];
      for (const h of activeHabits) {
        const res = resolveHabitDayStatus({
          habit: h,
          dateKey: k,
          todayKey,
          startDateKey,
          dayDoc,
          daysMap,
          vacationMode,
        });
        const rKey = h.routine;
        if (res.state === 'done' || res.state === 'done_late') {
          weekdayTotals[wd].done += 1;
          weekdayTotals[wd].total += 1;
          if (routineTotals[rKey]) {
            routineTotals[rKey].done += 1;
            routineTotals[rKey].total += 1;
          }
        } else if (res.state === 'missed') {
          weekdayTotals[wd].total += 1;
          if (routineTotals[rKey]) routineTotals[rKey].total += 1;
        }
      }
    }

    const scoredWeekdays = weekdayTotals
      .filter((w) => w.total > 0)
      .map((w) => ({ ...w, pct: Math.round((w.done / w.total) * 100) }))
      .sort((a, b) => b.pct - a.pct);

    const scoredRoutines = Object.values(routineTotals)
      .filter((r) => r.total > 0)
      .map((r) => ({ ...r, pct: Math.round((r.done / r.total) * 100) }))
      .sort((a, b) => b.pct - a.pct);

    return {
      bestWeekday: scoredWeekdays[0] || null,
      weakestWeekday: scoredWeekdays[scoredWeekdays.length - 1] || null,
      bestRoutine: scoredRoutines[0] || null,
      weakestRoutine: scoredRoutines[scoredRoutines.length - 1] || null,
    };
  }, [todayKey, startDateKey, daysMap, activeHabits, vacationMode]);

  // Mood vs completion pattern
  const moodPattern = useMemo(() => {
    const groups = { highMood: { sum: 0, n: 0 }, lowMood: { sum: 0, n: 0 } };
    for (const dayDoc of Object.values(daysMap)) {
      if (!dayDoc?.mood || activeHabits.length === 0) continue;
      let done = 0;
      for (const log of Object.values(dayDoc.habitLogs || {})) {
        if (log.status === 'done' || log.status === 'done_late') done += 1;
      }
      const pct = (done / activeHabits.length) * 100;
      if (dayDoc.mood >= 4) {
        groups.highMood.sum += pct;
        groups.highMood.n += 1;
      } else if (dayDoc.mood <= 2) {
        groups.lowMood.sum += pct;
        groups.lowMood.n += 1;
      }
    }
    return {
      highAvg: groups.highMood.n ? Math.round(groups.highMood.sum / groups.highMood.n) : null,
      lowAvg: groups.lowMood.n ? Math.round(groups.lowMood.sum / groups.lowMood.n) : null,
    };
  }, [daysMap, activeHabits.length]);

  // Period review summary
  const reviewSummary = useMemo(() => {
    const bounds = getPeriodBounds(reviewTab, todayKey);
    let completions = 0;
    let restDays = 0;
    let targetsDone = 0;

    for (const [k, dayDoc] of Object.entries(daysMap)) {
      if (k >= bounds.start && k <= bounds.end) {
        if (dayDoc.isRestDay) restDays += 1;
        for (const log of Object.values(dayDoc.habitLogs || {})) {
          if (log.status === 'done' || log.status === 'done_late') completions += 1;
        }
        targetsDone += (dayDoc.targets || []).filter((t) => t.completed).length;
      }
    }
    return { bounds, completions, restDays, targetsDone };
  }, [reviewTab, todayKey, daysMap]);

  const completedGoalsCount = goals.filter((g) => g.status === 'completed').length;

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">30-day Completion</p>
          <p className="text-2xl font-semibold mt-1">
            <NumberOdometer value={stats.rate} suffix="%" reducedMotion={reducedMotion} />
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Current Top Streak</p>
          <p className="text-2xl font-semibold mt-1 text-[var(--accent)]">
            <NumberOdometer value={stats.currentStreakMax} suffix="d" reducedMotion={reducedMotion} />
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Best Streak Ever</p>
          <p className="text-2xl font-semibold mt-1">
            <NumberOdometer value={stats.bestStreakOverall} suffix="d" reducedMotion={reducedMotion} />
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Gentle Level</p>
          <p className="text-2xl font-semibold mt-1">
            Lv. <NumberOdometer value={stats.level} reducedMotion={reducedMotion} />
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {stats.allTimeCompletions} / {stats.nextLevelAt} actions
          </p>
        </div>
      </div>

      {/* Heatmap */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--accent)]" />
            12-Week Consistency Heatmap
          </h2>
          <span className="text-[11px] text-[var(--text-secondary)]">Since {startDateKey}</span>
        </div>
        <div className="grid grid-cols-12 sm:grid-cols-21 gap-1.5">
          {heatmapDays.map((d) => {
            const opacity =
              d.done === 0 ? 'bg-[var(--bg-muted)]' :
              d.ratio < 0.4 ? 'bg-[var(--accent)]/30' :
              d.ratio < 0.75 ? 'bg-[var(--accent)]/65' :
              'bg-[var(--accent)]';
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.done} completed`}
                className={`h-4 rounded-xs ${opacity}`}
              />
            );
          })}
        </div>
      </section>

      {/* Trends Chart */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--accent)]" />
            Completion & Mood Trend
          </h2>
          <div className="flex gap-1.5">
            {['weekly', 'monthly', 'yearly'].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setTrendRange(r)}
                className={`px-3 py-1 rounded-full text-xs capitalize ${
                  trendRange === r
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {r === 'yearly' ? '90d' : r}
              </button>
            ))}
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--text-secondary)" />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="var(--text-secondary)" />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="completion"
                name="Completion %"
                stroke="var(--accent)"
                fill="var(--accent-soft)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Patterns & Mood Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent)]" />
            Weekday & Time Patterns
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Best weekday</span>
              <span className="font-medium">
                {patterns.bestWeekday ? `${patterns.bestWeekday.day} (${patterns.bestWeekday.pct}%)` : 'Need more data'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Weakest weekday</span>
              <span className="font-medium">
                {patterns.weakestWeekday ? `${patterns.weakestWeekday.day} (${patterns.weakestWeekday.pct}%)` : 'Need more data'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Strongest routine</span>
              <span className="font-medium">
                {patterns.bestRoutine ? `${patterns.bestRoutine.label} (${patterns.bestRoutine.pct}%)` : 'Need more data'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Gentlest routine</span>
              <span className="font-medium">
                {patterns.weakestRoutine ? `${patterns.weakestRoutine.label} (${patterns.weakestRoutine.pct}%)` : 'Need more data'}
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Smile className="w-4 h-4 text-[var(--accent)]" />
            Mood & Completion Pattern
          </h3>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Observed correlation only — not a claim of cause and effect.
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">On high-mood days (4–5)</span>
              <span className="font-medium">
                {moodPattern.highAvg !== null ? `${moodPattern.highAvg}% avg completion` : 'Log mood on Today'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">On low-mood days (1–2)</span>
              <span className="font-medium">
                {moodPattern.lowAvg !== null ? `${moodPattern.lowAvg}% avg completion` : 'No low-mood days logged'}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Reviews: Weekly / Monthly / Year-in-Review */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Reflection Reviews</h2>
          <div className="flex gap-1.5">
            {[
              { id: 'weekly', label: 'Weekly Review' },
              { id: 'monthly', label: 'Monthly Report' },
              { id: 'yearly', label: 'Year in Review' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setReviewTab(t.id)}
                className={`px-3 py-1 rounded-full text-xs ${
                  reviewTab === t.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/60">
            <p className="text-xl font-semibold">{reviewSummary.completions}</p>
            <p className="text-[11px] text-[var(--text-secondary)]">Habits completed</p>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/60">
            <p className="text-xl font-semibold">{reviewSummary.targetsDone}</p>
            <p className="text-[11px] text-[var(--text-secondary)]">Main targets hit</p>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/60">
            <p className="text-xl font-semibold">{reviewSummary.restDays}</p>
            <p className="text-[11px] text-[var(--text-secondary)]">Rest days taken</p>
          </div>
        </div>
      </section>

      {/* Gentle Badges */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Award className="w-4 h-4 text-[var(--accent)]" />
          Milestones & Badges (no penalties)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {BADGE_DEFS.map((b) => {
            const unlocked =
              (b.threshold && stats.allTimeCompletions >= b.threshold) ||
              (b.streakReq && stats.bestStreakOverall >= b.streakReq) ||
              (b.goalReq && completedGoalsCount >= b.goalReq);
            return (
              <div
                key={b.id}
                className={`p-3 rounded-2xl border text-center space-y-1 ${
                  unlocked
                    ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/50'
                    : 'border-[var(--border-subtle)] opacity-50'
                }`}
              >
                <Flame
                  className={`w-5 h-5 mx-auto ${
                    unlocked ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                  }`}
                />
                <p className="text-xs font-semibold">{b.title}</p>
                <p className="text-[10px] text-[var(--text-secondary)]">{b.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
