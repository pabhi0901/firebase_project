import React, { useEffect, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

/**
 * Custom themed dropdown replacing native <select> elements.
 * Accepts options as [{ value, label }] or plain strings.
 */
export default function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  ariaLabel,
  className = '',
  size = 'md',
}) {
  const [open, setOpen] = useState(false);

  const normalized = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );
  const current = normalized.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const padCls = size === 'sm' ? 'px-2.5 py-2 text-xs' : 'px-3 py-2.5 text-sm';

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={ariaLabel}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-left transition-colors hover:border-[var(--accent)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] ${padCls}`}
      >
        <span className={`truncate ${current ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
          {current ? current.label : placeholder}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)] transition-transform ${
            open ? 'rotate-180 text-[var(--accent)]' : ''
          }`}
        />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute left-0 right-0 mt-1.5 min-w-[160px] max-h-60 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl p-1.5 z-50 space-y-0.5">
            {normalized.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
