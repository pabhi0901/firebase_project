import { describe, it, expect } from 'vitest';
import {
  getLocalDateKey,
  getMillisecondsUntilMidnight,
  isBeforeStartDate,
  isYesterday,
  getPeriodBounds,
  resolveHabitDayStatus,
  calculateHabitStreak,
  isGoalApplicableOnDate,
  calculateGoalStreak,
  calculateOverallStreak,
} from './dates';

describe('dates & missed rules', () => {
  it('calculates milliseconds until local midnight accurately', () => {
    const almostMidnight = new Date(2026, 11, 27, 23, 59, 50, 0);
    const ms = getMillisecondsUntilMidnight(almostMidnight);
    expect(ms).toBe(10050);
  });

  it('enforces startDate so nothing before first login counts', () => {
    expect(isBeforeStartDate('2026-12-20', '2026-12-21')).toBe(true);
    expect(isBeforeStartDate('2026-12-21', '2026-12-21')).toBe(false);

    const habit = { id: 'h1', title: 'Read', schedule: { kind: 'daily' }, createdAt: '2026-12-15', status: 'active' };
    const res = resolveHabitDayStatus({
      habit,
      dateKey: '2026-12-20',
      todayKey: '2026-12-27',
      startDateKey: '2026-12-21',
      dayDoc: undefined,
    });
    expect(res.state).toBe('before_start');
  });

  it('marks past unfinished daily habits as missed and allows done_late for yesterday only', () => {
    expect(isYesterday('2026-12-26', '2026-12-27')).toBe(true);
    expect(isYesterday('2026-12-25', '2026-12-27')).toBe(false);

    const habit = { id: 'h1', title: 'Walk', schedule: { kind: 'daily' }, createdAt: '2026-12-20', status: 'active' };

    const yesterdayStatus = resolveHabitDayStatus({
      habit,
      dateKey: '2026-12-26',
      todayKey: '2026-12-27',
      startDateKey: '2026-12-20',
      dayDoc: undefined,
    });
    expect(yesterdayStatus.state).toBe('missed');
    expect(yesterdayStatus.canDoneLate).toBe(true);

    const twoDaysAgoStatus = resolveHabitDayStatus({
      habit,
      dateKey: '2026-12-25',
      todayKey: '2026-12-27',
      startDateKey: '2026-12-20',
      dayDoc: undefined,
    });
    expect(twoDaysAgoStatus.state).toBe('missed');
    expect(twoDaysAgoStatus.canDoneLate).toBe(false);
  });

  it('uses Monday to Sunday for weekly period bounds', () => {
    // 2026-12-27 is a Sunday
    const bounds = getPeriodBounds('weekly', '2026-12-27');
    expect(bounds.start).toBe('2026-12-21'); // Monday
    expect(bounds.end).toBe('2026-12-27');   // Sunday
  });

  it('preserves streaks across rest days, vacation, skipped, and paused days', () => {
    const habit = { id: 'h1', title: 'Meditate', schedule: { kind: 'daily' }, createdAt: '2026-12-22', status: 'active' };
    const daysMap = {
      '2026-12-22': { habitLogs: { h1: { status: 'done', value: 1 } } },
      '2026-12-23': { isRestDay: true },
      '2026-12-24': { habitLogs: { h1: { status: 'skipped', value: 0 } } },
      '2026-12-25': { isVacation: true },
      '2026-12-26': { habitLogs: { h1: { status: 'done_late', value: 1 } } },
      '2026-12-27': { habitLogs: { h1: { status: 'done', value: 1 } } },
    };

    const streak = calculateHabitStreak({
      habit,
      daysMap,
      todayKey: '2026-12-27',
      startDateKey: '2026-12-22',
    });
    expect(streak.current).toBe(3);
    expect(streak.best).toBe(3);
  });

  it('formats local date keys consistently', () => {
    const d = new Date(2026, 0, 5, 14, 30);
    expect(getLocalDateKey(d)).toBe('2026-01-05');
  });

  it('tracks individual goal streaks and overall daily consistency streaks', () => {
    const goal = {
      id: 'g1',
      title: 'Read 10 books',
      period: 'yearly',
      createdAt: '2026-12-25',
      deadline: '2026-12-31',
      status: 'active',
    };
    const habit = {
      id: 'h1',
      title: 'Walk',
      schedule: { kind: 'daily' },
      createdAt: '2026-12-25',
      status: 'active',
    };
    const daysMap = {
      '2026-12-25': {
        habitLogs: { h1: { status: 'done', value: 1 } },
        goalLogs: { g1: { done: true } },
      },
      '2026-12-26': {
        habitLogs: { h1: { status: 'done', value: 1 } },
        goalLogs: { g1: { done: true } },
      },
      '2026-12-27': {
        habitLogs: { h1: { status: 'done', value: 1 } },
        goalLogs: { g1: { done: true } },
      },
    };

    expect(isGoalApplicableOnDate(goal, '2026-12-27')).toBe(true);
    const gStreak = calculateGoalStreak({
      goal,
      daysMap,
      todayKey: '2026-12-27',
      startDateKey: '2026-12-25',
    });
    expect(gStreak.current).toBe(3);

    const overall = calculateOverallStreak({
      habits: [habit],
      goals: [goal],
      daysMap,
      todayKey: '2026-12-27',
      startDateKey: '2026-12-25',
    });
    expect(overall).toBe(3);
  });
});
