import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from 'firebase/auth';
import { toast } from 'sonner';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import {
  ensureUserProfile,
  buildInitialProfile,
  updateUserProfile,
  fetchCollection,
  fetchDaysInRange,
  saveHabit,
  deleteHabitDoc,
  saveDayDoc,
  logHabitOnDay,
  saveGoal,
  deleteGoalDoc,
  saveVisionItem,
  deleteVisionDoc,
  saveDiaryEntryDoc,
  saveDiaryItemDoc,
  deleteDiaryEntryDoc,
  deleteAllUserData,
} from '../lib/db';
import { encryptDiaryPayload } from '../lib/crypto';
import { getAdjacentDateKey } from '../lib/dates';
import { useLocalDate } from '../hooks/useLocalDate';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useUndo } from '../hooks/useUndo';
import { useReminders } from '../hooks/useReminders';
import { DarkModeWipe } from '../components/effects/Effects';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const { todayKey, yesterdayKey, timezone } = useLocalDate();
  const { runWithUndo } = useUndo();

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [profile, setProfile] = useState(null);
  const [habits, setHabits] = useState([]);
  const [daysMap, setDaysMap] = useState({});
  const [goals, setGoals] = useState([]);
  const [vision, setVision] = useState([]);
  const [diaryDocs, setDiaryDocs] = useState([]);
  const [diaryLoaded, setDiaryLoaded] = useState(false);

  // Theme wipe state
  const [wipeState, setWipeState] = useState({ active: false, targetTheme: 'light' });

  // Focus timer & modal states
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [focusHabit, setFocusHabit] = useState(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const reducedMotion = useReducedMotion(profile?.preferences?.reducedMotion);

  // Apply theme & accent to <html>
  const theme = profile?.preferences?.theme || 'light';
  const accent = profile?.preferences?.accent || 'terracotta';

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-accent', accent);
  }, [theme, accent]);

  // Listen to Firebase Auth
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }
    getRedirectResult(auth).catch((err) => {
      if (err?.code) toast.error(err.message || 'Sign in failed');
    });
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Load initial user data (read-minimized)
  const loadUserData = useCallback(
    async (firebaseUser, historyDays = 90) => {
      if (!firebaseUser) return;
      setDataLoading(true);
      try {
        const prof = await ensureUserProfile(firebaseUser, todayKey);
        setProfile(prof);

        const minStart = getAdjacentDateKey(todayKey, -historyDays);
        const effectiveStart =
          prof.startDate && prof.startDate > minStart ? prof.startDate : minStart;

        const [habitList, days, goalList, visionList] = await Promise.all([
          fetchCollection(firebaseUser.uid, 'habits'),
          fetchDaysInRange(firebaseUser.uid, effectiveStart, todayKey),
          fetchCollection(firebaseUser.uid, 'goals'),
          fetchCollection(firebaseUser.uid, 'vision'),
        ]);

        setHabits(habitList.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
        setDaysMap(days);
        setGoals(goalList);
        setVision(visionList.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
      } catch (err) {
        console.error('Firestore loadUserData error:', err);
        toast.error(
          err?.code === 'permission-denied' || err?.message?.includes('offline')
            ? `Could not reach Firestore (${err?.code || 'offline'}). Check that Firestore Database is created and firestore.rules are published.`
            : err?.message || 'Failed to load your data'
        );
        // Fallback to local initial profile so UI controls still work
        setProfile((prev) => prev || buildInitialProfile(firebaseUser, todayKey));
      } finally {
        setDataLoading(false);
      }
    },
    [todayKey]
  );

  useEffect(() => {
    if (user) {
      loadUserData(user);
    } else {
      setProfile(null);
      setHabits([]);
      setDaysMap({});
      setGoals([]);
      setVision([]);
      setDiaryDocs([]);
      setDiaryLoaded(false);
    }
  }, [user, loadUserData]);

  // Keyboard shortcut Ctrl/Cmd + K for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Pending count for reminders
  const pendingTodayCount = useMemo(() => {
    const todayDoc = daysMap[todayKey];
    return habits.filter((h) => {
      if (h.status !== 'active') return false;
      const log = todayDoc?.habitLogs?.[h.id];
      return !log || (log.status !== 'done' && log.status !== 'skipped');
    }).length;
  }, [habits, daysMap, todayKey]);

  useReminders({
    enabled: Boolean(profile?.preferences?.remindersEnabled),
    reminderTime: profile?.preferences?.reminderTime,
    todayKey,
    pendingCount: pendingTodayCount,
  });

  // Auth actions
  const loginWithGoogle = async () => {
    if (!auth || !googleProvider) {
      toast.error('Firebase is not configured yet. Check your .env file.');
      return;
    }
    // Use same-origin redirect directly on deployed domains configured with /__/auth proxy
    const isSameOriginDeployed =
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1' &&
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN === window.location.host;

    if (isSameOriginDeployed) {
      await signInWithRedirect(auth, googleProvider);
      return;
    }

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      if (err?.code === 'auth/cancelled-popup-request') return;
      if (
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        if (
          window.location.hostname === 'localhost' ||
          window.location.hostname === '127.0.0.1'
        ) {
          await signInWithRedirect(auth, googleProvider);
          return;
        }
        toast.error(
          'Pop-up was blocked. Make sure VITE_FIREBASE_AUTH_DOMAIN in Vercel is set to firebase-project-gray-kappa.vercel.app and redeployed, or allow pop-ups.',
          { duration: 9000 }
        );
        return;
      }
      toast.error(err?.message || 'Sign in failed');
    }
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
    toast('Signed out');
  };

  // Preferences
  const updatePreferences = async (patch) => {
    if (!user) return;
    const baseProfile = profile || buildInitialProfile(user, todayKey);
    const nextPrefs = { ...baseProfile.preferences, ...patch };
    setProfile({ ...baseProfile, preferences: nextPrefs });
    try {
      await updateUserProfile(user.uid, { preferences: nextPrefs });
    } catch (err) {
      console.error('updatePreferences error:', err);
      toast.error(err?.message || 'Could not save setting to Firestore');
    }
  };

  const toggleTheme = async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setWipeState({ active: true, targetTheme: nextTheme });
    window.setTimeout(() => {
      updatePreferences({ theme: nextTheme });
    }, 140);
    window.setTimeout(() => {
      setWipeState({ active: false, targetTheme: nextTheme });
    }, 560);
  };

  const ensureDayLoaded = useCallback(
    async (dateKey) => {
      if (!user || !dateKey || daysMap[dateKey]) return;
      try {
        const fetched = await fetchDaysInRange(user.uid, dateKey, dateKey);
        if (fetched[dateKey]) {
          setDaysMap((prev) => ({ ...prev, [dateKey]: fetched[dateKey] }));
        }
      } catch (err) {
        console.error('ensureDayLoaded error:', err);
      }
    },
    [user, daysMap]
  );

  // Habit mutations
  const upsertHabit = async (habit) => {
    if (!user) return;
    const isNew = !habits.some((h) => h.id === habit.id);
    const fullHabit = {
      ...habit,
      createdAt: habit.createdAt || todayKey,
      order: habit.order ?? habits.length,
    };
    setHabits((prev) =>
      isNew
        ? [...prev, fullHabit]
        : prev.map((h) => (h.id === fullHabit.id ? fullHabit : h))
    );
    await saveHabit(user.uid, fullHabit);
    toast.success(isNew ? 'Habit created' : 'Habit updated');
  };

  const removeHabit = async (habitId) => {
    if (!user) return;
    const existing = habits.find((h) => h.id === habitId);
    setHabits((prev) => prev.filter((h) => h.id !== habitId));
    await deleteHabitDoc(user.uid, habitId);

    if (existing) {
      runWithUndo(`Deleted "${existing.title}"`, async () => {
        setHabits((prev) => [...prev, existing]);
        await saveHabit(user.uid, existing);
      });
    }
  };

  const reorderHabits = async (orderedList) => {
    if (!user) return;
    const withOrder = orderedList.map((h, idx) => ({ ...h, order: idx }));
    setHabits(withOrder);
    await Promise.all(withOrder.map((h) => saveHabit(user.uid, { id: h.id, order: h.order })));
  };

  // Day & Habit logging
  const logHabit = async (dateKey, habit, logEntry) => {
    if (!user) return;
    const prevDay = daysMap[dateKey];
    const prevLog = prevDay?.habitLogs?.[habit.id];

    const snapshot = {
      title: habit.title,
      type: habit.type,
      targetValue: habit.targetValue || 1,
      unit: habit.unit || '',
      routine: habit.routine || 'anytime',
      minimumVersion: habit.minimumVersion || '',
      color: habit.color || 'terracotta',
    };

    const nextLog = {
      ...logEntry,
      snapshot,
      updatedAt: new Date().toISOString(),
    };

    setDaysMap((prev) => ({
      ...prev,
      [dateKey]: {
        date: dateKey,
        ...(prev[dateKey] || {}),
        habitLogs: {
          ...(prev[dateKey]?.habitLogs || {}),
          [habit.id]: nextLog,
        },
      },
    }));

    await logHabitOnDay(user.uid, dateKey, habit, logEntry);

    // Update linked goal progress when habit transitions to done / done_late
    const wasDone = prevLog?.status === 'done' || prevLog?.status === 'done_late';
    const isNowDone = logEntry.status === 'done' || logEntry.status === 'done_late';
    if (habit.linkedGoalId && !wasDone && isNowDone) {
      const linked = goals.find((g) => g.id === habit.linkedGoalId);
      if (linked && linked.progressType === 'numeric' && linked.status === 'active') {
        const nextVal = Math.min(
          Number(linked.targetValue) || 999999,
          (Number(linked.currentValue) || 0) + 1
        );
        const updatedGoal = {
          ...linked,
          currentValue: nextVal,
          status: nextVal >= Number(linked.targetValue) ? 'completed' : 'active',
          completedAt: nextVal >= Number(linked.targetValue) ? todayKey : null,
        };
        setGoals((prev) => prev.map((g) => (g.id === linked.id ? updatedGoal : g)));
        await saveGoal(user.uid, updatedGoal);
        await saveDayDoc(user.uid, dateKey, {
          goalLogs: {
            ...(daysMap[dateKey]?.goalLogs || {}),
            [linked.id]: { done: true, value: nextVal, updatedAt: new Date().toISOString() },
          },
        });
      }
    }

    if (isNowDone && !wasDone) {
      runWithUndo(`Completed "${habit.title}"`, async () => {
        const restoredLogs = { ...(daysMap[dateKey]?.habitLogs || {}) };
        if (prevLog) restoredLogs[habit.id] = prevLog;
        else delete restoredLogs[habit.id];
        setDaysMap((prev) => ({
          ...prev,
          [dateKey]: { ...(prev[dateKey] || {}), date: dateKey, habitLogs: restoredLogs },
        }));
        await saveDayDoc(user.uid, dateKey, { habitLogs: restoredLogs });
      });
    }
  };

  const saveTargets = async (dateKey, targets) => {
    if (!user) return;
    setDaysMap((prev) => ({
      ...prev,
      [dateKey]: { date: dateKey, ...(prev[dateKey] || {}), targets },
    }));
    await saveDayDoc(user.uid, dateKey, { targets });
  };

  const toggleRestDay = async (dateKey) => {
    if (!user) return;
    const nextVal = !daysMap[dateKey]?.isRestDay;
    setDaysMap((prev) => ({
      ...prev,
      [dateKey]: { date: dateKey, ...(prev[dateKey] || {}), isRestDay: nextVal },
    }));
    await saveDayDoc(user.uid, dateKey, { isRestDay: nextVal });
    toast.success(nextVal ? 'Marked as rest day (streaks protected)' : 'Rest day removed');
  };

  const setDayMood = async (dateKey, mood) => {
    if (!user) return;
    setDaysMap((prev) => ({
      ...prev,
      [dateKey]: { date: dateKey, ...(prev[dateKey] || {}), mood },
    }));
    await saveDayDoc(user.uid, dateKey, { mood });
  };

  const toggleVacationMode = async (active, endDate = null) => {
    if (!user || !profile) return;
    const vacationMode = active
      ? { active: true, startDate: todayKey, endDate }
      : { active: false, startDate: null, endDate: null };
    setProfile((p) => ({ ...p, vacationMode }));
    await updateUserProfile(user.uid, { vacationMode });
    toast.success(active ? 'Vacation mode on — streaks are safe' : 'Welcome back from vacation!');
  };

  // Goals & Vision
  const upsertGoal = async (goal) => {
    if (!user) return;
    const isNew = !goals.some((g) => g.id === goal.id);
    const fullGoal = { ...goal, createdAt: goal.createdAt || todayKey };
    setGoals((prev) =>
      isNew ? [...prev, fullGoal] : prev.map((g) => (g.id === fullGoal.id ? fullGoal : g))
    );
    await saveGoal(user.uid, fullGoal);
    toast.success(isNew ? 'Goal added' : 'Goal updated');
  };

  /**
   * Updates a goal's progress from Today or Goals and records a daily check-in
   * in days/{dateKey}.goalLogs so each goal maintains its own consistency streak.
   * Completed goals are kept in DB as-is (never deleted).
   */
  const logGoalProgress = async (goal, updatedFields, dateKey = todayKey, logDone = true) => {
    if (!user) return;
    const updatedGoal = { ...goal, ...updatedFields };
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? updatedGoal : g)));

    const prevGoalLogs = daysMap[dateKey]?.goalLogs || {};
    const nextGoalLogs = {
      ...prevGoalLogs,
      [goal.id]: {
        done: logDone,
        value: updatedGoal.currentValue ?? null,
        updatedAt: new Date().toISOString(),
      },
    };

    setDaysMap((prev) => ({
      ...prev,
      [dateKey]: {
        date: dateKey,
        ...(prev[dateKey] || {}),
        goalLogs: nextGoalLogs,
      },
    }));

    await Promise.all([
      saveGoal(user.uid, updatedGoal),
      saveDayDoc(user.uid, dateKey, { goalLogs: nextGoalLogs }),
    ]);
  };

  const removeGoal = async (goalId) => {
    if (!user) return;
    const existing = goals.find((g) => g.id === goalId);
    setGoals((prev) => prev.filter((g) => g.id !== goalId));
    await deleteGoalDoc(user.uid, goalId);
    if (existing) {
      runWithUndo(`Removed goal "${existing.title}"`, async () => {
        setGoals((prev) => [...prev, existing]);
        await saveGoal(user.uid, existing);
      });
    }
  };

  const upsertVision = async (item) => {
    if (!user) return;
    const isNew = !vision.some((v) => v.id === item.id);
    setVision((prev) =>
      isNew ? [...prev, item] : prev.map((v) => (v.id === item.id ? item : v))
    );
    await saveVisionItem(user.uid, item);
  };

  const removeVision = async (itemId) => {
    if (!user) return;
    setVision((prev) => prev.filter((v) => v.id !== itemId));
    await deleteVisionDoc(user.uid, itemId);
  };

  // Diary (lazy-loaded to minimize reads)
  const loadDiaryEntries = useCallback(async () => {
    if (!user || diaryLoaded) return diaryDocs;
    const docs = await fetchCollection(user.uid, 'diary');
    setDiaryDocs(docs);
    setDiaryLoaded(true);
    return docs;
  }, [user, diaryLoaded, diaryDocs]);

  const saveDiaryEntry = async (dateKey, payload, passphrase) => {
    if (!user) return;
    const encrypted = await encryptDiaryPayload(payload, passphrase);
    const docRecord = {
      id: dateKey,
      date: dateKey,
      monthDay: dateKey.slice(5),
      ...encrypted,
      updatedAt: new Date().toISOString(),
    };
    setDiaryDocs((prev) => {
      const exists = prev.some((d) => d.date === dateKey);
      return exists ? prev.map((d) => (d.date === dateKey ? docRecord : d)) : [...prev, docRecord];
    });
    await saveDiaryEntryDoc(user.uid, dateKey, encrypted);
  };

  const removeDiaryEntry = async (dateKey) => {
    if (!user) return;
    setDiaryDocs((prev) => prev.filter((d) => d.date !== dateKey && d.id !== dateKey));
    await deleteDiaryEntryDoc(user.uid, dateKey);
    toast('Diary entry deleted');
  };

  const saveDiaryLetter = async ({ id, unlockDate, createdDate }, payload, passphrase) => {
    if (!user) return;
    const encrypted = await encryptDiaryPayload(payload, passphrase);
    const docRecord = {
      id,
      kind: 'letter',
      unlockDate,
      createdDate,
      ...encrypted,
      updatedAt: new Date().toISOString(),
    };
    setDiaryDocs((prev) => {
      const exists = prev.some((d) => d.id === id);
      return exists ? prev.map((d) => (d.id === id ? docRecord : d)) : [...prev, docRecord];
    });
    await saveDiaryItemDoc(user.uid, id, docRecord);
    toast.success(`Letter sealed until ${unlockDate}`);
  };

  const saveDiaryOneLine = async (dateKey, payload, passphrase) => {
    if (!user) return;
    const id = `oneline_${dateKey}`;
    const encrypted = await encryptDiaryPayload(payload, passphrase);
    const docRecord = {
      id,
      kind: 'one_line',
      date: dateKey,
      monthDay: dateKey.slice(5),
      ...encrypted,
      updatedAt: new Date().toISOString(),
    };
    setDiaryDocs((prev) => {
      const exists = prev.some((d) => d.id === id);
      return exists ? prev.map((d) => (d.id === id ? docRecord : d)) : [...prev, docRecord];
    });
    await saveDiaryItemDoc(user.uid, id, docRecord);
    toast.success('One-line memory saved');
  };

  const saveDiaryGratitude = async ({ id, createdDate }, payload, passphrase) => {
    if (!user) return;
    const encrypted = await encryptDiaryPayload(payload, passphrase);
    const docRecord = {
      id,
      kind: 'gratitude',
      createdDate,
      ...encrypted,
      updatedAt: new Date().toISOString(),
    };
    setDiaryDocs((prev) => {
      const exists = prev.some((d) => d.id === id);
      return exists ? prev.map((d) => (d.id === id ? docRecord : d)) : [...prev, docRecord];
    });
    await saveDiaryItemDoc(user.uid, id, docRecord);
    toast.success('Added to Gratitude Jar');
  };

  const wipeAllData = async () => {
    if (!user) return;
    await deleteAllUserData(user.uid);
    setHabits([]);
    setDaysMap({});
    setGoals([]);
    setVision([]);
    setDiaryDocs([]);
    setProfile((p) => ({
      ...p,
      startDate: todayKey,
      vacationMode: { active: false, startDate: null, endDate: null },
      stats: { badges: [] },
    }));
    toast.success('All personal data deleted');
  };

  const value = {
    user,
    authLoading,
    dataLoading,
    profile,
    habits,
    daysMap,
    goals,
    vision,
    diaryDocs,
    todayKey,
    yesterdayKey,
    selectedDate,
    setSelectedDate,
    timezone,
    theme,
    accent,
    reducedMotion,
    focusHabit,
    setFocusHabit,
    commandOpen,
    setCommandOpen,
    quickAddOpen,
    setQuickAddOpen,
    loginWithGoogle,
    logout,
    updatePreferences,
    toggleTheme,
    loadUserData,
    ensureDayLoaded,
    upsertHabit,
    removeHabit,
    reorderHabits,
    logHabit,
    saveTargets,
    toggleRestDay,
    setDayMood,
    toggleVacationMode,
    upsertGoal,
    logGoalProgress,
    removeGoal,
    upsertVision,
    removeVision,
    loadDiaryEntries,
    saveDiaryEntry,
    saveDiaryLetter,
    saveDiaryOneLine,
    saveDiaryGratitude,
    removeDiaryEntry,
    wipeAllData,
  };

  return (
    <AppContext.Provider value={value}>
      <DarkModeWipe
        active={wipeState.active}
        targetTheme={wipeState.targetTheme}
        reducedMotion={reducedMotion}
      />
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
