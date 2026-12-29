import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flame, Scissors, ShieldCheck } from 'lucide-react';

/**
 * Ephemeral worry release: NEVER saved to Firestore, localStorage, or logs.
 */
export default function LetItGoView({ reducedMotion = false }) {
  const [worry, setWorry] = useState('');
  const [mode, setMode] = useState(null); // 'burn' | 'tear' | null
  const [released, setReleased] = useState(false);

  const triggerRelease = (action) => {
    if (!worry.trim()) return;
    setMode(action);
    const delay = reducedMotion ? 150 : 950;
    window.setTimeout(() => {
      setWorry('');
      setMode(null);
      setReleased(true);
      window.setTimeout(() => setReleased(false), 2500);
    }, delay);
  };

  return (
    <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] space-y-5">
      <div className="space-y-1">
        <h2 className="text-lg font-serif-display font-semibold">Let It Go</h2>
        <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#3f9468]" />
          Nothing written here is ever saved to Firestore, local storage, or logs.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {mode === 'burn' ? (
          <motion.div
            key="burning"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            animate={
              reducedMotion
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    scale: 0.92,
                    y: -24,
                    filter: 'blur(6px)',
                  }
            }
            transition={{ duration: reducedMotion ? 0.15 : 0.9, ease: 'easeIn' }}
            className="p-6 rounded-2xl border border-amber-500/40 bg-gradient-to-t from-orange-500/20 via-amber-500/10 to-transparent font-handwriting text-lg min-h-[160px]"
          >
            {worry}
          </motion.div>
        ) : mode === 'tear' ? (
          <div key="tearing" className="grid grid-cols-2 gap-2 overflow-hidden min-h-[160px]">
            <motion.div
              initial={reducedMotion ? { opacity: 1 } : { x: 0, rotate: 0, opacity: 1 }}
              animate={reducedMotion ? { opacity: 0 } : { x: -40, rotate: -8, opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.15 : 0.85 }}
              className="p-5 rounded-l-2xl border border-[var(--border-subtle)] diary-paper font-handwriting text-lg overflow-hidden"
            >
              {worry}
            </motion.div>
            <motion.div
              initial={reducedMotion ? { opacity: 1 } : { x: 0, rotate: 0, opacity: 1 }}
              animate={reducedMotion ? { opacity: 0 } : { x: 40, rotate: 8, opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.15 : 0.85 }}
              className="p-5 rounded-r-2xl border border-[var(--border-subtle)] diary-paper font-handwriting text-lg overflow-hidden"
            >
              {worry.slice(Math.floor(worry.length / 2))}
            </motion.div>
          </div>
        ) : (
          <textarea
            key="editor"
            rows={6}
            value={worry}
            onChange={(e) => setWorry(e.target.value)}
            placeholder="Write down whatever is weighing on you..."
            className="w-full p-4 rounded-2xl border border-[var(--border-subtle)] diary-paper font-handwriting text-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        )}
      </AnimatePresence>

      {released && (
        <p className="text-xs text-center text-[#3f9468] font-medium">
          Gone. It was never stored anywhere.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={!worry.trim() || Boolean(mode)}
          onClick={() => triggerRelease('tear')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs font-medium hover:border-[var(--accent)] disabled:opacity-40"
        >
          <Scissors className="w-3.5 h-3.5" />
          Tear Up
        </button>
        <button
          type="button"
          disabled={!worry.trim() || Boolean(mode)}
          onClick={() => triggerRelease('burn')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#ea7b58] to-[#c95f44] text-white text-xs font-semibold shadow-sm disabled:opacity-40"
        >
          <Flame className="w-3.5 h-3.5" />
          Burn & Release
        </button>
      </div>
    </div>
  );
}
