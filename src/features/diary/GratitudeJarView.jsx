import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Plus, Shuffle, Trash2 } from 'lucide-react';

const NOTE_COLORS = ['#ea7b58', '#3f9468', '#4e8be6', '#e5a34d', '#9e6ca1'];

export default function GratitudeJarView({
  notes = [],
  decryptedNotes = {},
  todayKey,
  passphrase,
  reducedMotion = false,
  onSaveNote,
  onDeleteNote,
}) {
  const [text, setText] = useState('');
  const [pulledId, setPulledId] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!text.trim() || !passphrase) return;
    setSaving(true);
    try {
      await onSaveNote(
        { id: `grat_${crypto.randomUUID().slice(0, 8)}`, createdDate: todayKey },
        { note: text.trim() },
        passphrase
      );
      setText('');
    } finally {
      setSaving(false);
    }
  };

  const pullRandom = () => {
    if (!notes.length) return;
    const pick = notes[Math.floor(Math.random() * notes.length)];
    setPulledId(pick.id);
  };

  const pulledNote = pulledId ? notes.find((n) => n.id === pulledId) : null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      {/* Left: SVG Jar + Random Pull */}
      <div className="md:col-span-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] flex flex-col items-center text-center space-y-4">
        <svg viewBox="0 0 140 160" className="w-36 h-40" aria-hidden="true">
          {/* Lid */}
          <rect x="42" y="10" width="56" height="12" rx="4" fill="#d97757" opacity="0.85" />
          {/* Jar Body */}
          <rect
            x="24"
            y="24"
            width="92"
            height="124"
            rx="22"
            fill="var(--bg-muted)"
            fillOpacity="0.45"
            stroke="var(--border-subtle)"
            strokeWidth="3"
          />
          {/* Folded Paper Notes Inside */}
          {notes.slice(0, 18).map((n, i) => {
            const x = 36 + (i % 4) * 18;
            const y = 122 - Math.floor(i / 4) * 16;
            const rot = ((i * 23) % 30) - 15;
            return (
              <rect
                key={n.id}
                x={x}
                y={y}
                width="14"
                height="10"
                rx="2"
                fill={NOTE_COLORS[i % NOTE_COLORS.length]}
                transform={`rotate(${rot} ${x + 7} ${y + 5})`}
                opacity="0.88"
              />
            );
          })}
        </svg>

        <div>
          <p className="text-sm font-semibold">{notes.length} good moments saved</p>
          <p className="text-xs text-[var(--text-secondary)]">Encrypted inside your jar</p>
        </div>

        <button
          type="button"
          disabled={!notes.length}
          onClick={pullRandom}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold disabled:opacity-40"
        >
          <Shuffle className="w-3.5 h-3.5" />
          Pull Random Moment
        </button>

        <AnimatePresence mode="wait">
          {pulledNote && decryptedNotes[pulledNote.id] && (
            <motion.div
              key={pulledNote.id}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? {} : { opacity: 0 }}
              className="w-full p-4 rounded-2xl diary-paper border border-[var(--paper-line)] text-left space-y-1"
            >
              <p className="text-[10px] text-[var(--accent)] font-semibold flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> {pulledNote.createdDate}
              </p>
              <p className="font-handwriting text-lg">{decryptedNotes[pulledNote.id].note}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right: Add + Recent Notes */}
      <div className="md:col-span-7 space-y-4">
        <form
          onSubmit={handleAdd}
          className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] space-y-3"
        >
          <h2 className="text-lg font-serif-display font-semibold">Add a Good Moment</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="A small kindness, a warm coffee, a win..."
              className="flex-1 px-4 py-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={saving || !text.trim()}
              className="inline-flex items-center gap-1 px-4 py-2.5 rounded-2xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Drop In
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {notes.map((n) => (
            <div
              key={n.id}
              className="flex items-start justify-between gap-2 p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              <div>
                <p className="text-[11px] text-[var(--text-secondary)]">{n.createdDate}</p>
                <p className="font-handwriting text-base">
                  {decryptedNotes[n.id]?.note || '...'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteNote(n.id)}
                aria-label="Delete gratitude note"
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
