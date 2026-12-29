import React, { useState, useEffect } from 'react';
import {
  X,
  ExternalLink,
  Edit2,
  Trash2,
  Code,
  History,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import { highlightCodeLines, CODING_STATUSES } from './codingUtils';

export default function CodingDetailDrawer({
  question,
  onClose,
  onSave,
  onEditMeta,
  onDelete,
}) {
  const [approach, setApproach] = useState('');
  const [notes, setNotes] = useState('');
  const [code, setCode] = useState('');
  const [timeComplexity, setTimeComplexity] = useState('');
  const [spaceComplexity, setSpaceComplexity] = useState('');
  const [mistakes, setMistakes] = useState('');
  const [editingCode, setEditingCode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!question) return;
    setApproach(question.approach || '');
    setNotes(question.notes || '');
    setCode(question.code || '');
    setTimeComplexity(question.timeComplexity || '');
    setSpaceComplexity(question.spaceComplexity || '');
    setMistakes(question.mistakes || '');
    setEditingCode(!question.code);
    setConfirmDelete(false);
  }, [question?.id]);

  if (!question) return null;

  const handleSaveDetails = async () => {
    await onSave({
      ...question,
      approach,
      notes,
      code,
      timeComplexity,
      spaceComplexity,
      mistakes,
    });
    toast.success('Details saved');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={question.name}
    >
      <div
        className="w-full sm:max-w-xl h-full overflow-y-auto bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] p-5 sm:p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap text-[11px] text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--accent)]">{question.platform}</span>
              <span>•</span>
              <span>{question.difficulty}</span>
              {question.revisionDate && (
                <>
                  <span>•</span>
                  <span>Next rev: {question.revisionDate}</span>
                </>
              )}
            </div>
            <h2 className="text-xl font-serif-display font-semibold mt-0.5 break-words">
              {question.name}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {question.link && (
              <a
                href={question.link}
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent)]"
                title="Open link"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onEditMeta(question)}
              className="p-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent)]"
              title="Edit info & reminder"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"
              title="Delete question"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-[var(--bg-muted)]"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Delete Confirmation */}
        {confirmDelete && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-center justify-between gap-2 text-xs">
            <span>Delete <strong>{question.name}</strong>?</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onDelete(question);
                  onClose();
                }}
                className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Status Quick Switch */}
        <div className="flex flex-wrap gap-1.5">
          {CODING_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onSave({ ...question, status: st })}
              className={`px-2.5 py-1 rounded-full text-xs border ${
                question.status === st
                  ? 'bg-[var(--accent)] text-white border-transparent font-medium'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Approach & Complexity */}
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Approach
            </label>
            <textarea
              rows={2}
              value={approach}
              onChange={(e) => setApproach(e.target.value)}
              placeholder="Two pointers, monotonic stack, DP state..."
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Time Complexity</label>
              <input
                type="text"
                value={timeComplexity}
                onChange={(e) => setTimeComplexity(e.target.value)}
                placeholder="e.g. O(n log n)"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Space Complexity</label>
              <input
                type="text"
                value={spaceComplexity}
                onChange={(e) => setSpaceComplexity(e.target.value)}
                placeholder="e.g. O(n)"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs font-mono"
              />
            </div>
          </div>

          {/* Code Snippet with Syntax Highlighting */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                <Code className="w-3.5 h-3.5" /> Code Snippet
              </label>
              <button
                type="button"
                onClick={() => setEditingCode((e) => !e)}
                className="text-[11px] text-[var(--accent)] hover:underline"
              >
                {editingCode ? 'Preview Highlighted' : 'Edit Code'}
              </button>
            </div>
            {editingCode ? (
              <textarea
                rows={7}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Paste your solution..."
                className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[#14121b] text-slate-100 font-mono text-xs"
              />
            ) : (
              <pre className="p-3.5 rounded-xl bg-[#14121b] text-slate-100 font-mono text-xs overflow-x-auto border border-white/10">
                {code ? (
                  highlightCodeLines(code).map((lineTokens, lIdx) => (
                    <div key={lIdx} className="leading-relaxed">
                      {lineTokens.map((t, tIdx) => (
                        <span key={tIdx} className={t.className}>{t.text}</span>
                      ))}
                    </div>
                  ))
                ) : (
                  <span className="text-slate-400">No code saved</span>
                )}
              </pre>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Edge cases, intuition..."
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Mistakes Made
            </label>
            <textarea
              rows={2}
              value={mistakes}
              onChange={(e) => setMistakes(e.target.value)}
              placeholder="Off-by-one, missed empty input..."
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs"
            />
          </div>

          <button
            type="button"
            onClick={handleSaveDetails}
            className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" /> Save Details
          </button>
        </div>

        {/* Revision History */}
        <section className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" /> Revision History
          </h3>
          {!(question.revisionHistory || []).length ? (
            <p className="text-xs text-[var(--text-secondary)]">No revisions logged yet.</p>
          ) : (
            <div className="space-y-1.5">
              {[...(question.revisionHistory || [])].reverse().map((rev, idx) => (
                <div
                  key={idx}
                  className="text-xs px-3 py-2 rounded-xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] flex justify-between"
                >
                  <span>
                    {rev.date} • <strong>{rev.rating}</strong>
                  </span>
                  <span className="text-[var(--text-secondary)]">Next: {rev.nextDate}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
