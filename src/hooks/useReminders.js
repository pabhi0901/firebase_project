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
