import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

/**
 * Triggers gentle in-app reminders while the app is open when the configured
 * local time (HH:mm) is reached.
 */
export function useReminders({ enabled, reminderTime, todayKey, pendingCount }) {
  const lastFiredDateRef = useRef(null);

  useEffect(() => {
    if (!enabled || !reminderTime || pendingCount <= 0) return;

    const check = () => {
      if (lastFiredDateRef.current === todayKey) return;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;

      if (currentHHMM >= reminderTime) {
        lastFiredDateRef.current = todayKey;
        toast.info(`Gentle check-in: ${pendingCount} habit${pendingCount > 1 ? 's' : ''} left for today.`, {
          duration: 7000,
        });
      }
    };

    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, [enabled, reminderTime, todayKey, pendingCount]);
}

/**
 * Checks Coding question reminders (once, daily, weekly, every_n, monthly)
 * and combines multiple due questions into a single notification.
 */
export function isCodingReminderDue(q, todayKey, currentHHMM) {
  const r = q.reminder;
  if (!r || !r.enabled || r.paused) return false;
  if (r.endDate && todayKey > r.endDate) return false;
  if (r.time && currentHHMM < r.time) return false;

  if (r.frequency === 'once') {
    return (q.revisionDate || r.date) === todayKey;
  }
  if (r.frequency === 'daily') return true;
  if (r.frequency === 'weekly') {
    const day = new Date().getDay();
    return Array.isArray(r.weekdays) && r.weekdays.includes(day);
  }
  if (r.frequency === 'monthly') {
    const dom = new Date().getDate();
    const anchorDom = Number((q.revisionDate || q.createdAt || todayKey).slice(8, 10));
    return dom === anchorDom;
  }
  if (r.frequency === 'every_n') {
    const n = Math.max(1, Number(r.everyN) || 3);
    const anchor = new Date(`${q.revisionDate || q.createdAt || todayKey}T00:00:00`);
    const now = new Date(`${todayKey}T00:00:00`);
    const diff = Math.round((now - anchor) / 86400000);
    return diff >= 0 && diff % n === 0;
  }
  return false;
}

export function useCodingReminders({ questions = [], todayKey, enabled = true }) {
  const firedRef = useRef(null);

  useEffect(() => {
    if (!enabled || !questions.length) return;

    const check = () => {
      if (firedRef.current === todayKey) return;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;

      const due = questions.filter((q) => isCodingReminderDue(q, todayKey, currentHHMM));
      if (due.length > 0) {
        firedRef.current = todayKey;
        toast.info(
          `Coding revision: ${due.length} question${due.length > 1 ? 's' : ''} due today.`,
          { duration: 7000 }
        );
      }
    };

    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, [questions, todayKey, enabled]);
}
