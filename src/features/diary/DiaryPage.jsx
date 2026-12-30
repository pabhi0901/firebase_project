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
  Mail,
  Feather,
  Flame,
  Heart,
  Flower2,
  FolderOpen,
  Printer,
  Palette,
  Eye,
  EyeOff,
  Menu,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useApp } from '../../app/AppContext';
import { decryptDiaryPayload } from '../../lib/crypto';
import { getAdjacentDateKey, parseDateKey } from '../../lib/dates';
import FutureLettersView from './FutureLettersView';
import OneLineView from './OneLineView';
import LetItGoView from './LetItGoView';
import GratitudeJarView from './GratitudeJarView';
import MoodGardenView from './MoodGardenView';
import ChaptersView from './ChaptersView';
import YearBookView from './YearBookView';
import PersonaliseView, {
  INK_COLORS,
  PEN_STYLES,
  COVER_DESIGNS,
} from './PersonaliseView';

const PROMPTS = [
  'What felt quietly meaningful today?',
  'What is something you want to let go of before sleep?',
  'A small moment today worth remembering a year from now:',
  'What gave you energy today, and what drained it?',
  'If today had a chapter title, what would it be?',
];

const DIARY_MOODS = ['Peaceful', 'Grateful', 'Reflective', 'Tired', 'Hopeful', 'Overwhelmed'];

const MENU_ITEMS = [
  { id: 'pages', label: 'Pages', Icon: BookOpen },
  { id: 'oneline', label: 'One Line', Icon: Feather },
  { id: 'letters', label: 'Letters', Icon: Mail },
  { id: 'jar', label: 'Gratitude Jar', Icon: Heart },
  { id: 'garden', label: 'Mood Garden', Icon: Flower2 },
  { id: 'chapters', label: 'Chapters', Icon: FolderOpen },
  { id: 'letitgo', label: 'Let It Go', Icon: Flame },
  { id: 'yearbook', label: 'Year Book', Icon: Printer },
  { id: 'personalise', label: 'Personalise', Icon: Palette },
];

export default function DiaryPage() {
  const {
    profile,
    diaryDocs,
    todayKey,
    reducedMotion,
    updatePreferences,
    loadDiaryEntries,
    saveDiaryEntry,
    saveDiaryLetter,
    saveDiaryOneLine,
    saveDiaryGratitude,
    removeDiaryEntry,
  } = useApp();

  const [diaryTab, setDiaryTab] = useState('pages');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [passInput, setPassInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [activeDate, setActiveDate] = useState(todayKey);

  // Decrypted caches in memory ONLY while unlocked
  const [decryptedMap, setDecryptedMap] = useState({});
  const [decryptedLetters, setDecryptedLetters] = useState({});
  const [decryptedOneLines, setDecryptedOneLines] = useState({});
  const [decryptedGratitude, setDecryptedGratitude] = useState({});

  // Current page editor state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [chapter, setChapter] = useState('');
  const [promptUsed, setPromptUsed] = useState('');
  const [saveState, setSaveState] = useState('saved');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageDir, setPageDir] = useState(1);

  const inactivityTimerRef = useRef(null);
  const autosaveTimerRef = useRef(null);
  const audioCtxRef = useRef(null);

  const stylePrefs = profile?.preferences?.diaryStyle || {
    ink: 'default',
    pen: 'kalam',
    paper: 'lined',
    cover: 'leather',
    sound: false,
  };

  const handleStyleChange = (nextStyle) => {
    updatePreferences({ diaryStyle: nextStyle });
  };

  // Subtle Web Audio API pen-on-paper tick (off by default)
  const playPenSound = () => {
    if (!stylePrefs.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + Math.random() * 140, ctx.currentTime);
      gain.gain.setValueAtTime(0.015, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.03);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.03);
    } catch {
      // Ignore audio errors if blocked
    }
  };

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
    setDecryptedLetters({});
    setDecryptedOneLines({});
    setDecryptedGratitude({});
    setTitle('');
    setBody('');
    setMood('');
    setTagsText('');
    setChapter('');
    setSearchQuery('');
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!passInput.trim()) return;

    const nextMap = {};
    const nextLetters = {};
    const nextOneLines = {};
    const nextGratitude = {};

    for (const docItem of diaryDocs) {
      if (!docItem.ciphertext) continue;
      try {
        const plain = await decryptDiaryPayload(docItem, passInput);
        if (docItem.kind === 'letter') {
          if (!docItem.unlockDate || docItem.unlockDate <= todayKey) {
            nextLetters[docItem.id] = plain;
          }
        } else if (docItem.kind === 'one_line') {
          if (docItem.date) nextOneLines[docItem.date] = plain;
        } else if (docItem.kind === 'gratitude') {
          nextGratitude[docItem.id] = plain;
        } else if (docItem.date) {
          nextMap[docItem.date] = plain;
        }
      } catch {
        toast.error('Incorrect passphrase for existing entries.');
        return;
      }
    }

    setPassphrase(passInput);
    setDecryptedMap(nextMap);
    setDecryptedLetters(nextLetters);
    setDecryptedOneLines(nextOneLines);
    setDecryptedGratitude(nextGratitude);
    setUnlocked(true);
    setBookOpen(true);
    setPassInput('');
    toast.success('Diary unlocked');
  };

  // Keep decrypted caches updated when saving new OneLine or Gratitude
  const handleSaveOneLine = async (dateKey, payload, pass) => {
    await saveDiaryOneLine(dateKey, payload, pass);
    setDecryptedOneLines((prev) => ({ ...prev, [dateKey]: payload }));
  };

  const handleSaveGratitude = async (meta, payload, pass) => {
    await saveDiaryGratitude(meta, payload, pass);
    setDecryptedGratitude((prev) => ({ ...prev, [meta.id]: payload }));
  };

  // Load activeDate fields when activeDate or unlocked changes
  useEffect(() => {
    if (!unlocked) return;
    const entry = decryptedMap[activeDate];
    setTitle(entry?.title || '');
    setBody(entry?.body || '');
    setMood(entry?.mood || '');
    setTagsText((entry?.tags || []).join(', '));
    setChapter(entry?.chapter || '');
    setPromptUsed(entry?.promptUsed || '');
    setSaveState('saved');
  }, [activeDate, unlocked]);

  // Debounced autosave for Pages (NEVER touches Let It Go)
  useEffect(() => {
    if (!unlocked || !passphrase) return;
    const existing = decryptedMap[activeDate];
    const currentTags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const hasContent = Boolean(
      title.trim() || body.trim() || mood || currentTags.length || chapter.trim()
    );
    const changed =
      title !== (existing?.title || '') ||
      body !== (existing?.body || '') ||
      mood !== (existing?.mood || '') ||
      chapter !== (existing?.chapter || '') ||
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
        chapter: chapter.trim(),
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
  }, [title, body, mood, tagsText, chapter, promptUsed, activeDate, unlocked, passphrase]);

  const turnPage = (offset) => {
    setPageDir(offset);
    setActiveDate((prev) => getAdjacentDateKey(prev, offset));
  };

  const pageDocs = useMemo(() => diaryDocs.filter((d) => !d.kind && d.date), [diaryDocs]);
  const letterDocs = useMemo(() => diaryDocs.filter((d) => d.kind === 'letter'), [diaryDocs]);
  const oneLineDocs = useMemo(() => diaryDocs.filter((d) => d.kind === 'one_line'), [diaryDocs]);
  const gratitudeDocs = useMemo(() => diaryDocs.filter((d) => d.kind === 'gratitude'), [diaryDocs]);

  const onThisDay = useMemo(() => {
    if (!unlocked) return [];
    const mmdd = activeDate.slice(5);
    return pageDocs
      .filter((d) => d.monthDay === mmdd && d.date !== activeDate && decryptedMap[d.date])
      .map((d) => ({ date: d.date, ...decryptedMap[d.date] }));
  }, [unlocked, activeDate, pageDocs, decryptedMap]);

  const searchResults = useMemo(() => {
    if (!unlocked || !searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return Object.entries(decryptedMap)
      .filter(([, val]) => {
        const hay = `${val.title || ''} ${val.body || ''} ${val.mood || ''} ${val.chapter || ''} ${(val.tags || []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .map(([date, val]) => ({ date, ...val }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [unlocked, searchQuery, decryptedMap]);

  const entryDatesSet = useMemo(() => new Set(pageDocs.map((d) => d.date)), [pageDocs]);

  const coverDesign = COVER_DESIGNS.find((c) => c.id === stylePrefs.cover) || COVER_DESIGNS[0];
  const penClass = PEN_STYLES.find((p) => p.id === stylePrefs.pen)?.cls || 'font-handwriting';
  const inkHex = INK_COLORS.find((i) => i.id === stylePrefs.ink)?.hex || 'inherit';

  const paperStyleObj =
    stylePrefs.paper === 'night'
      ? { backgroundColor: '#1a1922', color: '#ede7de' }
      : stylePrefs.paper === 'dots'
      ? {
          backgroundColor: 'var(--paper-bg)',
          backgroundImage: 'radial-gradient(var(--paper-line) 1.2px, transparent 1.2px)',
          backgroundSize: '18px 18px',
        }
      : stylePrefs.paper === 'blank'
      ? { backgroundColor: 'var(--paper-bg)' }
      : undefined;

  // Locked Book Cover View (Full-height Tactile Cloth / Leather Journal)
  if (!unlocked || !bookOpen) {
    return (
      <div className="max-w-md mx-auto px-1 sm:px-3 py-1 sm:py-4 min-h-[calc(100dvh-10.5rem)] flex flex-col justify-center">
        <div className="relative">
          {/* Layered paper block peeking out on right & bottom */}
          <div
            aria-hidden="true"
            className="absolute top-2 bottom-2 -right-2 sm:-right-2.5 w-3.5 sm:w-4 rounded-r-xl bg-gradient-to-r from-[#d6c9b4] via-[#efe5d4] to-[#dfd2bd] dark:from-[#342f28] dark:via-[#463f36] dark:to-[#322d26] shadow-md"
          />

          <div
            className={`relative diary-grain rounded-r-3xl rounded-l-lg bg-gradient-to-br ${coverDesign.bg} ${coverDesign.text} p-7 sm:p-9 min-h-[calc(100dvh-11.2rem)] sm:min-h-[560px] flex flex-col justify-between shadow-[0_24px_50px_-14px_rgba(0,0,0,0.65)] overflow-hidden`}
          >
            {/* Book Spine + 3 Raised Spine Bands */}
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-black/45 via-white/5 to-black/25 border-r border-black/30 flex flex-col justify-evenly py-10"
            >
              <span className="h-1.5 w-full bg-white/10 border-y border-black/30" />
              <span className="h-1.5 w-full bg-white/10 border-y border-black/30" />
              <span className="h-1.5 w-full bg-white/10 border-y border-black/30" />
            </div>

            {/* Subtle Blind-Debossed Frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 left-9 rounded-xl border border-black/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            />

            {/* Silk Ribbon Bookmark */}
            <div
              aria-hidden="true"
              className="absolute top-0 right-9 w-6 h-20 bg-gradient-to-b from-[#a83e2f] to-[#7c291e] shadow-md"
              style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)' }}
            />

            <div className="relative pl-5 flex-1 flex flex-col justify-between pt-8 pb-2 gap-8">
              {/* Foil-Stamped Cover Title (no boxy plate) */}
              <div className="mx-auto max-w-[270px] my-auto py-4 text-center space-y-3">
                <p className="text-[9px] uppercase tracking-[0.32em] opacity-65">
                  Ex Libris • Encrypted
                </p>
                <h2 className="text-3xl sm:text-4xl font-serif-display font-semibold tracking-tight drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
                  Quiet Pages
                </h2>
                <div className="flex items-center justify-center gap-2.5 opacity-45" aria-hidden="true">
                  <span className="h-px w-10 bg-current" />
                  <span className="w-1.5 h-1.5 rotate-45 border border-current" />
                  <span className="h-px w-10 bg-current" />
                </div>
                <p className="font-handwriting text-sm opacity-80">
                  Private thoughts, sealed on your device
                </p>
              </div>

              {/* Passphrase Clasp */}
              <form onSubmit={handleUnlock} className="space-y-3 pt-1">
                <label className="block text-[11px] tracking-wide opacity-85 text-center">
                  {diaryDocs.length > 0
                    ? 'Enter your passphrase to unseal'
                    : 'Choose a passphrase to seal this journal'}
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={passInput}
                    onChange={(e) => setPassInput(e.target.value)}
                    placeholder="Passphrase..."
                    className="w-full pl-4 pr-10 py-2.5 rounded-lg bg-black/30 border border-white/15 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#e6ccb2]/60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    aria-label={showPass ? 'Hide passphrase' : 'Show passphrase'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/55 hover:text-white"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#e8d5bc] text-[#2b1d16] font-serif-display font-semibold text-sm flex items-center justify-center gap-2 shadow-md hover:bg-[#efe0cb] transition-colors cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  Open Journal
                </button>

                <p className="text-[10px] leading-relaxed opacity-70 text-center flex items-center justify-center gap-1.5 pt-1">
                  <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" />
                  <span>Passphrase is never stored — forgotten passphrases cannot recover entries.</span>
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentMenu = MENU_ITEMS.find((m) => m.id === diaryTab) || MENU_ITEMS[0];

  return (
    <div className="space-y-2.5 max-w-4xl mx-auto min-h-[calc(100dvh-10.5rem)] flex flex-col">
      {/* Quiet Single-Row Editorial Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 relative">
          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium hover:border-[var(--accent)]"
          >
            <Menu className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{currentMenu.label}</span>
          </button>

          {diaryTab !== 'pages' && (
            <button
              type="button"
              onClick={() => setDiaryTab('pages')}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-1.5"
            >
              ← Write
            </button>
          )}

          {drawerOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setDrawerOpen(false)}
                aria-hidden="true"
              />
              <div className="absolute left-0 top-11 z-40 w-56 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl p-1.5 space-y-0.5">
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-semibold">
                    Journal Index
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="p-0.5 rounded hover:bg-[var(--bg-muted)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {MENU_ITEMS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setDiaryTab(id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-left transition-colors ${
                      diaryTab === id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={lockDiary}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <Lock className="w-3.5 h-3.5" />
          Lock
        </button>
      </div>

      {diaryTab === 'oneline' && (
        <OneLineView
          oneLines={oneLineDocs}
          decryptedOneLines={decryptedOneLines}
          todayKey={todayKey}
          passphrase={passphrase}
          onSaveOneLine={handleSaveOneLine}
        />
      )}

      {diaryTab === 'letters' && (
        <FutureLettersView
          letters={letterDocs}
          decryptedLetters={decryptedLetters}
          todayKey={todayKey}
          passphrase={passphrase}
          reducedMotion={reducedMotion}
          onSaveLetter={saveDiaryLetter}
          onDeleteLetter={removeDiaryEntry}
        />
      )}

      {diaryTab === 'jar' && (
        <GratitudeJarView
          notes={gratitudeDocs}
          decryptedNotes={decryptedGratitude}
          todayKey={todayKey}
          passphrase={passphrase}
          reducedMotion={reducedMotion}
          onSaveNote={handleSaveGratitude}
          onDeleteNote={removeDiaryEntry}
        />
      )}

      {diaryTab === 'garden' && (
        <MoodGardenView
          pages={pageDocs}
          decryptedMap={decryptedMap}
          reducedMotion={reducedMotion}
        />
      )}

      {diaryTab === 'chapters' && (
        <ChaptersView
          pages={pageDocs}
          decryptedMap={decryptedMap}
          onOpenPage={(date) => {
            setActiveDate(date);
            setDiaryTab('pages');
          }}
        />
      )}

      {diaryTab === 'letitgo' && <LetItGoView reducedMotion={reducedMotion} />}

      {diaryTab === 'yearbook' && (
        <YearBookView
          pages={pageDocs}
          oneLines={oneLineDocs}
          gratitudeNotes={gratitudeDocs}
          decryptedMap={decryptedMap}
          decryptedOneLines={decryptedOneLines}
          decryptedGratitude={decryptedGratitude}
          todayKey={todayKey}
        />
      )}

      {diaryTab === 'personalise' && (
        <PersonaliseView stylePrefs={stylePrefs} onChange={handleStyleChange} />
      )}

      {diaryTab === 'pages' && (
        <div className="flex-1 flex flex-col gap-2.5">
          {/* Compact Single-Line Date + Search Strip */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => turnPage(-1)}
                aria-label="Previous day"
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <input
                type="date"
                value={activeDate}
                max={todayKey}
                onChange={(e) => e.target.value && setActiveDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
              />
              <button
                type="button"
                onClick={() => turnPage(1)}
                disabled={activeDate >= todayKey}
                aria-label="Next day"
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40 hover:border-[var(--accent)]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              {entryDatesSet.has(activeDate) && (
                <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] ml-1">
                  Saved
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen((s) => !s)}
              aria-label="Search unlocked pages"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                searchOpen || searchQuery
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>
          </div>

          {(searchOpen || searchQuery.trim()) && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search unlocked pages..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              {searchQuery.trim() && (
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {searchResults.length} matching entr{searchResults.length === 1 ? 'y' : 'ies'}
                  </p>
                  {searchResults.map((r) => (
                    <button
                      key={r.date}
                      type="button"
                      onClick={() => {
                        setActiveDate(r.date);
                        setSearchQuery('');
                        setSearchOpen(false);
                      }}
                      className="w-full text-left p-2 rounded-xl hover:bg-[var(--bg-muted)] text-xs flex justify-between"
                    >
                      <span className="font-medium truncate pr-2">{r.title || r.body?.slice(0, 60) || r.date}</span>
                      <span className="text-[var(--text-secondary)] shrink-0">{r.date}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Full-Height Tactile Open Book Writing Page */}
          <div className={`flex-1 flex flex-col p-1.5 sm:p-2.5 rounded-3xl bg-gradient-to-br ${coverDesign.bg} shadow-[0_24px_48px_-16px_rgba(0,0,0,0.55)] relative`}>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeDate}
                initial={reducedMotion ? false : { opacity: 0, x: pageDir * 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reducedMotion ? {} : { opacity: 0, x: -pageDir * 20 }}
                transition={{ duration: 0.22 }}
                style={paperStyleObj}
                className={`flex-1 flex flex-col relative diary-grain rounded-2xl border border-black/10 ${
                  stylePrefs.paper === 'lined' || !stylePrefs.paper ? 'diary-paper' : ''
                } shadow-inner overflow-hidden`}
              >
                {/* Center Book Gutter Shadow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-black/20 via-black/5 to-transparent"
                />
                {/* Silk Ribbon Bookmark */}
                <div
                  className="absolute top-0 right-5 sm:right-7 w-5 sm:w-6 h-12 sm:h-14 bg-gradient-to-b from-[#a83e2f] to-[#7c291e] shadow-md flex items-end justify-center pb-2"
                  style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)' }}
                  title="Bookmark"
                >
                  <Bookmark className="w-2.5 h-2.5 text-white/90" />
                </div>

                <div className="flex-1 flex flex-col pl-6 sm:pl-12 pr-4 sm:pr-10 py-6 diary-double-margin ml-2 sm:ml-6 space-y-3">
                  {/* Editorial Date & Status Header (clears ribbon bookmark cleanly) */}
                  <div className="pr-10 sm:pr-12 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                      <span className="font-medium tracking-wide uppercase">
                        {format(parseDateKey(activeDate), 'EEEE, MMM d, yyyy')}
                      </span>
                      <span className="opacity-40">•</span>
                      <span className="opacity-80">
                        {saveState === 'saving'
                          ? 'Encrypting...'
                          : saveState === 'dirty'
                          ? 'Unsaved'
                          : 'Encrypted'}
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
                            setChapter('');
                          }}
                          aria-label="Delete entry"
                          className="p-1 rounded-md text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      style={{ color: inkHex }}
                      placeholder="Page title (optional)..."
                      className={`${penClass} text-xl sm:text-2xl bg-transparent focus:outline-none w-full pt-0.5`}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPromptUsed(PROMPTS[Math.floor(Math.random() * PROMPTS.length)])
                      }
                      className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full border border-[var(--paper-line)] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
                    >
                      <Sparkles className="w-3 h-3" />
                      Prompt
                    </button>
                    {promptUsed && (
                      <span className="text-xs italic text-[var(--text-secondary)]">
                        “{promptUsed}”
                      </span>
                    )}
                  </div>

                  <textarea
                    value={body}
                    onKeyDown={playPenSound}
                    onChange={(e) => setBody(e.target.value)}
                    style={{ color: inkHex }}
                    placeholder="Write freely. Everything here is encrypted before it leaves your device..."
                    className={`flex-1 min-h-[240px] w-full bg-transparent ${penClass} text-base sm:text-lg leading-[32px] focus:outline-none resize-none`}
                  />

                  {/* Quiet Stationery Footer */}
                  <div className="pt-3 border-t border-[var(--paper-line)] space-y-2.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] opacity-70 mr-1 shrink-0">
                        Mood
                      </span>
                      {DIARY_MOODS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMood(mood === m ? '' : m)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] shrink-0 transition-colors ${
                            mood === m
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-medium'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-black/5 dark:bg-white/5'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={chapter}
                        onChange={(e) => setChapter(e.target.value)}
                        placeholder="Chapter (e.g. College)"
                        className="text-xs py-1 bg-transparent border-b border-[var(--paper-line)] focus:border-[var(--accent)] focus:outline-none placeholder:text-[var(--text-secondary)]/60"
                      />
                      <input
                        type="text"
                        value={tagsText}
                        onChange={(e) => setTagsText(e.target.value)}
                        placeholder="Tags (comma separated)"
                        className="text-xs py-1 bg-transparent border-b border-[var(--paper-line)] focus:border-[var(--accent)] focus:outline-none placeholder:text-[var(--text-secondary)]/60"
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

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
      )}
    </div>
  );
}
