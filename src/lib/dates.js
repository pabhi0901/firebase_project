import {
  format,
  parseISO,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  subDays,
  addDays,
  differenceInCalendarDays,
  getDay,
  eachDayOfInterval,
} from 'date-fns';

/**
 * Returns local date string YYYY-MM-DD in the device's current timezone.
 */
export function getLocalDateKey(date = new Date()) {
  return format(date, 'yyyy-MM-dd');
}

/**
 * Parses a YYYY-MM-DD string into a local Date at 00:00:00.
 */
export function parseDateKey(dateKey) {
  return parseISO(dateKey);
}

/**
 * Returns milliseconds until the next local midnight (+50ms buffer).
 */
export function getMillisecondsUntilMidnight(now = new Date()) {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    50
  );
  return Math.max(100, nextMidnight.getTime() - now.getTime());
}

/**
 * Returns true if dateKey is strictly before the user's first-login startDate.
 * Nothing before startDate counts.
 */
export function isBeforeStartDate(dateKey, startDateKey) {
  if (!startDateKey) return false;
  return dateKey < startDateKey;
}

/**
 * Returns true if dateKey is exactly yesterday relative to todayKey.
 * "Done late" is allowed for yesterday only.
 */
export function isYesterday(dateKey, todayKey) {
  return differenceInCalendarDays(parseDateKey(todayKey), parseDateKey(dateKey)) === 1;
}

/**
 * Returns { start, end, key } for daily, weekly (Mon-Sun), monthly, or yearly periods.
 */
export function getPeriodBounds(period, refDateKey) {
  const ref = parseDateKey(refDateKey);
  if (period === 'weekly') {
    const start = startOfWeek(ref, { weekStartsOn: 1 });
    const end = endOfWeek(ref, { weekStartsOn: 1 });
    return {
      start: getLocalDateKey(start),
      end: getLocalDateKey(end),
      key: format(start, "yyyy-'W'II"),
    };
  }
  if (period === 'monthly') {
    const start = startOfMonth(ref);
    const end = endOfMonth(ref);
    return {
      start: getLocalDateKey(start),
      end: getLocalDateKey(end),
      key: format(ref, 'yyyy-MM'),
    };
  }
  if (period === 'yearly') {
    const start = startOfYear(ref);
    const end = endOfYear(ref);
    return {
      start: getLocalDateKey(start),
      end: getLocalDateKey(end),
      key: format(ref, 'yyyy'),
    };
  }
  return {
    start: refDateKey,
    end: refDateKey,
    key: refDateKey,
  };
}

/**
 * Checks whether a habit is scheduled on a given YYYY-MM-DD date.
 */
export function isHabitScheduledOnDate(habit, dateKey, startDateKey) {
  if (!habit || habit.status === 'archived') return false;
  if (startDateKey && dateKey < startDateKey) return false;
  if (habit.createdAt && dateKey < habit.createdAt) return false;
  if (habit.status === 'paused' && (!habit.pausedAt || dateKey >= habit.pausedAt)) {
    return false;
  }

  const schedule = habit.schedule || { kind: 'daily' };
  if (schedule.kind === 'daily') return true;
  if (schedule.kind === 'weekdays') {
    const weekday = getDay(parseDateKey(dateKey)); // 0=Sun..6=Sat
    return Array.isArray(schedule.weekdays) && schedule.weekdays.includes(weekday);
  }
  // weekly_count & monthly_count can be completed on any day in the period
  return true;
}

/**
 * Counts how many times a habit was completed (done or done_late) within a date range [start, end].
 */
export function countHabitCompletionsInRange(habitId, startKey, endKey, daysMap) {
  let count = 0;
  for (const [dateKey, dayDoc] of Object.entries(daysMap || {})) {
    if (dateKey >= startKey && dateKey <= endKey) {
      const log = dayDoc?.habitLogs?.[habitId];
      if (log && (log.status === 'done' || log.status === 'done_late')) {
        count += 1;
      }
    }
  }
  return count;
}

/**
 * Deterministically computes a habit's status for a specific dateKey,
 * even if the app was closed across deadlines.
 */
export function resolveHabitDayStatus({
  habit,
  dateKey,
  todayKey,
  startDateKey,
  dayDoc,
  daysMap = {},
  vacationMode = null,
}) {
  if (startDateKey && dateKey < startDateKey) {
    return { state: 'before_start' };
  }
  if (habit.createdAt && dateKey < habit.createdAt) {
    return { state: 'not_created' };
  }

  const log = dayDoc?.habitLogs?.[habit.id];
  if (log) {
    if (log.status === 'done') return { state: 'done', log };
    if (log.status === 'done_late') return { state: 'done_late', log };
    if (log.status === 'skipped') return { state: 'skipped', log };
    if (log.status === 'moved_forward') return { state: 'moved_forward', log };
  }

  const isVacation =
    Boolean(dayDoc?.isVacation) ||
    Boolean(
      vacationMode?.active &&
        (!vacationMode.startDate || dateKey >= vacationMode.startDate) &&
        (!vacationMode.endDate || dateKey <= vacationMode.endDate)
    );

  if (dayDoc?.isRestDay || isVacation) {
    return { state: 'rest' };
  }

  if (habit.status === 'paused' && (!habit.pausedAt || dateKey >= habit.pausedAt)) {
    return { state: 'paused' };
  }

  if (habit.status === 'archived') {
    return { state: 'archived' };
  }

  const schedule = habit.schedule || { kind: 'daily' };
  if (schedule.kind === 'weekdays') {
    const weekday = getDay(parseDateKey(dateKey));
    if (!schedule.weekdays?.includes(weekday)) {
      return { state: 'unscheduled' };
    }
  }

  // Flexible quota habits (X times per week / month)
  if (schedule.kind === 'weekly_count' || schedule.kind === 'monthly_count') {
    const period = schedule.kind === 'weekly_count' ? 'weekly' : 'monthly';
    const bounds = getPeriodBounds(period, dateKey);
    const effectiveStart =
      startDateKey && bounds.start < startDateKey ? startDateKey : bounds.start;
    const completedInPeriod = countHabitCompletionsInRange(
      habit.id,
      effectiveStart,
      bounds.end,
      daysMap
    );
    const quota = schedule.count || 1;
    if (completedInPeriod >= quota) {
      return { state: 'quota_met', completedInPeriod, quota };
    }
    if (bounds.end < todayKey) {
      return {
        state: 'missed',
        completedInPeriod,
        quota,
        canDoneLate: isYesterday(dateKey, todayKey),
        canMoveForward: true,
      };
    }
    if (dateKey < todayKey) {
      // Day passed, but week/month deadline hasn't passed yet
      return { state: 'unscheduled', completedInPeriod, quota };
    }
  }

  if (dateKey < todayKey) {
    return {
      state: 'missed',
      canDoneLate: isYesterday(dateKey, todayKey),
      canMoveForward: true,
    };
  }

  if (dateKey === todayKey) {
    const value = log?.value || 0;
    return { state: value > 0 ? 'in_progress' : 'pending', value, log };
  }

  return { state: 'upcoming' };
}

/**
 * Computes current and best streak for a habit without breaking on
 * rest days, vacation, paused days, skipped days, or unscheduled weekdays.
 */
export function calculateHabitStreak({
  habit,
  daysMap,
  todayKey,
  startDateKey,
  vacationMode = null,
}) {
  const effectiveStart =
    habit.createdAt && (!startDateKey || habit.createdAt > startDateKey)
      ? habit.createdAt
      : startDateKey || habit.createdAt || todayKey;

  if (effectiveStart > todayKey) {
    return { current: 0, best: 0 };
  }

  const allDays = eachDayOfInterval({
    start: parseDateKey(effectiveStart),
    end: parseDateKey(todayKey),
  }).map((d) => getLocalDateKey(d));

  let running = 0;
  let best = 0;

  for (const dateKey of allDays) {
    const res = resolveHabitDayStatus({
      habit,
      dateKey,
      todayKey,
      startDateKey,
      dayDoc: daysMap?.[dateKey],
      daysMap,
      vacationMode,
    });

    if (res.state === 'done' || res.state === 'done_late') {
      running += 1;
      if (running > best) best = running;
    } else if (res.state === 'missed') {
      running = 0;
    }
    // rest, paused, skipped, unscheduled, quota_met, pending (today) do not break streak
  }

  return { current: running, best };
}

/**
 * Resolves a daily target's status for a given dateKey.
 */
export function resolveTargetStatus(target, dateKey, todayKey) {
  if (target.completed) return 'done';
  if (target.movedTo) return 'moved_forward';
  if (dateKey < todayKey) return 'missed';
  return 'pending';
}

/**
 * Resolves a goal's deadline countdown and on-track/behind indicator.
 */
export function resolveGoalHealth(goal, todayKey) {
  if (goal.status === 'completed' || goal.status === 'archived') {
    return { status: 'completed', daysLeft: 0, progressPct: 100 };
  }

  let progressPct = 0;
  if (goal.progressType === 'milestone') {
    const total = goal.milestones?.length || 0;
    const done = goal.milestones?.filter((m) => m.done).length || 0;
    progressPct = total > 0 ? Math.round((done / total) * 100) : 0;
  } else {
    const target = Number(goal.targetValue) || 1;
    const current = Number(goal.currentValue) || 0;
    progressPct = Math.min(100, Math.round((current / target) * 100));
  }

  const deadline = goal.deadline || getPeriodBounds(goal.period || 'monthly', todayKey).end;
  const daysLeft = differenceInCalendarDays(parseDateKey(deadline), parseDateKey(todayKey));

  if (daysLeft < 0 && progressPct < 100) {
    return { status: 'missed', daysLeft, progressPct, deadline };
  }

  const bounds = getPeriodBounds(goal.period || 'monthly', todayKey);
  const startKey = goal.createdAt && goal.createdAt > bounds.start ? goal.createdAt : bounds.start;
  const totalSpan = Math.max(1, differenceInCalendarDays(parseDateKey(deadline), parseDateKey(startKey)));
  const elapsed = Math.max(0, differenceInCalendarDays(parseDateKey(todayKey), parseDateKey(startKey)));
  const expectedPct = Math.min(100, Math.round((elapsed / totalSpan) * 100));

  const indicator = progressPct >= expectedPct - 10 ? 'on_track' : 'behind';
  return { status: indicator, daysLeft, progressPct, expectedPct, deadline };
}

/**
 * Generates an array of YYYY-MM-DD keys going backwards N days from todayKey (inclusive),
 * clamped to startDateKey.
 */
export function getRecentDateKeys(todayKey, count, startDateKey) {
  const keys = [];
  const today = parseDateKey(todayKey);
  for (let i = count - 1; i >= 0; i -= 1) {
    const k = getLocalDateKey(subDays(today, i));
    if (!startDateKey || k >= startDateKey) {
      keys.push(k);
    }
  }
  return keys;
}

export function getAdjacentDateKey(dateKey, offsetDays) {
  return getLocalDateKey(addDays(parseDateKey(dateKey), offsetDays));
}

/**
 * Returns true if a weekly, monthly, or yearly goal is applicable on dateKey.
 * Completed goals remain visible on their completion day and in the active list
 * unless explicitly archived.
 */
export function isGoalApplicableOnDate(goal, dateKey) {
  if (!goal || goal.status === 'archived') return false;
  if (goal.createdAt && goal.createdAt > dateKey) return false;
  if (goal.status === 'completed') {
    return !goal.completedAt || goal.completedAt >= dateKey;
  }
  if (goal.deadline && dateKey > goal.deadline) return false;
  return true;
}

/**
 * Calculates an individual consistency streak (current & best) for a single
 * weekly, monthly, or yearly goal based on daily goal check-ins/updates.
 */
export function calculateGoalStreak({
  goal,
  daysMap,
  todayKey,
  startDateKey,
  vacationMode = null,
}) {
  const effectiveStart =
    goal.createdAt && (!startDateKey || goal.createdAt > startDateKey)
      ? goal.createdAt
      : startDateKey || goal.createdAt || todayKey;

  if (effectiveStart > todayKey) return { current: 0, best: 0 };

  const allDays = eachDayOfInterval({
    start: parseDateKey(effectiveStart),
    end: parseDateKey(todayKey),
  }).map((d) => getLocalDateKey(d));

  let running = 0;
  let best = 0;

  for (const dateKey of allDays) {
    const dayDoc = daysMap?.[dateKey];
    const logged = Boolean(dayDoc?.goalLogs?.[goal.id]?.done);
    const isRest =
      Boolean(dayDoc?.isRestDay) ||
      Boolean(dayDoc?.isVacation) ||
      Boolean(
        vacationMode?.active &&
          (!vacationMode.startDate || dateKey >= vacationMode.startDate) &&
          (!vacationMode.endDate || dateKey <= vacationMode.endDate)
      );

    if (logged) {
      running += 1;
      if (running > best) best = running;
    } else if (!isRest && dateKey < todayKey) {
      running = 0;
    }
  }

  return { current: running, best };
}

/**
 * Calculates the overall daily consistency streak across all tasks
 * (habits + daily targets + applicable goals).
 */
export function calculateOverallStreak({
  habits = [],
  goals = [],
  daysMap = {},
  todayKey,
  startDateKey,
  vacationMode = null,
}) {
  if (!startDateKey || startDateKey > todayKey) return 0;

  const allDays = eachDayOfInterval({
    start: parseDateKey(startDateKey),
    end: parseDateKey(todayKey),
  }).map((d) => getLocalDateKey(d));

  let running = 0;
  for (const dateKey of allDays) {
    const dayDoc = daysMap?.[dateKey];
    const isRest =
      Boolean(dayDoc?.isRestDay) ||
      Boolean(dayDoc?.isVacation) ||
      Boolean(
        vacationMode?.active &&
          (!vacationMode.startDate || dateKey >= vacationMode.startDate) &&
          (!vacationMode.endDate || dateKey <= vacationMode.endDate)
      );

    if (isRest) continue;

    let total = 0;
    let done = 0;

    for (const h of habits) {
      const res = resolveHabitDayStatus({
        habit: h,
        dateKey,
        todayKey,
        startDateKey,
        dayDoc,
        daysMap,
        vacationMode,
      });
      if (res.state === 'done' || res.state === 'done_late') {
        done += 1;
        total += 1;
      } else if (res.state === 'missed' || res.state === 'pending' || res.state === 'in_progress') {
        total += 1;
      }
    }

    for (const t of dayDoc?.targets || []) {
      total += 1;
      if (t.completed) done += 1;
    }

    for (const g of goals) {
      if (isGoalApplicableOnDate(g, dateKey)) {
        total += 1;
        if (dayDoc?.goalLogs?.[g.id]?.done || g.status === 'completed') {
          done += 1;
        }
      }
    }

    if (total > 0 && done === total) {
      running += 1;
    } else if (dateKey < todayKey && total > 0) {
      running = 0;
    }
  }

  return running;
}
