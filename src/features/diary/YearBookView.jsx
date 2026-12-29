import React, { useMemo, useState } from 'react';
import { Printer, AlertTriangle, BookOpen } from 'lucide-react';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function YearBookView({
  pages = [],
  oneLines = [],
  gratitudeNotes = [],
  decryptedMap = {},
  decryptedOneLines = {},
  decryptedGratitude = {},
  todayKey,
}) {
  const years = useMemo(() => {
    const set = new Set([todayKey.slice(0, 4)]);
    pages.forEach((p) => p.date && set.add(p.date.slice(0, 4)));
    oneLines.forEach((o) => o.date && set.add(o.date.slice(0, 4)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [pages, oneLines, todayKey]);

  const [year, setYear] = useState(years[0] || todayKey.slice(0, 4));

  const yearPages = useMemo(
    () =>
      pages
        .filter((p) => p.date?.startsWith(year) && decryptedMap[p.date])
        .sort((a, b) => a.date.localeCompare(b.date)),
    [pages, year, decryptedMap]
  );

  const yearOneLines = useMemo(
    () =>
      oneLines
        .filter((o) => o.date?.startsWith(year) && decryptedOneLines[o.date])
        .sort((a, b) => a.date.localeCompare(b.date)),
    [oneLines, year, decryptedOneLines]
  );

  const yearGratitude = useMemo(
    () =>
      gratitudeNotes.filter(
        (g) => g.createdDate?.startsWith(year) && decryptedGratitude[g.id]
      ),
    [gratitudeNotes, year, decryptedGratitude]
  );

  const handleGeneratePDF = () => {
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;

    const entriesHtml = yearPages
      .map((p) => {
        const e = decryptedMap[p.date];
        return `
          <article class="entry">
            <div class="meta">${escapeHtml(p.date)}${e.chapter ? ` • ${escapeHtml(e.chapter)}` : ''}${e.mood ? ` • ${escapeHtml(e.mood)}` : ''}</div>
            ${e.title ? `<h3>${escapeHtml(e.title)}</h3>` : ''}
            <p>${escapeHtml(e.body || '').replace(/\n/g, '<br/>')}</p>
          </article>
        `;
      })
      .join('');

    const oneLineHtml = yearOneLines
      .map(
        (o) =>
          `<li><strong>${escapeHtml(o.date)}:</strong> ${escapeHtml(decryptedOneLines[o.date]?.line || '')}</li>`
      )
      .join('');

    const gratHtml = yearGratitude
      .map(
        (g) =>
          `<li><strong>${escapeHtml(g.createdDate)}:</strong> ${escapeHtml(decryptedGratitude[g.id]?.note || '')}</li>`
      )
      .join('');

    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Bloom Year Book — ${escapeHtml(year)}</title>
          <style>
            @page { margin: 20mm; }
            body { font-family: Georgia, serif; color: #2b241d; background: #fffdf8; line-height: 1.6; }
            .cover { page-break-after: always; text-align: center; padding-top: 120px; }
            .cover h1 { font-size: 42px; color: #d97757; margin-bottom: 8px; }
            .cover p { color: #6b6157; font-size: 14px; }
            .entry { margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #e7ddd0; page-break-inside: avoid; }
            .meta { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #8c7b6b; }
            h2 { color: #d97757; border-bottom: 2px solid #f2e4d8; padding-bottom: 6px; margin-top: 32px; }
            h3 { margin: 4px 0 8px; font-size: 18px; }
            ul { padding-left: 18px; }
            li { margin-bottom: 6px; }
          </style>
        </head>
        <body>
          <section class="cover">
            <h1>Quiet Pages</h1>
            <p>Year Book • ${escapeHtml(year)}</p>
            <p>${yearPages.length} journal pages • ${yearOneLines.length} one-line memories • ${yearGratitude.length} gratitude notes</p>
          </section>
          ${yearPages.length ? `<h2>Journal Pages</h2>${entriesHtml}` : ''}
          ${yearOneLines.length ? `<h2>One Line a Day</h2><ul>${oneLineHtml}</ul>` : ''}
          ${yearGratitude.length ? `<h2>Gratitude Jar</h2><ul>${gratHtml}</ul>` : ''}
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-serif-display font-semibold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--accent)]" />
            Year Book PDF
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Compile your decrypted pages, one-line memories, and gratitude notes into a printable book.
          </p>
        </div>
        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm font-medium"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Privacy notice:</strong> The generated PDF is <strong>not encrypted</strong>. Save
          or print it only on a private device.
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="p-3 rounded-2xl bg-[var(--bg-base)]/70">
          <p className="text-xl font-semibold">{yearPages.length}</p>
          <p className="text-[11px] text-[var(--text-secondary)]">Pages</p>
        </div>
        <div className="p-3 rounded-2xl bg-[var(--bg-base)]/70">
          <p className="text-xl font-semibold">{yearOneLines.length}</p>
          <p className="text-[11px] text-[var(--text-secondary)]">One-line notes</p>
        </div>
        <div className="p-3 rounded-2xl bg-[var(--bg-base)]/70">
          <p className="text-xl font-semibold">{yearGratitude.length}</p>
          <p className="text-[11px] text-[var(--text-secondary)]">Gratitude notes</p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleGeneratePDF}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold shadow-sm"
      >
        <Printer className="w-4 h-4" />
        Generate {year} Year Book (PDF)
      </button>
    </div>
  );
}
