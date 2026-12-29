import { collection, getDocs, doc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';

/**
 * Exports all user data (habits, days, goals, vision, diary) as a JSON object.
 * Note: Diary entries remain encrypted in export for privacy.
 */
export async function exportAllDataAsJSON(uid, profile) {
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
  const payload = {
    exportedAt: new Date().toISOString(),
    version: 1,
    profile: {
      startDate: profile?.startDate,
      preferences: profile?.preferences,
      stats: profile?.stats,
    },
  };

  for (const sub of subcollections) {
    const snap = await getDocs(collection(db, 'users', uid, sub));
    payload[sub] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  return payload;
}

/**
 * Exports habit logs and daily targets as a flat CSV string.
 */
export function exportDaysAsCSV(daysMap, habits) {
  const habitMap = Object.fromEntries(habits.map((h) => [h.id, h]));
  const rows = [['Date', 'Type', 'Title', 'Status', 'Value', 'RestDay', 'Mood']];

  const sortedDates = Object.keys(daysMap).sort();
  for (const dateKey of sortedDates) {
    const day = daysMap[dateKey];
    const rest = day.isRestDay ? 'Yes' : 'No';
    const mood = day.mood ?? '';

    for (const [habitId, log] of Object.entries(day.habitLogs || {})) {
      const title = log.snapshot?.title || habitMap[habitId]?.title || habitId;
      rows.push([
        dateKey,
        'Habit',
        `"${String(title).replace(/"/g, '""')}"`,
        log.status || '',
        log.value ?? '',
        rest,
        mood,
      ]);
    }

    for (const t of day.targets || []) {
      rows.push([
        dateKey,
        'Target',
        `"${String(t.title).replace(/"/g, '""')}"`,
        t.completed ? 'done' : 'pending',
        '',
        rest,
        mood,
      ]);
    }
  }

  return rows.map((r) => r.join(',')).join('\n');
}

/**
 * Imports previously exported JSON data back into Firestore using batched writes.
 */
export async function importDataFromJSON(uid, data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid JSON backup file.');
  }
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
    const items = Array.isArray(data[sub]) ? data[sub] : [];
    for (let i = 0; i < items.length; i += 400) {
      const batch = writeBatch(db);
      items.slice(i, i + 400).forEach((item) => {
        if (!item.id) return;
        const { id, ...rest } = item;
        batch.set(doc(db, 'users', uid, sub, id), rest, { merge: true });
      });
      await batch.commit();
    }
  }
}

export function triggerDownload(filename, content, mimeType = 'application/json') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
