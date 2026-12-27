import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Check, X } from 'lucide-react';
import { useApp } from '../app/AppContext';
import { toast } from 'sonner';

export default function FocusTimer() {
  const { focusHabit, setFocusHabit, habits, daysMap, todayKey, logHabit } = useApp();
  const [minutes, setMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!focusHabit) return;
    const defaultMin = focusHabit.type === 'timer' ? Math.min(60, focusHabit.targetValue || 25) : 25;
    setMinutes(defaultMin);
    setSecondsLeft(defaultMin * 60);
    setRunning(false);
  }, [focusHabit]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          toast.success(`Focus session complete for "${focusHabit?.title || 'Deep Focus'}"!`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, focusHabit]);

  if (!focusHabit) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const logSessionToHabit = async () => {
    const linked = habits.find((h) => h.id === focusHabit.id);
    if (!linked) {
      setFocusHabit(null);
      return;
    }
    const elapsedMin = Math.max(1, Math.round((minutes * 60 - secondsLeft) / 60) || minutes);
    const prevVal = daysMap[todayKey]?.habitLogs?.[linked.id]?.value || 0;
    const nextVal = prevVal + elapsedMin;
    const target = linked.targetValue || 1;
    await logHabit(todayKey, linked, {
      status: nextVal >= target ? 'done' : 'in_progress',
      value: nextVal,
      completedAt: new Date().toISOString(),
    });
    setFocusHabit(null);
  };

  return (
    <div
      className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 w-72 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4"
      role="region"
      aria-label="Focus timer"
    >
      <div className="flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Focus Timer
          </p>
          <p className="text-sm font-medium truncate">{focusHabit.title}</p>
        </div>
        <button
          type="button"
          onClick={() => setFocusHabit(null)}
          aria-label="Close focus timer"
          className="p-1.5 rounded-full hover:bg-[var(--bg-muted)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="text-center py-2">
        <div className="text-4xl font-semibold tabular-nums tracking-tight">
          {mins}:{secs}
        </div>
        <div className="flex justify-center gap-1.5 mt-3">
          {[15, 25, 45].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setRunning(false);
                setMinutes(m);
                setSecondsLeft(m * 60);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs border ${
                minutes === m
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-transparent font-medium'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {m}m
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="flex-1 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium flex items-center justify-center gap-1.5"
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {running ? 'Pause' : 'Start'}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSecondsLeft(minutes * 60);
          }}
          aria-label="Reset timer"
          className="p-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-muted)]"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        {focusHabit.id !== 'general' && (
          <button
            type="button"
            onClick={logSessionToHabit}
            title="Log elapsed time to habit"
            className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          >
            <Check className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
