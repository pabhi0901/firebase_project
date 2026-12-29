import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { getLocalDateKey } from './dates';

/**
 * Default user profile created on very first Google Sign-In.
 */
export function buildInitialProfile(user, todayKey) {
  return {
    uid: user.uid,
    displayName: user.displayName || 'Friend',
    email: user.email || '',
    photoURL: user.photoURL || '',
    startDate: todayKey,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    vacationMode: { active: false, startDate: null, endDate: null },
    preferences: {
      theme: 'light',
      accent: 'terracotta',
      reducedMotion: false,
      onboardingSeen: false,
      remindersEnabled: false,
      reminderTime: '20:00',
      features: {
        goals: true,
        insights: true,
        diary: true,
        focusTimer: true,
        visionBoard: true,
        money: true,
        knowledge: true,
        coding: true,
      },
    },
    stats: {
      badges: [],
    },
    createdAt: serverTimestamp(),
  };
}

export async function ensureUserProfile(user, todayKey) {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return snap.data();
  }
  const initial = buildInitialProfile(user, todayKey);
  await setDoc(ref, initial);
  return { ...initial, startDate: todayKey };
}

export async function updateUserProfile(uid, patch) {
  const ref = doc(db, 'users', uid);
  await setDoc(ref, patch, { merge: true });
}

export async function fetchCollection(uid, subcollection, constraints = []) {
  const colRef = collection(db, 'users', uid, subcollection);
  const q = constraints.length ? query(colRef, ...constraints) : colRef;
  const snap = await getDocs(q);
  const result = [];
  snap.forEach((d) => result.push({ id: d.id, ...d.data() }));
  return result;
}

export async function fetchDaysInRange(uid, startKey, endKey) {
  const colRef = collection(db, 'users', uid, 'days');
  const q = query(
    colRef,
    where('date', '>=', startKey),
    where('date', '<=', endKey),
    orderBy('date', 'asc')
  );
  const snap = await getDocs(q);
  const map = {};
  snap.forEach((d) => {
    map[d.id] = d.data();
  });
  return map;
}

export async function saveHabit(uid, habit) {
  const ref = doc(db, 'users', uid, 'habits', habit.id);
  await setDoc(ref, habit, { merge: true });
}

export async function deleteHabitDoc(uid, habitId) {
  await deleteDoc(doc(db, 'users', uid, 'habits', habitId));
}

export async function saveDayDoc(uid, dateKey, dayData) {
  const ref = doc(db, 'users', uid, 'days', dateKey);
  await setDoc(ref, { date: dateKey, ...dayData }, { merge: true });
}

/**
 * Logs a habit action on a specific day while preserving a frozen snapshot
 * of the habit's definition so future edits never rewrite past history.
 */
export async function logHabitOnDay(uid, dateKey, habit, logEntry) {
  const ref = doc(db, 'users', uid, 'days', dateKey);
  const snapshot = {
    title: habit.title,
    type: habit.type,
    targetValue: habit.targetValue || 1,
    unit: habit.unit || '',
    routine: habit.routine || 'anytime',
    minimumVersion: habit.minimumVersion || '',
    color: habit.color || 'terracotta',
  };

  await setDoc(
    ref,
    {
      date: dateKey,
      habitLogs: {
        [habit.id]: {
          ...logEntry,
          snapshot,
          updatedAt: new Date().toISOString(),
        },
      },
    },
    { merge: true }
  );
}

export async function saveGoal(uid, goal) {
  const ref = doc(db, 'users', uid, 'goals', goal.id);
  await setDoc(ref, goal, { merge: true });
}

export async function deleteGoalDoc(uid, goalId) {
  await deleteDoc(doc(db, 'users', uid, 'goals', goalId));
}

export async function saveVisionItem(uid, item) {
  const ref = doc(db, 'users', uid, 'vision', item.id);
  await setDoc(ref, item, { merge: true });
}

export async function deleteVisionDoc(uid, itemId) {
  await deleteDoc(doc(db, 'users', uid, 'vision', itemId));
}

export async function saveDiaryEntryDoc(uid, dateKey, encryptedPayload) {
  const ref = doc(db, 'users', uid, 'diary', dateKey);
  await setDoc(
    ref,
    {
      date: dateKey,
      monthDay: dateKey.slice(5), // MM-DD for "On this day" without decrypting
      ...encryptedPayload,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function saveDiaryItemDoc(uid, itemId, data) {
  const ref = doc(db, 'users', uid, 'diary', itemId);
  await setDoc(
    ref,
    {
      ...data,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function deleteDiaryEntryDoc(uid, dateKey) {
  await deleteDoc(doc(db, 'users', uid, 'diary', dateKey));
}

// --- MONEY HELPERS ---
export async function fetchMoneyConfig(uid) {
  const ref = doc(db, 'users', uid, 'moneyMeta', 'config');
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}

export async function saveMoneyConfig(uid, config) {
  const ref = doc(db, 'users', uid, 'moneyMeta', 'config');
  await setDoc(ref, config, { merge: true });
}

export async function fetchMoneyTxByMonth(uid, monthKey) {
  const start = `${monthKey}-01`;
  const end = `${monthKey}-31`;
  const colRef = collection(db, 'users', uid, 'moneyTx');
  const q = query(
    colRef,
    where('date', '>=', start),
    where('date', '<=', end),
    orderBy('date', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function saveMoneyTxDoc(uid, tx) {
  await setDoc(doc(db, 'users', uid, 'moneyTx', tx.id), tx, { merge: true });
}

export async function deleteMoneyTxDoc(uid, txId) {
  await deleteDoc(doc(db, 'users', uid, 'moneyTx', txId));
}

// --- KNOWLEDGE HELPERS ---
export async function saveKnowledgeDoc(uid, subcollection, item) {
  await setDoc(doc(db, 'users', uid, subcollection, item.id), item, { merge: true });
}

export async function deleteKnowledgeDoc(uid, subcollection, id) {
  await deleteDoc(doc(db, 'users', uid, subcollection, id));
}

export async function fetchKnowledgeNotesPage(uid, subjectId = null, maxCount = 40) {
  const colRef = collection(db, 'users', uid, 'knowledgeNotes');
  const q = subjectId
    ? query(colRef, where('subjectId', '==', subjectId), limit(maxCount))
    : query(colRef, orderBy('updatedAt', 'desc'), limit(maxCount));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function deleteAllCodingQuestions(uid) {
  const snap = await getDocs(collection(db, 'users', uid, 'codingQuestions'));
  const docs = snap.docs;
  for (let i = 0; i < docs.length; i += 400) {
    const batch = writeBatch(db);
    docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

/**
 * Deletes all user subcollections and resets the user profile.
 */
export async function deleteAllUserData(uid) {
  const subcollections = [
    'habits',
    'days',
    'goals',
    'vision',
    'diary',
    'moneyMeta',
    'moneyTx',
    'knowledgeSubjects',
    'knowledgeTopics',
    'knowledgeNotes',
    'knowledgeMedia',
    'codingQuestions',
  ];
  for (const sub of subcollections) {
    const snap = await getDocs(collection(db, 'users', uid, sub));
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  await updateDoc(doc(db, 'users', uid), {
    startDate: getLocalDateKey(),
    vacationMode: { active: false, startDate: null, endDate: null },
    'stats.badges': [],
  });
}
