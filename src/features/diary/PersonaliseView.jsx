import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';

export const INK_COLORS = [
  { id: 'default', label: 'Default Ink', hex: 'inherit' },
  { id: 'charcoal', label: 'Charcoal', hex: '#2c2925' },
  { id: 'sepia', label: 'Sepia', hex: '#6e472b' },
  { id: 'midnight', label: 'Midnight Blue', hex: '#2b4570' },
  { id: 'forest', label: 'Forest Green', hex: '#2c5e43' },
  { id: 'plum', label: 'Plum', hex: '#6b3b6e' },
];

export const PEN_STYLES = [
  { id: 'kalam', label: 'Kalam (Handwriting)', cls: 'font-handwriting' },
  { id: 'serif', label: 'Playfair (Classic Serif)', cls: 'font-serif-display' },
  { id: 'sans', label: 'Inter (Clean Sans)', cls: 'font-sans' },
];

export const PAPER_STYLES = [
  { id: 'lined', label: 'Cream Lined' },
  { id: 'night', label: 'Night Paper' },
  { id: 'dots', label: 'Dot Grid' },
  { id: 'blank', label: 'Blank Ivory' },
];

export const COVER_DESIGNS = [
  {
    id: 'leather',
    label: 'Classic Leather',
    bg: 'from-[#5c3d2e] to-[#3e2723]',
    text: 'text-[#f5efe6]',
  },
  {
    id: 'linen',
    label: 'Botanical Linen',
    bg: 'from-[#3d5a47] to-[#263b2d]',
    text: 'text-[#eef5ef]',
  },
  {
    id: 'velvet',
    label: 'Midnight Velvet',
    bg: 'from-[#23263a] to-[#151724]',
    text: 'text-[#e8ecf7]',
  },
  {
    id: 'terracotta',
    label: 'Terracotta Cloth',
    bg: 'from-[#b85a40] to-[#873b27]',
    text: 'text-[#fdf3ee]',
  },
];

export default function PersonaliseView({ stylePrefs, onChange }) {
  const update = (patch) => onChange({ ...stylePrefs, ...patch });

  return (
    <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] space-y-6">
      <div>
        <h2 className="text-lg font-serif-display font-semibold">Personalise Diary</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Customize your ink, pen, paper, book cover, and optional Web Audio writing sound.
        </p>
      </div>

      {/* Ink Colour */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Ink Colour
        </p>
        <div className="flex flex-wrap gap-2">
          {INK_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => update({ ink: c.id })}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs border ${
                stylePrefs.ink === c.id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full border border-black/15"
                style={{ backgroundColor: c.hex === 'inherit' ? 'var(--text-primary)' : c.hex }}
              />
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pen Style */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Pen Style
        </p>
        <div className="flex flex-wrap gap-2">
          {PEN_STYLES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => update({ pen: p.id })}
              className={`px-3.5 py-2 rounded-xl text-xs border ${p.cls} ${
                stylePrefs.pen === p.id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Paper Style */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Paper Style
        </p>
        <div className="flex flex-wrap gap-2">
          {PAPER_STYLES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => update({ paper: p.id })}
              className={`px-3.5 py-2 rounded-xl text-xs border ${
                stylePrefs.paper === p.id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cover Design */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Book Cover Design
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {COVER_DESIGNS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => update({ cover: c.id })}
              className={`p-3 rounded-2xl bg-gradient-to-br ${c.bg} ${c.text} text-xs font-medium text-left transition-transform ${
                stylePrefs.cover === c.id ? 'ring-2 ring-[var(--accent)] scale-[1.02]' : 'opacity-85'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Optional Web Audio Writing Sound (off by default) */}
      <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
        <div>
          <p className="text-sm font-medium flex items-center gap-2">
            {stylePrefs.sound ? <Volume2 className="w-4 h-4 text-[var(--accent)]" /> : <VolumeX className="w-4 h-4 text-[var(--text-secondary)]" />}
            Subtle pen-on-paper sound
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Synthesized gently with Web Audio (off by default)
          </p>
        </div>
        <input
          type="checkbox"
          checked={Boolean(stylePrefs.sound)}
          onChange={(e) => update({ sound: e.target.checked })}
          className="accent-[var(--accent)] w-4 h-4"
        />
      </div>
    </div>
  );
}
