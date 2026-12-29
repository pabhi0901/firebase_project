import React, { useMemo } from 'react';
import { FolderOpen } from 'lucide-react';

export default function ChaptersView({
  pages = [],
  decryptedMap = {},
  onOpenPage,
}) {
  const grouped = useMemo(() => {
    const map = {};
    for (const p of pages) {
      const entry = decryptedMap[p.date];
      if (!entry) continue;
      const chap = entry.chapter?.trim() || 'Uncategorized';
      if (!map[chap]) map[chap] = [];
      map[chap].push({ date: p.date, ...entry });
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [pages, decryptedMap]);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)]">
        <h2 className="text-lg font-serif-display font-semibold">Chapters</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Group your diary pages under life chapters like “College” or “New job”. Chapter names are encrypted with your passphrase.
        </p>
      </div>

      {grouped.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-secondary)]">
          Assign a chapter to any diary page to see it grouped here.
        </div>
      ) : (
        grouped.map(([chapter, items]) => (
          <section
            key={chapter}
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold flex items-center gap-2 text-[var(--accent)]">
              <FolderOpen className="w-4 h-4" />
              {chapter} ({items.length})
            </h3>
            <div className="space-y-2">
              {items
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((item) => (
                  <button
                    key={item.date}
                    type="button"
                    onClick={() => onOpenPage(item.date)}
                    className="w-full text-left p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="font-medium truncate">
                      {item.title || item.body?.slice(0, 70) || item.date}
                    </span>
                    <span className="text-[var(--text-secondary)] shrink-0">{item.date}</span>
                  </button>
                ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
