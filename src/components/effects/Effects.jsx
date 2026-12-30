import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Edit2, SkipForward, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * 1. Dark Mode Wipe: smooth circular wipe overlay when switching themes.
 */
export function DarkModeWipe({ active, targetTheme, reducedMotion }) {
  if (reducedMotion) return null;
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="theme-wipe"
          initial={{ clipPath: 'circle(0% at 92% 8%)', opacity: 0.9 }}
          animate={{ clipPath: 'circle(150% at 92% 8%)', opacity: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-0 z-[100]"
          style={{
            backgroundColor: targetTheme === 'dark' ? '#151412' : '#faf7f2',
          }}
        />
      )}
    </AnimatePresence>
  );
}

/**
 * 2. Number Odometer: smooth animated numeric counter for streaks and stats.
 */
export function NumberOdometer({ value, suffix = '', className = '', reducedMotion = false }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }
    const start = Number(prevRef.current) || 0;
    const end = Number(value) || 0;
    if (start === end) return;

    const duration = 420;
    const startTime = performance.now();
    let raf;

    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        prevRef.current = end;
      }
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reducedMotion]);

  return (
    <span className={`tabular-nums ${className}`}>
      {display}
      {suffix}
    </span>
  );
}

/**
 * 3. Text Decode: decodes greeting text once per browser visit.
 */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export function TextDecode({ text, sessionKey = 'bloom_greeting_decoded', reducedMotion = false }) {
  const [output, setOutput] = useState(text);

  useEffect(() => {
    if (reducedMotion) {
      setOutput(text);
      return;
    }
    if (sessionStorage.getItem(sessionKey) === '1') {
      setOutput(text);
      return;
    }

    let frame = 0;
    const totalFrames = Math.max(12, text.length);
    const id = window.setInterval(() => {
      frame += 1;
      const revealed = Math.floor((frame / totalFrames) * text.length);
      const next = text
        .split('')
        .map((ch, idx) => {
          if (ch === ' ') return ' ';
          if (idx <= revealed) return ch;
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        })
        .join('');
      setOutput(next);
      if (frame >= totalFrames) {
        window.clearInterval(id);
        setOutput(text);
        sessionStorage.setItem(sessionKey, '1');
      }
    }, 28);

    return () => window.clearInterval(id);
  }, [text, sessionKey, reducedMotion]);

  return <span>{output}</span>;
}

/**
 * 4. Checkmark Draw: animated SVG stroke checkmark on completion.
 */
export function CheckmarkDraw({ checked, reducedMotion = false, className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {checked && (
        <motion.path
          d="M5 13l4 4L19 7"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reducedMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: reducedMotion ? 0 : 0.28, ease: 'easeOut' }}
        />
      )}
    </svg>
  );
}

/**
 * 5. Drag Lift: wraps draggable cards with subtle elevation when dragging.
 */
export function DragLift({ isDragging, children, reducedMotion = false }) {
  return (
    <div
      className={`transition-transform ${
        isDragging && !reducedMotion
          ? 'scale-[1.02] shadow-xl ring-2 ring-[var(--accent)]/40 z-20'
          : ''
      }`}
    >
      {children}
    </div>
  );
}

/**
 * 6. Avatar Fan-out: profile avatar with fanned-out quick action pills.
 */
export function AvatarFanOut({ user, actions = [], reducedMotion = false }) {
  const [open, setOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Profile menu"
        className="flex items-center justify-center gap-2 rounded-full p-1 sm:pr-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
      >
        {user?.photoURL && !imgError ? (
          <img
            src={user.photoURL}
            alt={user.displayName || 'Profile'}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-7 h-7 rounded-full object-cover"
          />
        ) : (
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#ea7b58] to-[#b85a4a] text-white flex items-center justify-center text-xs font-semibold">
            {(user?.displayName || 'B')[0].toUpperCase()}
          </div>
        )}
        <span className="hidden sm:inline text-xs font-medium text-[var(--text-primary)]">
          {user?.displayName?.split(' ')[0] || 'Menu'}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.9, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: -6 }}
            transition={{ duration: 0.18 }}
            className="absolute right-0 mt-2 flex flex-col gap-1.5 items-end z-50"
          >
            {actions.map((act, idx) => (
              <motion.button
                key={act.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  act.onClick();
                }}
                initial={reducedMotion ? false : { opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: reducedMotion ? 0 : idx * 0.04 }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium shadow-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] whitespace-nowrap"
              >
                {act.icon}
                <span>{act.label}</span>
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * 7. Swipe Actions: horizontal swipe reveals Edit/Skip/Delete,
 *    with always-available button alternatives for keyboard/desktop users.
 */
export function SwipeRow({
  children,
  onEdit,
  onSkip,
  onDelete,
  reducedMotion = false,
}) {
  const [swiped, setSwiped] = useState(false);

  return (
    <div className="relative overflow-hidden rounded-2xl">
      <div className="absolute inset-y-0 right-0 flex items-center gap-1 pr-2 bg-[var(--bg-muted)] rounded-2xl">
        {onEdit && (
          <button
            type="button"
            onClick={() => {
              setSwiped(false);
              onEdit();
            }}
            aria-label="Edit"
            className="p-2 rounded-xl bg-[var(--bg-surface)] text-[var(--text-primary)] hover:text-[var(--accent)]"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        )}
        {onSkip && (
          <button
            type="button"
            onClick={() => {
              setSwiped(false);
              onSkip();
            }}
            aria-label="Skip today"
            className="p-2 rounded-xl bg-[var(--bg-surface)] text-amber-600"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={() => {
              setSwiped(false);
              onDelete();
            }}
            aria-label="Delete"
            className="p-2 rounded-xl bg-rose-500/10 text-rose-600"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <motion.div
        drag={reducedMotion ? false : 'x'}
        dragConstraints={{ left: -132, right: 0 }}
        dragElastic={0.1}
        onDragEnd={(_, info) => {
          setSwiped(info.offset.x < -55);
        }}
        animate={{ x: swiped ? -128 : 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="relative bg-[var(--bg-surface)]"
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * 8. Carousel Depth: goal card carousel with depth scaling and button navigation.
 */
export function CarouselDepth({ items, renderItem, reducedMotion = false }) {
  const [index, setIndex] = useState(0);
  if (!items.length) return null;

  const safeIdx = Math.min(index, items.length - 1);
  const prev = () => setIndex((i) => Math.max(0, i - 1));
  const next = () => setIndex((i) => Math.min(items.length - 1, i + 1));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          Card {safeIdx + 1} of {items.length}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={prev}
            disabled={safeIdx === 0}
            aria-label="Previous goal"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={next}
            disabled={safeIdx === items.length - 1}
            aria-label="Next goal"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
        {items.slice(Math.max(0, safeIdx - 1), safeIdx + 2).map((item, offset) => {
          const actualIdx = Math.max(0, safeIdx - 1) + offset;
          const isCenter = actualIdx === safeIdx;
          return (
            <motion.div
              key={item.id}
              onClick={() => setIndex(actualIdx)}
              animate={
                reducedMotion
                  ? {}
                  : {
                      scale: isCenter ? 1 : 0.94,
                      opacity: isCenter ? 1 : 0.72,
                    }
              }
              transition={{ duration: 0.25 }}
              className={`cursor-pointer ${isCenter ? 'ring-2 ring-[var(--accent)]/40 rounded-2xl' : ''}`}
            >
              {renderItem(item, isCenter)}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 9. Delete Collapse: animates item removal cleanly.
 */
export function DeleteCollapse({ children, reducedMotion = false }) {
  return (
    <AnimatePresence initial={false}>
      <motion.div
        layout={!reducedMotion}
        initial={reducedMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, marginBottom: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.22 }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * 10. Confetti Burst: celebratory particles when all daily habits are completed.
 */
const CONFETTI_COLORS = ['#d97757', '#e5a34d', '#8a5a8c', '#3f9468', '#3b7dd8'];
export function ConfettiBurst({ trigger, reducedMotion = false }) {
  if (!trigger || reducedMotion) return null;
  const pieces = Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * Math.PI * 2;
    const dist = 55 + (i % 3) * 24;
    return {
      id: i,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist - 18,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      rotate: (i % 2 === 0 ? 1 : -1) * (90 + i * 15),
    };
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: p.y, scale: 1, opacity: 0, rotate: p.rotate }}
          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          className="absolute w-2.5 h-2.5 rounded-xs"
          style={{ backgroundColor: p.color }}
        />
      ))}
    </div>
  );
}
