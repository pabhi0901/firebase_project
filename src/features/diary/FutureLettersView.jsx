import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, MailOpen, Send, Trash2 } from 'lucide-react';
import { differenceInCalendarDays } from 'date-fns';
import { getAdjacentDateKey, parseDateKey } from '../../lib/dates';

export default function FutureLettersView({
  letters = [],
  decryptedLetters = {},
  todayKey,
  passphrase,
  reducedMotion = false,
  onSaveLetter,
  onDeleteLetter,
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [unlockDate, setUnlockDate] = useState(() => getAdjacentDateKey(todayKey, 30));
  const [openedId, setOpenedId] = useState(null);
  const [saving, setSaving] = useState(false);

  const minUnlock = getAdjacentDateKey(todayKey, 1);

  const handleSealLetter = async (e) => {
    e.preventDefault();
    if (!body.trim() || !unlockDate || !passphrase) return;
    setSaving(true);
    try {
      await onSaveLetter(
        {
          id: `letter_${crypto.randomUUID().slice(0, 8)}`,
          unlockDate,
          createdDate: todayKey,
        },
        { title: title.trim() || 'Letter to Future Me', body },
        passphrase
      );
      setTitle('');
      setBody('');
    } finally {
      setSaving(false);
    }
  };

  const sortedLetters = [...letters].sort((a, b) =>
    (a.unlockDate || '').localeCompare(b.unlockDate || '')
  );

  return (
    <div className="space-y-6">
      {/* Write a Letter Form */}
      <form
        onSubmit={handleSealLetter}
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4 shadow-[var(--card-shadow)]"
      >
        <div className="space-y-1">
          <h2 className="text-lg font-serif-display font-semibold">Letter to Future Me</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Encrypted with your diary passphrase and sealed until the unlock date you choose.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Letter subject (optional)..."
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs">
            <span className="text-[var(--text-secondary)] shrink-0">Unlock:</span>
            <input
              type="date"
              required
              min={minUnlock}
              value={unlockDate}
              onChange={(e) => setUnlockDate(e.target.value)}
              className="bg-transparent focus:outline-none w-full font-medium"
            />
          </label>
        </div>

        <textarea
          rows={5}
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Dear future me..."
          className="w-full px-4 py-3 rounded-2xl border border-[var(--border-subtle)] diary-paper font-handwriting text-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {saving ? 'Sealing...' : 'Seal & Encrypt Letter'}
          </button>
        </div>
      </form>

      {/* Envelopes List */}
      {sortedLetters.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-secondary)]">
          No letters yet. Write one above and pick a future date to open it.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {sortedLetters.map((letter) => {
            const isLocked = letter.unlockDate > todayKey;
            const daysLeft = differenceInCalendarDays(
              parseDateKey(letter.unlockDate),
              parseDateKey(todayKey)
            );
            const plain = decryptedLetters[letter.id];
            const isOpen = !isLocked && openedId === letter.id;

            return (
              <motion.div
                key={letter.id}
                layout={!reducedMotion}
                className="relative rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] overflow-hidden"
              >
                {isLocked ? (
                  /* Sealed Envelope */
                  <div className="p-6 bg-gradient-to-br from-[#efe5d5] to-[#e4d5be] dark:from-[#262230] dark:to-[#1d1a26] relative space-y-4">
                    {/* CSS Envelope Flap */}
                    <svg
                      viewBox="0 0 200 40"
                      preserveAspectRatio="none"
                      className="w-full h-8 opacity-40"
                      aria-hidden="true"
                    >
                      <path d="M0 0 L100 36 L200 0" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    </svg>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        {/* Wax Seal */}
                        <div className="w-10 h-10 rounded-full bg-[#b84a39] text-white flex items-center justify-center shadow-md shrink-0">
                          <Lock className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-serif-display font-semibold">
                            Sealed Envelope
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            Opens on <strong>{letter.unlockDate}</strong> ({daysLeft}d left)
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteLetter(letter.id)}
                        aria-label="Delete letter"
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Written on {letter.createdDate} • Encrypted until unlock date
                    </p>
                  </div>
                ) : (
                  /* Unlocked Envelope / Readable Letter */
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setOpenedId(isOpen ? null : letter.id)}
                        className="flex items-center gap-3 text-left flex-1"
                      >
                        <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <MailOpen className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-serif-display font-semibold">
                            {plain?.title || 'Letter to Future Me'}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            Written {letter.createdDate} • Unlocked {letter.unlockDate}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteLetter(letter.id)}
                        aria-label="Delete letter"
                        className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {isOpen && plain && (
                      <div className="p-4 rounded-2xl diary-paper border border-[var(--paper-line)] font-handwriting text-lg whitespace-pre-wrap">
                        {plain.body}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
