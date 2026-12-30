import React, { useState, useMemo } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import CustomSelect from '../../components/CustomSelect';
import {
  PLATFORMS,
  DIFFICULTIES,
  CODING_STATUSES,
  detectPlatformFromUrl,
  normalizeLink,
  extractLeetCodeSlug,
} from './codingUtils';
import { getAdjacentDateKey, parseDateKey } from '../../lib/dates';
import { WEEKDAY_LABELS } from '../today/habitTemplates';

export default function CodingModal({
  initialQuestion = null,
  existingQuestions = [],
  todayKey,
  onSave,
  onClose,
}) {
  const [name, setName] = useState(initialQuestion?.name || '');
  const [link, setLink] = useState(initialQuestion?.link || '');
  const [platform, setPlatform] = useState(initialQuestion?.platform || 'LeetCode');
  const [difficulty, setDifficulty] = useState(initialQuestion?.difficulty || 'Medium');
  const [topicsText, setTopicsText] = useState((initialQuestion?.topics || []).join(', '));
  const [status, setStatus] = useState(initialQuestion?.status || 'To solve');
  const [revisionDate, setRevisionDate] = useState(initialQuestion?.revisionDate || '');

  const [revFreq, setRevFreq] = useState(
    initialQuestion?.revisionSchedule?.frequency ||
      initialQuestion?.reminder?.frequency ||
      'once'
  );
  const [revWeekdays, setRevWeekdays] = useState(
    initialQuestion?.revisionSchedule?.weekdays ||
      initialQuestion?.reminder?.weekdays ||
      [parseDateKey(todayKey).getDay()]
  );
  const [revEveryN, setRevEveryN] = useState(
    initialQuestion?.revisionSchedule?.everyN ||
      initialQuestion?.reminder?.everyN ||
      3
  );
  const [revEndDate, setRevEndDate] = useState(
    initialQuestion?.revisionSchedule?.endDate ||
      initialQuestion?.reminder?.endDate ||
      ''
  );

  const duplicateMatch = useMemo(() => {
    const norm = normalizeLink(link);
    if (!norm) return null;
    return existingQuestions.find(
      (q) => !q.deleted && q.id !== initialQuestion?.id && normalizeLink(q.link) === norm
    );
  }, [link, existingQuestions, initialQuestion?.id]);

  const handleLinkChange = (val) => {
    setLink(val);
    if (val.trim()) {
      const detected = detectPlatformFromUrl(val);
      setPlatform(detected);
      // For GFG (no scraping), default to weekly revision starting 7 days from today
      if (!initialQuestion && detected === 'GFG' && !revisionDate) {
        const nextWeek = getAdjacentDateKey(todayKey, 7);
        setRevisionDate(nextWeek);
        setRevFreq('weekly');
        setRevWeekdays([parseDateKey(nextWeek).getDay()]);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const topics = topicsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const isSolved = status === 'Solved' || status === 'Solved with help';

    await onSave({
      ...(initialQuestion || {}),
      id: initialQuestion?.id || `cq_${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      link: link.trim(),
      titleSlug: extractLeetCodeSlug(link) || initialQuestion?.titleSlug || '',
      platform,
      difficulty,
      topics,
      status,
      revisionDate: revisionDate || (revFreq !== 'once' ? todayKey : ''),
      lastSolvedDate:
        initialQuestion?.lastSolvedDate || (isSolved ? todayKey : ''),
      revisionSchedule: {
        frequency: revFreq,
        weekdays: revWeekdays,
        everyN: Math.max(1, Number(revEveryN) || 3),
        endDate: revEndDate,
      },
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={initialQuestion ? 'Edit question' : 'Add question'}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-serif-display font-semibold">
            {initialQuestion ? 'Edit Question' : 'Add Question'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-full hover:bg-[var(--bg-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Question name *
            </label>
            <input
              autoFocus
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Two Sum, LRU Cache"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Link (optional)
            </label>
            <input
              type="url"
              value={link}
              onChange={(e) => handleLinkChange(e.target.value)}
              placeholder="https://leetcode.com/problems/..."
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
            {duplicateMatch && (
              <p className="mt-1.5 text-xs text-amber-600 dark:text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Same link already exists: <strong>{duplicateMatch.name}</strong>
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Platform</label>
              <CustomSelect
                size="sm"
                ariaLabel="Platform"
                value={platform}
                onChange={setPlatform}
                options={PLATFORMS}
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Difficulty</label>
              <CustomSelect
                size="sm"
                ariaLabel="Difficulty"
                value={difficulty}
                onChange={setDifficulty}
                options={DIFFICULTIES}
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Status</label>
              <CustomSelect
                size="sm"
                ariaLabel="Status"
                value={status}
                onChange={setStatus}
                options={CODING_STATUSES}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Topics (comma separated)
            </label>
            <input
              type="text"
              value={topicsText}
              onChange={(e) => setTopicsText(e.target.value)}
              placeholder="Arrays, DP, Graph..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs"
            />
          </div>

          {/* Revision Date & Schedule */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/50 p-3.5 space-y-2.5 text-xs">
            <p className="font-medium text-[var(--text-primary)]">Revision Schedule</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                  Repeat
                </label>
                <CustomSelect
                  size="sm"
                  ariaLabel="Revision repeat"
                  value={revFreq}
                  onChange={(nextFreq) => {
                    setRevFreq(nextFreq);
                    if (nextFreq === 'weekly') {
                      const startDay = parseDateKey(revisionDate || todayKey).getDay();
                      setRevWeekdays((prev) =>
                        prev.includes(startDay) ? prev : [...prev, startDay]
                      );
                    }
                  }}
                  options={[
                    { value: 'once', label: 'Once on date' },
                    { value: 'daily', label: 'Daily' },
                    { value: 'weekly', label: 'Weekly on chosen days' },
                    { value: 'every_n', label: 'Every N days' },
                    { value: 'monthly', label: 'Monthly' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                  {revFreq === 'once' ? 'Revision date (optional)' : 'Start date'}
                </label>
                <input
                  type="date"
                  value={revisionDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRevisionDate(val);
                    if (val && revFreq === 'weekly') {
                      const d = parseDateKey(val).getDay();
                      setRevWeekdays((prev) => (prev.includes(d) ? prev : [...prev, d]));
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                />
              </div>
            </div>

            {revFreq === 'weekly' && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {WEEKDAY_LABELS.map((d) => {
                  const active = revWeekdays.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        setRevWeekdays((prev) =>
                          prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                        )
                      }
                      className={`px-2 py-0.5 rounded-md border ${
                        active
                          ? 'bg-[var(--accent)] text-white border-transparent'
                          : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>
            )}

            {revFreq === 'every_n' && (
              <div className="flex items-center gap-2">
                <span>Every</span>
                <input
                  type="number"
                  min={1}
                  value={revEveryN}
                  onChange={(e) => setRevEveryN(e.target.value)}
                  className="w-16 px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                />
                <span>days</span>
              </div>
            )}

            {revFreq !== 'once' && (
              <div className="flex items-center gap-2">
                <span className="text-[var(--text-secondary)]">End date (optional):</span>
                <input
                  type="date"
                  value={revEndDate}
                  onChange={(e) => setRevEndDate(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
            >
              Save Question
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
