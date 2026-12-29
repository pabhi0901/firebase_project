import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sun, Moon, Plus, Timer, ArrowRight, X } from 'lucide-react';
import { useApp } from '../app/AppContext';

export default function CommandPalette() {
  const {
    profile,
    commandOpen,
    setCommandOpen,
    setQuickAddOpen,
    setFocusHabit,
    habits,
    goals,
    knowledgeNotes,
    codingQuestions,
    theme,
    toggleTheme,
  } = useApp();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const features = profile?.preferences?.features || {};

  const items = useMemo(() => {
    const base = [
      { id: 'nav-today', label: 'Go to Today', group: 'Navigation', action: () => navigate('/') },
      ...(features.goals !== false
        ? [{ id: 'nav-goals', label: 'Go to Goals', group: 'Navigation', action: () => navigate('/goals') }]
        : []),
      ...(features.insights !== false
        ? [{ id: 'nav-insights', label: 'Go to Insights', group: 'Navigation', action: () => navigate('/insights') }]
        : []),
      ...(features.diary !== false
        ? [{ id: 'nav-diary', label: 'Go to Diary', group: 'Navigation', action: () => navigate('/diary') }]
        : []),
      ...(features.money !== false
        ? [{ id: 'nav-money', label: 'Go to Money', group: 'Navigation', action: () => navigate('/money') }]
        : []),
      ...(features.knowledge !== false
        ? [{ id: 'nav-knowledge', label: 'Go to Knowledge', group: 'Navigation', action: () => navigate('/knowledge') }]
        : []),
      ...(features.coding !== false
        ? [{ id: 'nav-coding', label: 'Go to Coding', group: 'Navigation', action: () => navigate('/coding') }]
        : []),
      { id: 'nav-settings', label: 'Go to Settings', group: 'Navigation', action: () => navigate('/settings') },
      {
        id: 'act-theme',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        group: 'Actions',
        icon: theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />,
        action: toggleTheme,
      },
      {
        id: 'act-quick',
        label: 'Quick Add Habit or Target',
        group: 'Actions',
        icon: <Plus className="w-3.5 h-3.5" />,
        action: () => setQuickAddOpen(true),
      },
      {
        id: 'act-focus',
        label: 'Open Focus Timer',
        group: 'Actions',
        icon: <Timer className="w-3.5 h-3.5" />,
        action: () => setFocusHabit({ id: 'general', title: 'Deep Focus' }),
      },
    ];

    const habitItems = habits.map((h) => ({
      id: `hab-${h.id}`,
      label: h.title,
      group: `Habit • ${h.routine}`,
      action: () => navigate('/'),
    }));

    const goalItems = goals.map((g) => ({
      id: `goal-${g.id}`,
      label: g.title,
      group: `Goal • ${g.period}`,
      action: () => navigate('/goals'),
    }));

    const noteItems =
      features.knowledge !== false
        ? knowledgeNotes
            .filter((n) => !n.archived)
            .map((n) => ({
              id: `note-${n.id}`,
              label: n.title,
              group: 'Knowledge Note',
              action: () => navigate('/knowledge'),
            }))
        : [];

    const codingItems =
      features.coding !== false
        ? codingQuestions
            .filter((q) => !q.deleted)
            .map((q) => ({
              id: `cq-${q.id}`,
              label: q.name,
              group: `Coding • ${q.difficulty}`,
              action: () => navigate('/coding'),
            }))
        : [];

    const all = [...base, ...habitItems, ...goalItems, ...noteItems, ...codingItems];
    if (!query.trim()) return all.slice(0, 10);
    const q = query.toLowerCase();
    return all.filter(
      (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
  }, [query, habits, goals, theme, navigate, toggleTheme, setQuickAddOpen, setFocusHabit]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/45 backdrop-blur-xs"
      onClick={() => setCommandOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-secondary)]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search habits, goals, or type a command..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            aria-label="Close search"
            className="p-1 rounded-lg hover:bg-[var(--bg-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] p-4 text-center">No matches found</p>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action();
                  setCommandOpen(false);
                  setQuery('');
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-sm hover:bg-[var(--bg-muted)] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  {item.icon || <ArrowRight className="w-3.5 h-3.5 text-[var(--text-secondary)]" />}
                  <span>{item.label}</span>
                </span>
                <span className="text-[11px] text-[var(--text-secondary)]">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
