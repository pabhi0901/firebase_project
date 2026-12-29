import React from 'react';
import { motion } from 'motion/react';

const MOOD_FLOWER_COLORS = {
  Peaceful: { petal: '#3f9468', center: '#f3d27a' },
  Grateful: { petal: '#e5a34d', center: '#fff3d1' },
  Reflective: { petal: '#4e8be6', center: '#f3d27a' },
  Tired: { petal: '#8a94a6', center: '#e5d5b5' },
  Hopeful: { petal: '#ea7b58', center: '#ffe08a' },
  Overwhelmed: { petal: '#9e6ca1', center: '#f3d27a' },
  Default: { petal: '#d97757', center: '#f5dfb3' },
};

function FlowerSVG({ petal, center }) {
  return (
    <svg viewBox="0 0 64 76" className="w-12 h-14 mx-auto" aria-hidden="true">
      <path d="M32 34v38" stroke="#3f9468" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 54c-7-1-11-5-12-10 6 0 10 3 12 10z" fill="#4c8c6a" />
      <path d="M32 48c7-1 11-5 12-10-6 0-10 3-12 10z" fill="#4c8c6a" />
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <ellipse
          key={deg}
          cx="32"
          cy="18"
          rx="6"
          ry="11"
          fill={petal}
          opacity="0.92"
          transform={`rotate(${deg} 32 28)`}
        />
      ))}
      <circle cx="32" cy="28" r="6" fill={center} />
    </svg>
  );
}

export default function MoodGardenView({ pages = [], decryptedMap = {}, reducedMotion = false }) {
  const planted = pages
    .filter((p) => decryptedMap[p.date] && (decryptedMap[p.date].body || decryptedMap[p.date].mood))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-serif-display font-semibold">Mood Garden</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Every saved entry plants a flower coloured by your mood. Missed days never wilt or remove flowers.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold">
          {planted.length} bloom{planted.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 text-[11px]">
        {Object.entries(MOOD_FLOWER_COLORS)
          .filter(([k]) => k !== 'Default')
          .map(([mood, cols]) => (
            <span
              key={mood}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-base)]/60"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cols.petal }} />
              {mood}
            </span>
          ))}
      </div>

      {planted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-10 text-center text-xs text-[var(--text-secondary)]">
          Write your first diary page to plant the first flower in your garden.
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-3 pt-2">
          {planted.map((p, idx) => {
            const entry = decryptedMap[p.date];
            const cols = MOOD_FLOWER_COLORS[entry.mood] || MOOD_FLOWER_COLORS.Default;
            return (
              <motion.div
                key={p.date}
                initial={reducedMotion ? false : { scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: reducedMotion ? 0 : Math.min(0.4, idx * 0.02) }}
                title={`${p.date} • ${entry.mood || 'Saved entry'}`}
                className="p-2 rounded-2xl bg-[var(--bg-base)]/50 text-center space-y-1"
              >
                <FlowerSVG petal={cols.petal} center={cols.center} />
                <p className="text-[10px] text-[var(--text-secondary)] tabular-nums">
                  {p.date.slice(5)}
                </p>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
