import { useState, useEffect } from 'react';
import {
  getLocalDateKey,
  getMillisecondsUntilMidnight,
  getAdjacentDateKey,
} from '../lib/dates';

/**
 * Tracks the device's local date (YYYY-MM-DD) and timezone,
 * automatically refreshing at local midnight and on window wake/focus.
 */
export function useLocalDate() {
  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  useEffect(() => {
    let timerId;

    const scheduleNextMidnight = () => {
      const ms = getMillisecondsUntilMidnight();
      timerId = window.setTimeout(() => {
        setTodayKey(getLocalDateKey());
        scheduleNextMidnight();
      }, ms);
    };

    const syncIfChanged = () => {
      const current = getLocalDateKey();
      setTodayKey((prev) => (prev !== current ? current : prev));
    };

    scheduleNextMidnight();
    window.addEventListener('focus', syncIfChanged);
    document.addEventListener('visibilitychange', syncIfChanged);

    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('focus', syncIfChanged);
      document.removeEventListener('visibilitychange', syncIfChanged);
    };
  }, []);

  return {
    todayKey,
    yesterdayKey: getAdjacentDateKey(todayKey, -1),
    timezone,
  };
}
