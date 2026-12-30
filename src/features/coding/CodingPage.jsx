import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  ExternalLink,
  Code2,
  RotateCcw,
  BarChart3,
  Flame,
  Clock,
  CheckCircle2,
  Layers,
  RefreshCw,
  Trash2,
  AlertTriangle,
  X,
  SlidersHorizontal,
  ChevronDown,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '../../app/AppContext';
import { getAdjacentDateKey, getRecentDateKeys, getLocalDateKey, parseDateKey } from '../../lib/dates';
import { DIFFICULTIES, CODING_STATUSES, PLATFORMS, isCodingRevisionDue, extractLeetCodeSlug } from './codingUtils';
import CodingModal from './CodingModal';
import CodingDetailDrawer from './CodingDetailDrawer';
import { NumberOdometer } from '../../components/effects/Effects';

const DIFF_COLORS = {
  Easy: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  Medium: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  Hard: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
};

function FilterSelect({ value, onChange, options, label }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) || options[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={label}
        className={`w-full inline-flex items-center justify-between gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-colors ${
          value !== options[0].value
            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
        }`}
      >
        <span className="truncate">{current.label}</span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute left-0 mt-1.5 min-w-[160px] w-full sm:w-44 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl p-1.5 z-40 space-y-0.5">
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default function CodingPage() {
  const {
    todayKey,
    profile,
    reducedMotion,
    codingQuestions,
    loadCodingQuestions,
    upsertCodingQuestion,
    removeCodingQuestion,
    updatePreferences,
  } = useApp();

  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncFromDate, setSyncFromDate] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [syncSummary, setSyncSummary] = useState(null);
  const [confirmDeleteQ, setConfirmDeleteQ] = useState(null);

  const [tab, setTab] = useState('questions'); // questions | revision | progress
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [drawerQuestionId, setDrawerQuestionId] = useState(null);

  // Filters & sort
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDiff, setFilterDiff] = useState('all');
  const [filterPlatform, setFilterPlatform] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [groupByTopic, setGroupByTopic] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Revision feedback prompt & day-wise view state
  const [revisionViewDate, setRevisionViewDate] = useState(todayKey);
  const [revisingQuestion, setRevisingQuestion] = useState(null);
  const [nextRevDate, setNextRevDate] = useState('');
  const [revRating, setRevRating] = useState('Okay');

  useEffect(() => {
    loadCodingQuestions();
  }, [loadCodingQuestions]);

  const activeQuestions = useMemo(
    () => codingQuestions.filter((q) => !q.deleted),
    [codingQuestions]
  );

  const drawerQuestion = useMemo(
    () => activeQuestions.find((q) => q.id === drawerQuestionId) || null,
    [activeQuestions, drawerQuestionId]
  );

  // Questions list filtering & sorting
  const filteredQuestions = useMemo(() => {
    let list = activeQuestions.filter((q) => {
      if (filterStatus !== 'all' && q.status !== filterStatus) return false;
      if (filterDiff !== 'all' && q.difficulty !== filterDiff) return false;
      if (filterPlatform !== 'all' && q.platform !== filterPlatform) return false;
      if (search.trim()) {
        const hay = `${q.name} ${q.platform} ${(q.topics || []).join(' ')}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });

    const diffRank = { Easy: 1, Medium: 2, Hard: 3 };
    list = [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'difficulty') return (diffRank[a.difficulty] || 2) - (diffRank[b.difficulty] || 2);
      if (sortBy === 'revision') {
        return (a.revisionDate || '9999-99-99').localeCompare(b.revisionDate || '9999-99-99');
      }
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
    return list;
  }, [activeQuestions, filterStatus, filterDiff, filterPlatform, search, sortBy]);

  const groupedByTopic = useMemo(() => {
    const map = {};
    for (const q of filteredQuestions) {
      const topics = q.topics?.length ? q.topics : ['Uncategorized'];
      for (const t of topics) {
        if (!map[t]) map[t] = [];
        map[t].push(q);
      }
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredQuestions]);

  // Revision queues (never silently removed or auto-marked Missed)
  const dueOnViewDate = useMemo(
    () => activeQuestions.filter((q) => isCodingRevisionDue(q, revisionViewDate)),
    [activeQuestions, revisionViewDate]
  );
  const dueToday = useMemo(
    () => activeQuestions.filter((q) => isCodingRevisionDue(q, todayKey)),
    [activeQuestions, todayKey]
  );
  const overdue = useMemo(
    () =>
      activeQuestions.filter(
        (q) =>
          (!q.revisionSchedule?.frequency || q.revisionSchedule.frequency === 'once') &&
          q.revisionDate &&
          q.revisionDate < todayKey
      ),
    [activeQuestions, todayKey]
  );

  const upcomingDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => getAdjacentDateKey(todayKey, i)),
    [todayKey]
  );

  const openRevisedPrompt = (q) => {
    setRevisingQuestion(q);
    setRevRating('Okay');
    setNextRevDate(getAdjacentDateKey(todayKey, 3));
  };

  const confirmRevised = async (e) => {
    e.preventDefault();
    if (!revisingQuestion || !nextRevDate) return;
    const history = [
      ...(revisingQuestion.revisionHistory || []),
      { date: todayKey, rating: revRating, nextDate: nextRevDate },
    ];
    await upsertCodingQuestion({
      ...revisingQuestion,
      lastSolvedDate: todayKey,
      revisionDate: nextRevDate,
      status: revisingQuestion.status === 'Needs revision' ? 'Solved' : revisingQuestion.status,
      revisionHistory: history,
    });
    setRevisingQuestion(null);
    toast.success(`Revised! Next review on ${nextRevDate}`);
  };

  const handleSnooze = async (q) => {
    const next = getAdjacentDateKey(todayKey, 1);
    await upsertCodingQuestion({ ...q, revisionDate: next });
    toast(`Snoozed to ${next}`);
  };

  const handleSkip = async (q) => {
    const next = getAdjacentDateKey(todayKey, 2);
    await upsertCodingQuestion({ ...q, revisionDate: next });
    toast(`Skipped for now — rescheduled to ${next}`);
  };

  // Progress & Analytics
  const progress = useMemo(() => {
    const solved = activeQuestions.filter(
      (q) => q.status === 'Solved' || q.status === 'Solved with help'
    );
    const diffSplit = { Easy: 0, Medium: 0, Hard: 0 };
    solved.forEach((q) => {
      if (diffSplit[q.difficulty] !== undefined) diffSplit[q.difficulty] += 1;
    });

    const topicMap = {};
    for (const q of activeQuestions) {
      for (const t of q.topics || []) {
        if (!topicMap[t]) topicMap[t] = { topic: t, total: 0, solved: 0 };
        topicMap[t].total += 1;
        if (q.status === 'Solved' || q.status === 'Solved with help') {
          topicMap[t].solved += 1;
        }
      }
    }
    const topicStats = Object.values(topicMap)
      .map((t) => ({ ...t, pct: Math.round((t.solved / t.total) * 100) }))
      .sort((a, b) => b.pct - a.pct);

    const activeDates = new Set();
    let totalRevisions = 0;
    for (const q of activeQuestions) {
      if (q.lastSolvedDate) activeDates.add(q.lastSolvedDate);
      for (const r of q.revisionHistory || []) {
        activeDates.add(r.date);
        totalRevisions += 1;
      }
    }

    // Coding streak
    let streak = 0;
    let cursor = todayKey;
    while (activeDates.has(cursor)) {
      streak += 1;
      cursor = getAdjacentDateKey(cursor, -1);
    }

    const heatmap = getRecentDateKeys(todayKey, 84, profile?.startDate).map((d) => ({
      date: d,
      active: activeDates.has(d),
    }));

    return {
      solvedCount: solved.length,
      totalCount: activeQuestions.length,
      diffSplit,
      strengths: topicStats.slice(0, 3),
      weakAreas: [...topicStats].reverse().slice(0, 3),
      streak,
      totalRevisions,
      heatmap,
    };
  }, [activeQuestions, todayKey, profile?.startDate]);

  const renderQuestionRow = (q) => (
    <div
      key={q.id}
      onClick={() => setDrawerQuestionId(q.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setDrawerQuestionId(q.id);
        }
      }}
      className="flex items-center justify-between gap-2.5 p-3 sm:p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/60 transition-colors cursor-pointer min-w-0 overflow-hidden"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm font-semibold break-words">{q.name}</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${DIFF_COLORS[q.difficulty] || ''}`}>
            {q.difficulty}
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)]">
            {q.status}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] flex-wrap">
          {(q.topics || []).slice(0, 3).map((t) => (
            <span key={t} className="text-[var(--accent)]">#{t}</span>
          ))}
          {q.revisionDate && <span>Next rev: {q.revisionDate}</span>}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {q.link && (
          <a
            href={q.link}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Open ${q.name}`}
            className="p-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent)]"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
        {confirmDeleteQ?.id === q.id ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1.5 text-xs"
          >
            <button
              type="button"
              onClick={() => {
                removeCodingQuestion(q);
                setConfirmDeleteQ(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteQ(null)}
              className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setConfirmDeleteQ(q);
            }}
            aria-label={`Delete ${q.name}`}
            className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  const openSyncPanel = () => {
    const lastIso = profile?.preferences?.leetcodeLastSync;
    const defaultDate = lastIso
      ? getLocalDateKey(new Date(lastIso))
      : getAdjacentDateKey(todayKey, -7);
    setSyncFromDate(defaultDate > todayKey ? todayKey : defaultDate);
    setSyncError('');
    setSyncModalOpen(true);
  };

  const handleSyncLeetCode = async (e) => {
    e?.preventDefault();
    const username = profile?.preferences?.leetcodeUsername?.trim();
    if (!username) {
      setSyncError('Set your LeetCode username in Settings first.');
      toast.error('Set your LeetCode username in Settings first.');
      return;
    }
    const fromDate = syncFromDate || getAdjacentDateKey(todayKey, -7);
    if (fromDate > todayKey) {
      setSyncError('Future dates are not allowed.');
      return;
    }

    setSyncing(true);
    setSyncError('');
    setSyncSummary(null);

    try {
      const res = await fetch(`/api/leetcode?username=${encodeURIComponent(username)}`);
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error('Sync API did not return JSON. Make sure you are on Vercel or Vite dev server.');
      }
      if (!res.ok) {
        throw new Error(data?.error || 'LeetCode sync failed.');
      }

      const submissions = data.submissions || [];
      // Includes deleted LeetCode questions so sync does not re-add them
      const existingSlugs = new Set(
        codingQuestions
          .map((q) => (q.titleSlug || extractLeetCodeSlug(q.link)).toLowerCase())
          .filter(Boolean)
      );

      let added = 0;
      let alreadySaved = 0;
      let beforeDate = 0;
      let oldestDate = null;
      const seenBatch = new Set();

      for (const sub of submissions) {
        const slug = (sub.titleSlug || '').toLowerCase();
        if (!slug) continue;

        const solvedDate = sub.timestamp
          ? getLocalDateKey(new Date(Number(sub.timestamp) * 1000))
          : todayKey;

        if (!oldestDate || solvedDate < oldestDate) {
          oldestDate = solvedDate;
        }

        if (solvedDate < fromDate) {
          beforeDate += 1;
          continue;
        }

        if (existingSlugs.has(slug) || seenBatch.has(slug)) {
          alreadySaved += 1;
          continue;
        }

        seenBatch.add(slug);
        const firstRev = getAdjacentDateKey(solvedDate, 7);
        const weekday = parseDateKey(firstRev).getDay();

        await upsertCodingQuestion({
          id: `cq_${crypto.randomUUID().slice(0, 8)}`,
          name: sub.title,
          link: `https://leetcode.com/problems/${sub.titleSlug}/`,
          titleSlug: slug,
          platform: 'LeetCode',
          difficulty: sub.difficulty || 'Medium',
          topics: Array.isArray(sub.topics) ? sub.topics : [],
          status: 'Solved',
          lastSolvedDate: solvedDate,
          revisionDate: firstRev,
          revisionSchedule: {
            frequency: 'weekly',
            weekdays: [weekday],
            everyN: 7,
            endDate: '',
          },
        });
        added += 1;
      }

      const oldestWarning =
        submissions.length >= 20 && oldestDate && oldestDate >= fromDate;

      setSyncSummary({ added, alreadySaved, beforeDate, oldestWarning });
      await updatePreferences({ leetcodeLastSync: new Date().toISOString() });
      toast.success(`${added} added, ${alreadySaved} already saved, ${beforeDate} before selected date`);
    } catch (err) {
      const msg = err?.message || 'Could not sync LeetCode.';
      setSyncError(msg);
      toast.error(msg);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header: 3 Tabs + Sync LeetCode + Add Question */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--bg-muted)] max-w-full overflow-x-auto no-scrollbar">
          {[
            { id: 'questions', label: 'Questions', Icon: Code2 },
            { id: 'revision', label: `Revision (${dueToday.length + overdue.length})`, Icon: RotateCcw },
            { id: 'progress', label: 'Progress', Icon: BarChart3 },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                tab === id ? 'bg-[var(--bg-surface)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openSyncPanel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium hover:border-[var(--accent)]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sync LeetCode
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingQuestion(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> Add question
          </button>
        </div>
      </div>

      {/* Sync from Date Panel */}
      {syncModalOpen && (
        <form
          onSubmit={handleSyncLeetCode}
          className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Sync LeetCode from Date</h2>
            <button
              type="button"
              onClick={() => setSyncModalOpen(false)}
              className="p-1 rounded-full hover:bg-[var(--bg-muted)]"
              aria-label="Close sync panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[var(--text-secondary)]">
            LeetCode sync can only check your latest 20 accepted submissions.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2">
              <span className="text-[var(--text-secondary)]">From date:</span>
              <input
                type="date"
                required
                max={todayKey}
                value={syncFromDate}
                onChange={(e) => setSyncFromDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] font-medium"
              />
            </label>
            <button
              type="submit"
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--accent)] text-white font-semibold disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Sync'}
            </button>
          </div>

          {syncError && <p className="text-rose-500 font-medium">{syncError}</p>}

          {syncSummary && (
            <div className="space-y-1.5">
              <p className="font-medium text-[var(--text-primary)]">
                {syncSummary.added} added, {syncSummary.alreadySaved} already saved,{' '}
                {syncSummary.beforeDate} before selected date
              </p>
              {syncSummary.oldestWarning && (
                <p className="text-amber-600 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  20 submissions returned and all are on or after your selected date — some older problems may be missing.
                </p>
              )}
            </div>
          )}

          {profile?.preferences?.leetcodeLastSync && (
            <p className="text-[var(--text-secondary)]">
              Last synced: {new Date(profile.preferences.leetcodeLastSync).toLocaleString()}
            </p>
          )}
        </form>
      )}

      {/* TAB 1: QUESTIONS */}
      {tab === 'questions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions or topics..."
                className="w-full pl-8 pr-3 py-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowMobileFilters((f) => !f)}
              className={`sm:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-medium ${
                showMobileFilters || filterStatus !== 'all' || filterDiff !== 'all' || filterPlatform !== 'all' || groupByTopic
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filters
            </button>

            <div
              className={`${
                showMobileFilters ? 'grid grid-cols-2 w-full pt-1' : 'hidden'
              } sm:flex sm:flex-wrap items-center gap-2`}
            >
              <FilterSelect
                label="Filter by status"
                value={filterStatus}
                onChange={setFilterStatus}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  ...CODING_STATUSES.map((s) => ({ value: s, label: s })),
                ]}
              />

              <FilterSelect
                label="Filter by difficulty"
                value={filterDiff}
                onChange={setFilterDiff}
                options={[
                  { value: 'all', label: 'All Difficulty' },
                  ...DIFFICULTIES.map((d) => ({ value: d, label: d })),
                ]}
              />

              <FilterSelect
                label="Filter by platform"
                value={filterPlatform}
                onChange={setFilterPlatform}
                options={[
                  { value: 'all', label: 'All Platforms' },
                  ...PLATFORMS.map((p) => ({ value: p, label: p })),
                ]}
              />

              <FilterSelect
                label="Sort questions"
                value={sortBy}
                onChange={setSortBy}
                options={[
                  { value: 'newest', label: 'Sort: Recent' },
                  { value: 'revision', label: 'Sort: Next Revision' },
                  { value: 'difficulty', label: 'Sort: Difficulty' },
                  { value: 'name', label: 'Sort: Name' },
                ]}
              />

              <button
                type="button"
                onClick={() => setGroupByTopic((g) => !g)}
                className={`col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full border text-xs ${
                  groupByTopic
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Group by topic
              </button>
            </div>
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] p-10 text-center text-xs text-[var(--text-secondary)]">
              No coding questions here yet. Click <strong>Add question</strong> to track your first problem.
            </div>
          ) : groupByTopic ? (
            <div className="space-y-5">
              {groupedByTopic.map(([topic, items]) => (
                <section key={topic} className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] px-1">
                    {topic} ({items.length})
                  </h3>
                  <div className="space-y-2">{items.map(renderQuestionRow)}</div>
                </section>
              ))}
            </div>
          ) : (
            <div className="space-y-2">{filteredQuestions.map(renderQuestionRow)}</div>
          )}
        </div>
      )}

      {/* TAB 2: REVISION (Day-wise + Overdue) */}
      {tab === 'revision' && (
        <div className="space-y-6">
          {/* Day-wise Selector */}
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Day-wise Revision Schedule
              </p>
              <input
                type="date"
                value={revisionViewDate}
                onChange={(e) => e.target.value && setRevisionViewDate(e.target.value)}
                aria-label="Pick revision date"
                className="px-2.5 py-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs font-medium"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {upcomingDays.map((dKey) => {
                const count = activeQuestions.filter((q) => isCodingRevisionDue(q, dKey)).length;
                const active = revisionViewDate === dKey;
                return (
                  <button
                    key={dKey}
                    type="button"
                    onClick={() => setRevisionViewDate(dKey)}
                    className={`shrink-0 px-3 py-1.5 rounded-2xl border text-xs transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-white border-transparent font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-base)]/60 text-[var(--text-secondary)]'
                    }`}
                  >
                    <span>{dKey === todayKey ? 'Today' : dKey.slice(5)}</span>
                    {count > 0 && (
                      <span className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] ${active ? 'bg-white/25' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Revised Rating Prompt Modal */}
          {revisingQuestion && (
            <form
              onSubmit={confirmRevised}
              className="rounded-3xl border border-[var(--accent)] bg-[var(--bg-surface)] p-5 shadow-lg space-y-3"
            >
              <p className="text-sm font-semibold">
                How did <strong>{revisingQuestion.name}</strong> feel?
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Easy', days: 7 },
                  { label: 'Okay', days: 3 },
                  { label: 'Hard', days: 1 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setRevRating(opt.label);
                      setNextRevDate(getAdjacentDateKey(todayKey, opt.days));
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border ${
                      revRating === opt.label
                        ? 'bg-[var(--accent)] text-white border-transparent'
                        : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    {opt.label} (+{opt.days}d)
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span>Next revision date:</span>
                <input
                  type="date"
                  required
                  value={nextRevDate}
                  onChange={(e) => setNextRevDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#3f9468] text-white font-semibold"
                >
                  Save Revision
                </button>
                <button
                  type="button"
                  onClick={() => setRevisingQuestion(null)}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {[
            {
              title: revisionViewDate === todayKey ? 'Due Today' : `Scheduled for ${revisionViewDate}`,
              items: dueOnViewDate,
              empty: `Nothing scheduled for ${revisionViewDate}.`,
            },
            {
              title: 'Overdue (never auto-removed)',
              items: overdue,
              empty: 'No overdue revisions.',
            },
          ].map((sec) => (
            <section key={sec.title} className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {sec.title} ({sec.items.length})
              </h2>
              {sec.items.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">{sec.empty}</p>
              ) : (
                <div className="space-y-2">
                  {sec.items.map((q) => (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0 overflow-hidden"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setDrawerQuestionId(q.id)}
                            className="text-sm font-semibold hover:text-[var(--accent)] text-left break-words"
                          >
                            {q.name}
                          </button>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full ${DIFF_COLORS[q.difficulty] || ''}`}>
                            {q.difficulty}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {q.revisionSchedule?.frequency && q.revisionSchedule.frequency !== 'once'
                            ? `Repeat: ${q.revisionSchedule.frequency}`
                            : `Due: ${q.revisionDate}`}
                          {q.lastSolvedDate ? ` • Last solved: ${q.lastSolvedDate}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs shrink-0">
                        {q.link && (
                          <a
                            href={q.link}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-xl border border-[var(--border-subtle)] inline-flex items-center gap-1"
                          >
                            Open <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openRevisedPrompt(q)}
                          className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Revised
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSnooze(q)}
                          className="px-2.5 py-1 rounded-xl bg-[var(--bg-muted)] inline-flex items-center gap-1"
                        >
                          <Clock className="w-3 h-3" /> Snooze
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSkip(q)}
                          className="px-2.5 py-1 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                        >
                          Skip
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* TAB 3: PROGRESS */}
      {tab === 'progress' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-secondary)]">Solved</p>
              <p className="text-2xl font-bold mt-1">
                <NumberOdometer value={progress.solvedCount} reducedMotion={reducedMotion} />
                <span className="text-xs font-normal text-[var(--text-secondary)]">
                  {' '}
                  / {progress.totalCount}
                </span>
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-secondary)]">Coding Streak</p>
              <p className="text-2xl font-bold mt-1 text-[var(--accent)] flex items-center gap-1">
                <Flame className="w-5 h-5" />
                <NumberOdometer value={progress.streak} suffix="d" reducedMotion={reducedMotion} />
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-secondary)]">Revisions Completed</p>
              <p className="text-2xl font-bold mt-1">
                <NumberOdometer value={progress.totalRevisions} reducedMotion={reducedMotion} />
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-secondary)]">Difficulty Split</p>
              <p className="text-xs font-medium mt-2 space-x-2">
                <span className="text-emerald-600">E: {progress.diffSplit.Easy}</span>
                <span className="text-amber-600">M: {progress.diffSplit.Medium}</span>
                <span className="text-rose-600">H: {progress.diffSplit.Hard}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold">Topic Strengths</h3>
              {progress.strengths.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">Add topics to questions to see strengths.</p>
              ) : (
                progress.strengths.map((t) => (
                  <div key={t.topic} className="flex justify-between text-xs">
                    <span>{t.topic}</span>
                    <span className="font-semibold text-emerald-600">{t.pct}% ({t.solved}/{t.total})</span>
                  </div>
                ))
              )}
            </section>

            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold">Weak Areas</h3>
              {progress.weakAreas.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No weak areas flagged yet.</p>
              ) : (
                progress.weakAreas.map((t) => (
                  <div key={t.topic} className="flex justify-between text-xs">
                    <span>{t.topic}</span>
                    <span className="font-semibold text-amber-600">{t.pct}% ({t.solved}/{t.total})</span>
                  </div>
                ))
              )}
            </section>
          </div>

          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h3 className="text-sm font-semibold">12-Week Coding Activity</h3>
            <div className="grid grid-cols-12 sm:grid-cols-21 gap-1.5">
              {progress.heatmap.map((d) => (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.active ? 'Active' : 'No activity'}`}
                  className={`h-4 rounded-xs ${
                    d.active ? 'bg-[#ea7b58]' : 'bg-[var(--bg-muted)]'
                  }`}
                />
              ))}
            </div>
          </section>
        </div>
      )}

      {modalOpen && (
        <CodingModal
          initialQuestion={editingQuestion}
          existingQuestions={codingQuestions}
          todayKey={todayKey}
          onSave={upsertCodingQuestion}
          onClose={() => setModalOpen(false)}
        />
      )}

      <CodingDetailDrawer
        question={drawerQuestion}
        onClose={() => setDrawerQuestionId(null)}
        onSave={upsertCodingQuestion}
        onEditMeta={(q) => {
          setEditingQuestion(q);
          setModalOpen(true);
        }}
        onDelete={removeCodingQuestion}
      />
    </div>
  );
}
