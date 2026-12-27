import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Lock,
  Unlock,
  BookOpen,
  Sparkles,
  Search,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useApp } from '../../app/AppContext';
import { decryptDiaryPayload } from '../../lib/crypto';
import { getAdjacentDateKey, parseDateKey } from '../../lib/dates';

const PROMPTS = [
  'What felt quietly meaningful today?',
  'What is something you want to let go of before sleep?',
  'A small moment today worth remembering a year from now:',
  'What gave you energy today, and what drained it?',
  'If today had a chapter title, what would it be?',
];

const DIARY_MOODS = ['Peaceful', 'Grateful', 'Reflective', 'Tired', 'Hopeful', 'Overwhelmed'];

export default function DiaryPage() {
  const {
    diaryDocs,
    todayKey,
    reducedMotion,
    loadDiaryEntries,
    saveDiaryEntry,
    removeDiaryEntry,
  } = useApp();

  const [passphrase, setPassphrase] = useState('');
  const [passInput, setPassInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [activeDate, setActiveDate] = useState(todayKey);

  // Decrypted cache in memory ONLY while unlocked
  const [decryptedMap, setDecryptedMap] = useState({});
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [promptUsed, setPromptUsed] = useState('');
  const [saveState, setSaveState] = useState('saved'); // saved | saving | dirty
  const [searchQuery, setSearchQuery] = useState('');
  const [pageDir, setPageDir] = useState(1);

  const inactivityTimerRef = useRef(null);
  const autosaveTimerRef = useRef(null);

  useEffect(() => {
    loadDiaryEntries();
  }, [loadDiaryEntries]);

  // Lock diary after 5 minutes of inactivity
  const resetInactivity = () => {
    if (!unlocked) return;
    window.clearTimeout(inactivityTimerRef.current);
    inactivityTimerRef.current = window.setTimeout(() => {
      lockDiary();
      toast('Diary locked due to inactivity');
    }, 5 * 60 * 1000);
  };

  useEffect(() => {
    if (!unlocked) return;
    resetInactivity();
    const events = ['mousemove', 'keydown', 'pointerdown'];
    events.forEach((ev) => window.addEventListener(ev, resetInactivity));
    return () => {
      window.clearTimeout(inactivityTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetInactivity));
    };
  }, [unlocked]);

  const lockDiary = () => {
    setUnlocked(false);
    setBookOpen(false);
    setPassphrase('');
    setPassInput('');
    setDecryptedMap({});
    setTitle('');
    setBody('');
    setMood('');
    setTagsText('');
    setSearchQuery('');
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!passInput.trim()) return;

    const nextMap = {};
    // Attempt to decrypt existing entries with this passphrase
    for (const docItem of diaryDocs) {
      if (!docItem.ciphertext) continue;
      try {
        const plain = await decryptDiaryPayload(docItem, passInput);
        nextMap[docItem.date] = plain;
      } catch {
        toast.error('Incorrect passphrase for existing entries.');
        return;
      }
    }

    setPassphrase(passInput);
    setDecryptedMap(nextMap);
    setUnlocked(true);
    setBookOpen(true);
    setPassInput('');
    toast.success('Diary unlocked');
  };

  // Load activeDate fields when activeDate or unlocked changes
  useEffect(() => {
    if (!unlocked) return;
    const entry = decryptedMap[activeDate];
    setTitle(entry?.title || '');
    setBody(entry?.body || '');
    setMood(entry?.mood || '');
    setTagsText((entry?.tags || []).join(', '));
    setPromptUsed(entry?.promptUsed || '');
    setSaveState('saved');
  }, [activeDate, unlocked]);

  // Debounced autosave
  useEffect(() => {
    if (!unlocked || !passphrase) return;
    const existing = decryptedMap[activeDate];
    const currentTags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const hasContent = Boolean(title.trim() || body.trim() || mood || currentTags.length);
    const changed =
      title !== (existing?.title || '') ||
      body !== (existing?.body || '') ||
      mood !== (existing?.mood || '') ||
      currentTags.join(',') !== (existing?.tags || []).join(',');

    if (!changed || !hasContent) return;

    setSaveState('dirty');
    window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(async () => {
      setSaveState('saving');
      const payload = {
        title: title.trim(),
        body,
        mood,
        tags: currentTags,
        promptUsed,
      };
      try {
        await saveDiaryEntry(activeDate, payload, passphrase);
        setDecryptedMap((prev) => ({ ...prev, [activeDate]: payload }));
        setSaveState('saved');
      } catch {
        setSaveState('dirty');
        toast.error('Could not encrypt & save entry');
      }
    }, 1000);

    return () => window.clearTimeout(autosaveTimerRef.current);
  }, [title, body, mood, tagsText, promptUsed, activeDate, unlocked, passphrase]);

  const turnPage = (offset) => {
    setPageDir(offset);
    setActiveDate((prev) => getAdjacentDateKey(prev, offset));
  };

  // "On this day" memories (same MM-DD from previous years)
  const onThisDay = useMemo(() => {
    if (!unlocked) return [];
    const mmdd = activeDate.slice(5);
    return diaryDocs
      .filter((d) => d.monthDay === mmdd && d.date !== activeDate && decryptedMap[d.date])
      .map((d) => ({ date: d.date, ...decryptedMap[d.date] }));
  }, [unlocked, activeDate, diaryDocs, decryptedMap]);

  // Search (only available after unlocking!)
  const searchResults = useMemo(() => {
    if (!unlocked || !searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return Object.entries(decryptedMap)
      .filter(([, val]) => {
        const hay = `${val.title || ''} ${val.body || ''} ${val.mood || ''} ${(val.tags || []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .map(([date, val]) => ({ date, ...val }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [unlocked, searchQuery, decryptedMap]);

  const entryDatesSet = useMemo(() => new Set(diaryDocs.map((d) => d.date)), [diaryDocs]);

  // Locked Book Cover View
  if (!unlocked || !bookOpen) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <div className="rounded-[2rem] border-2 border-[#6e4f3a]/30 bg-gradient-to-br from-[#5c3d2e] to-[#3e2723] text-[#f5efe6] p-8 shadow-2xl relative overflow-hidden space-y-6">
          {/* Ribbon Bookmark */}
          <div className="absolute top-0 right-10 w-6 h-20 bg-[#b84a39] shadow-md rounded-b-sm" />

          <div className="space-y-2 pt-4">
            <p className="text-xs uppercase tracking-[0.2em] text-[#e6ccb2]/80">
              Private Journal
            </p>
            <h2 className="text-3xl font-serif-display font-semibold">Quiet Pages</h2>
            <p className="text-xs text-[#e6ccb2]/80">
              A calm space with no streaks, no targets, and end-to-end device encryption.
            </p>
          </div>

          <div className="rounded-2xl bg-black/25 p-4 text-xs text-[#f5efe6]/90 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              Your passphrase is <strong>never stored</strong>. If you forget it, your encrypted
              diary entries cannot be recovered.
            </span>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3">
            <label className="block text-xs text-[#e6ccb2]">
              {diaryDocs.length > 0
                ? 'Enter your diary passphrase to unlock'
                : 'Create a diary passphrase to begin'}
            </label>
            <input
              type="password"
              required
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              placeholder="Passphrase..."
              className="w-full px-4 py-3 rounded-xl bg-black/30 border border-white/15 text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-amber-300/60"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#e6ccb2] text-[#3e2723] font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95"
            >
              <Unlock className="w-4 h-4" />
              Open Diary
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Bar: Calendar, Search (unlocked only), Lock */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => turnPage(-1)}
            aria-label="Previous day"
            className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={activeDate}
            max={todayKey}
            onChange={(e) => e.target.value && setActiveDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm"
          />
          <button
            type="button"
            onClick={() => turnPage(1)}
            disabled={activeDate >= todayKey}
            aria-label="Next day"
            className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {entryDatesSet.has(activeDate) && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
              Saved
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search unlocked pages..."
              className="pl-8 pr-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs w-44 sm:w-56"
            />
          </div>
          <button
            type="button"
            onClick={lockDiary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium hover:border-[var(--accent)]"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock
          </button>
        </div>
      </div>

      {/* Search Results */}
      {searchQuery.trim() && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {searchResults.length} matching entr{searchResults.length === 1 ? 'y' : 'ies'}
          </p>
          {searchResults.map((r) => (
            <button
              key={r.date}
              type="button"
              onClick={() => {
                setActiveDate(r.date);
                setSearchQuery('');
              }}
              className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--bg-muted)] text-xs flex justify-between"
            >
              <span className="font-medium">{r.title || r.body?.slice(0, 60) || r.date}</span>
              <span className="text-[var(--text-secondary)]">{r.date}</span>
            </button>
          ))}
        </div>
      )}

      {/* Lined Paper Book Page */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeDate}
          initial={reducedMotion ? false : { opacity: 0, x: pageDir * 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reducedMotion ? {} : { opacity: 0, x: -pageDir * 20 }}
          transition={{ duration: 0.22 }}
          className="relative rounded-3xl border border-[var(--border-subtle)] diary-paper shadow-lg overflow-hidden"
        >
          {/* Ribbon Bookmark */}
          <div
            className="absolute top-0 right-8 w-5 h-12 bg-[#b84a39] shadow-sm flex items-end justify-center pb-1"
            title="Bookmark"
          >
            <Bookmark className="w-3 h-3 text-white/90" />
          </div>

          <div className="pl-10 sm:pl-16 pr-6 sm:pr-10 py-8 diary-margin-line ml-4 sm:ml-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {format(parseDateKey(activeDate), 'EEEE, MMMM d, yyyy')}
                </p>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Page title (optional)..."
                  className="font-handwriting text-2xl bg-transparent focus:outline-none w-full mt-1"
                />
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                <span>
                  {saveState === 'saving'
                    ? 'Encrypting...'
                    : saveState === 'dirty'
                    ? 'Unsaved'
                    : 'Encrypted & saved'}
                </span>
                {entryDatesSet.has(activeDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      removeDiaryEntry(activeDate);
                      setTitle('');
                      setBody('');
                      setMood('');
                      setTagsText('');
                    }}
                    aria-label="Delete entry"
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Optional Prompt */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setPromptUsed(PROMPTS[Math.floor(Math.random() * PROMPTS.length)])
                }
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent)]"
              >
                <Sparkles className="w-3 h-3" />
                Gentle prompt
              </button>
              {promptUsed && (
                <span className="text-xs italic text-[var(--text-secondary)]">
                  “{promptUsed}”
                </span>
              )}
            </div>

            <textarea
              rows={11}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write freely. Everything here is encrypted before it leaves your device..."
              className="w-full bg-transparent font-handwriting text-lg leading-[32px] focus:outline-none resize-y"
            />

            {/* Mood & Tags */}
            <div className="pt-2 border-t border-[var(--paper-line)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {DIARY_MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(mood === m ? '' : m)}
                    className={`px-2.5 py-0.5 rounded-full text-xs border ${
                      mood === m
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-transparent'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Tags (comma separated)..."
                className="text-xs px-3 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 focus:outline-none"
              />
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* On This Day Memories */}
      {onThisDay.length > 0 && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
            On This Day
          </h3>
          {onThisDay.map((mem) => (
            <div key={mem.date} className="p-3 rounded-xl bg-[var(--bg-muted)]/50 space-y-1">
              <p className="text-xs font-semibold">{mem.date}</p>
              <p className="font-handwriting text-base">{mem.body?.slice(0, 180)}...</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
