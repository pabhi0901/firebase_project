import React, { useState, useMemo } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Plus,
  Flame,
  Timer,
  Pause,
  Play,
  Coffee,
  Plane,
  ArrowRight,
  Check,
  GripVertical,
  Sparkles,
  Smile,
  Edit2,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import {
  resolveHabitDayStatus,
  calculateHabitStreak,
  resolveTargetStatus,
  isBeforeStartDate,
} from '../../lib/dates';
import { HABIT_TEMPLATES, HABIT_COLORS } from './habitTemplates';
import HabitModal from './HabitModal';
import {
  CheckmarkDraw,
  DragLift,
  NumberOdometer,
  SwipeRow,
} from '../../components/effects/Effects';
import { toast } from 'sonner';

const ROUTINES = [
  { id: 'morning', label: 'Morning Routine' },
  { id: 'afternoon', label: 'Afternoon Routine' },
  { id: 'evening', label: 'Evening Routine' },
  { id: 'anytime', label: 'Anytime' },
];

const MOODS = [
  { val: 1, emoji: '😞', label: 'Low' },
  { val: 2, emoji: '😕', label: 'Meh' },
  { val: 3, emoji: '😐', label: 'Okay' },
  { val: 4, emoji: '🙂', label: 'Good' },
  { val: 5, emoji: '😄', label: 'Great' },
];

function SortableHabitItem({
  habit,
  statusInfo,
  streak,
  stackedAfterTitle,
  reducedMotion,
  onToggleDone,
  onIncrement,
  onSkip,
  onPauseToggle,
  onEdit,
  onDelete,
  onStartFocus,
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: habit.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const colorHex = HABIT_COLORS.find((c) => c.id === habit.color)?.hex || '#d97757';
  const isDone = statusInfo.state === 'done' || statusInfo.state === 'done_late';
  const isSkipped = statusInfo.state === 'skipped';
  const isPaused = statusInfo.state === 'paused';
  const currentVal = statusInfo.log?.value ?? statusInfo.value ?? 0;
  const targetVal = habit.targetValue || 1;

  return (
    <div ref={setNodeRef} style={style}>
      <DragLift isDragging={isDragging} reducedMotion={reducedMotion}>
        <SwipeRow
          onEdit={() => onEdit(habit)}
          onSkip={() => onSkip(habit)}
          onDelete={() => onDelete(habit.id)}
          reducedMotion={reducedMotion}
        >
          <div className="flex items-center gap-3 p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Reorder ${habit.title}`}
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing touch-none"
            >
              <GripVertical className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onToggleDone(habit, statusInfo)}
              aria-label={`Mark ${habit.title} ${isDone ? 'incomplete' : 'complete'}`}
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                isDone
                  ? 'border-transparent text-white'
                  : 'border-[var(--border-subtle)] hover:border-[var(--accent)]'
              }`}
              style={isDone ? { backgroundColor: colorHex } : undefined}
            >
              <CheckmarkDraw checked={isDone} reducedMotion={reducedMotion} />
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-sm font-medium ${
                    isDone || isSkipped ? 'line-through text-[var(--text-secondary)]' : ''
                  }`}
                >
                  {habit.title}
                </span>
                {habit.type === 'avoid' && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400">
                    Avoid
                  </span>
                )}
                {isPaused && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--bg-muted)] text-[var(--text-secondary)]">
                    Paused
                  </span>
                )}
                {isSkipped && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600">
                    Skipped
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 text-[11px] text-[var(--text-secondary)] mt-0.5 flex-wrap">
                {habit.minimumVersion && <span>Min: {habit.minimumVersion}</span>}
                {stackedAfterTitle && <span>After: {stackedAfterTitle}</span>}
                {streak.current > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[var(--accent)] font-medium">
                    <Flame className="w-3 h-3" />
                    <NumberOdometer value={streak.current} reducedMotion={reducedMotion} />d
                  </span>
                )}
              </div>
            </div>

            {/* Count / Timer controls */}
            {(habit.type === 'count' || habit.type === 'timer') && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs tabular-nums text-[var(--text-secondary)]">
                  {currentVal}/{targetVal} {habit.unit}
                </span>
                <button
                  type="button"
                  onClick={() => onIncrement(habit, currentVal, habit.type === 'timer' ? 5 : 1)}
                  className="px-2 py-1 rounded-lg bg-[var(--bg-muted)] text-xs font-medium hover:bg-[var(--accent-soft)]"
                >
                  +{habit.type === 'timer' ? '5m' : '1'}
                </button>
                {habit.type === 'timer' && (
                  <button
                    type="button"
                    onClick={() => onStartFocus(habit)}
                    aria-label={`Start focus timer for ${habit.title}`}
                    className="p-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]"
                  >
                    <Timer className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Accessible desktop/keyboard action buttons (alternative to swipe) */}
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => onPauseToggle(habit)}
                title={isPaused ? 'Resume habit' : 'Pause habit'}
                aria-label={isPaused ? 'Resume habit' : 'Pause habit'}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => onSkip(habit)}
                title="Skip today (keeps streak)"
                aria-label="Skip today"
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onEdit(habit)}
                title="Edit habit"
                aria-label="Edit habit"
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(habit.id)}
                title="Delete habit"
                aria-label="Delete habit"
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </SwipeRow>
      </DragLift>
    </div>
  );
}

export default function TodayPage() {
  const {
    profile,
    habits,
    daysMap,
    goals,
    todayKey,
    yesterdayKey,
    reducedMotion,
    upsertHabit,
    removeHabit,
    reorderHabits,
    logHabit,
    saveTargets,
    toggleRestDay,
    setDayMood,
    toggleVacationMode,
    setFocusHabit,
  } = useApp();

  const [editingHabit, setEditingHabit] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [newTargetText, setNewTargetText] = useState('');
  const [newSubtaskText, setNewSubtaskText] = useState({});
  const [showTemplates, setShowTemplates] = useState(false);

  const startDateKey = profile?.startDate;
  const vacationMode = profile?.vacationMode;
  const todayDoc = daysMap[todayKey] || {};
  const yesterdayDoc = daysMap[yesterdayKey] || {};
  const targets = todayDoc.targets || [];

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const activeHabits = useMemo(
    () => habits.filter((h) => h.status !== 'archived'),
    [habits]
  );

  // Yesterday's missed items (only if yesterday >= startDate)
  const yesterdayMissed = useMemo(() => {
    if (isBeforeStartDate(yesterdayKey, startDateKey)) return [];
    const missedHabits = activeHabits
      .map((h) => ({
        habit: h,
        status: resolveHabitDayStatus({
          habit: h,
          dateKey: yesterdayKey,
          todayKey,
          startDateKey,
          dayDoc: yesterdayDoc,
          daysMap,
          vacationMode,
        }),
      }))
      .filter((x) => x.status.state === 'missed');

    const missedTargets = (yesterdayDoc.targets || []).filter(
      (t) => resolveTargetStatus(t, yesterdayKey, todayKey) === 'missed'
    );

    return { habits: missedHabits, targets: missedTargets };
  }, [activeHabits, yesterdayKey, todayKey, startDateKey, yesterdayDoc, daysMap, vacationMode]);

  const handleToggleDone = async (habit, statusInfo) => {
    const isDone = statusInfo.state === 'done' || statusInfo.state === 'done_late';
    await logHabit(todayKey, habit, {
      status: isDone ? 'pending' : 'done',
      value: isDone ? 0 : habit.targetValue || 1,
      completedAt: isDone ? null : new Date().toISOString(),
    });
  };

  const handleIncrement = async (habit, currentVal, delta) => {
    const nextVal = currentVal + delta;
    const target = habit.targetValue || 1;
    await logHabit(todayKey, habit, {
      status: nextVal >= target ? 'done' : 'in_progress',
      value: nextVal,
      completedAt: nextVal >= target ? new Date().toISOString() : null,
    });
  };

  const handleSkip = async (habit) => {
    await logHabit(todayKey, habit, { status: 'skipped', value: 0 });
    toast('Skipped for today — streak protected');
  };

  const handlePauseToggle = async (habit) => {
    const isPaused = habit.status === 'paused';
    await upsertHabit({
      ...habit,
      status: isPaused ? 'active' : 'paused',
      pausedAt: isPaused ? null : todayKey,
    });
  };

  const handleDoneLate = async (habit) => {
    await logHabit(yesterdayKey, habit, {
      status: 'done_late',
      value: habit.targetValue || 1,
      completedAt: new Date().toISOString(),
    });
  };

  const handleMoveForwardHabit = async (habit) => {
    // Keep original record as moved_forward, and add a target for today
    await logHabit(yesterdayKey, habit, {
      status: 'moved_forward',
      movedTo: todayKey,
      value: 0,
    });
    if (targets.length < 3) {
      await saveTargets(todayKey, [
        ...targets,
        {
          id: `tgt_${crypto.randomUUID().slice(0, 8)}`,
          title: habit.title,
          completed: false,
          movedFrom: yesterdayKey,
          subtasks: [],
        },
      ]);
      toast.success(`Moved "${habit.title}" to Today's targets`);
    } else {
      toast.info('Marked moved forward (Today already has 3 targets)');
    }
  };

  const handleAddTarget = async (e) => {
    e.preventDefault();
    if (!newTargetText.trim() || targets.length >= 3) return;
    const next = [
      ...targets,
      {
        id: `tgt_${crypto.randomUUID().slice(0, 8)}`,
        title: newTargetText.trim(),
        completed: false,
        subtasks: [],
      },
    ];
    setNewTargetText('');
    await saveTargets(todayKey, next);
  };

  const handleToggleTarget = async (targetId) => {
    const next = targets.map((t) =>
      t.id === targetId ? { ...t, completed: !t.completed } : t
    );
    await saveTargets(todayKey, next);
  };

  const handleAddSubtask = async (targetId) => {
    const text = (newSubtaskText[targetId] || '').trim();
    if (!text) return;
    const next = targets.map((t) =>
      t.id === targetId
        ? {
            ...t,
            subtasks: [
              ...(t.subtasks || []),
              { id: `sub_${crypto.randomUUID().slice(0, 6)}`, title: text, done: false },
            ],
          }
        : t
    );
    setNewSubtaskText((prev) => ({ ...prev, [targetId]: '' }));
    await saveTargets(todayKey, next);
  };

  const handleToggleSubtask = async (targetId, subId) => {
    const next = targets.map((t) =>
      t.id === targetId
        ? {
            ...t,
            subtasks: (t.subtasks || []).map((s) =>
              s.id === subId ? { ...s, done: !s.done } : s
            ),
          }
        : t
    );
    await saveTargets(todayKey, next);
  };

  const handleMoveTargetForward = async (oldTarget) => {
    if (targets.length >= 3) {
      toast.error('You already have 3 main targets for today.');
      return;
    }
    const updatedYesterday = (yesterdayDoc.targets || []).map((t) =>
      t.id === oldTarget.id ? { ...t, movedTo: todayKey } : t
    );
    await saveTargets(yesterdayKey, updatedYesterday);
    await saveTargets(todayKey, [
      ...targets,
      {
        ...oldTarget,
        id: `tgt_${crypto.randomUUID().slice(0, 8)}`,
        movedFrom: yesterdayKey,
      },
    ]);
    toast.success('Target moved to today');
  };

  const applyTemplate = async (key) => {
    const tpl = HABIT_TEMPLATES[key];
    if (!tpl) return;
    for (const h of tpl.habits) {
      await upsertHabit({
        ...h,
        id: `hab_${crypto.randomUUID().slice(0, 8)}`,
        color: 'terracotta',
        status: 'active',
        createdAt: todayKey,
      });
    }
    setShowTemplates(false);
    toast.success(`Added ${tpl.label} habits`);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = activeHabits.findIndex((h) => h.id === active.id);
    const newIdx = activeHabits.findIndex((h) => h.id === over.id);
    if (oldIdx !== -1 && newIdx !== -1) {
      reorderHabits(arrayMove(activeHabits, oldIdx, newIdx));
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Status & Quick Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => toggleRestDay(todayKey)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              todayDoc.isRestDay
                ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            {todayDoc.isRestDay ? 'Rest Day Active' : 'Take Rest Day'}
          </button>

          <button
            type="button"
            onClick={() => toggleVacationMode(!vacationMode?.active)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              vacationMode?.active
                ? 'bg-sky-500/15 text-sky-600 border-sky-500/30'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Plane className="w-3.5 h-3.5" />
            {vacationMode?.active ? 'Vacation Mode On' : 'Vacation Mode'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTemplates((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            Templates
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingHabit(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Habit
          </button>
        </div>
      </div>

      {/* Templates Drawer */}
      {showTemplates && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {Object.entries(HABIT_TEMPLATES).map(([key, tpl]) => (
            <div key={key} className="p-3 rounded-xl bg-[var(--bg-muted)]/60 space-y-2">
              <p className="font-medium text-sm">{tpl.label}</p>
              <p className="text-xs text-[var(--text-secondary)]">{tpl.description}</p>
              <button
                type="button"
                onClick={() => applyTemplate(key)}
                className="text-xs font-medium text-[var(--accent)] hover:underline"
              >
                + Add {tpl.habits.length} habits
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Yesterday's Missed Items (Done Late or Move Forward) */}
      {(yesterdayMissed.habits?.length > 0 || yesterdayMissed.targets?.length > 0) && (
        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
              From Yesterday ({yesterdayKey}) — Missed
            </h2>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Done late is available for yesterday only
            </span>
          </div>
          <div className="space-y-2">
            {yesterdayMissed.habits.map(({ habit }) => (
              <div
                key={habit.id}
                className="flex items-center justify-between gap-2 text-xs bg-[var(--bg-surface)] px-3 py-2 rounded-xl border border-[var(--border-subtle)]"
              >
                <span className="line-through text-[var(--text-secondary)]">{habit.title}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDoneLate(habit)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium"
                  >
                    Done late
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveForwardHabit(habit)}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-muted)] font-medium inline-flex items-center gap-1"
                  >
                    Move forward <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
            {yesterdayMissed.targets.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 text-xs bg-[var(--bg-surface)] px-3 py-2 rounded-xl border border-[var(--border-subtle)]"
              >
                <span className="line-through text-[var(--text-secondary)]">Target: {t.title}</span>
                <button
                  type="button"
                  onClick={() => handleMoveTargetForward(t)}
                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-muted)] font-medium inline-flex items-center gap-1"
                >
                  Move to Today <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Up to 3 Main Targets */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-serif-display font-semibold">Today’s Main Targets</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Focus on up to 3 meaningful priorities ({targets.length}/3)
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {targets.map((t) => (
            <div
              key={t.id}
              className="p-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/50 space-y-2"
            >
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleToggleTarget(t.id)}
                  className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                    t.completed
                      ? 'bg-[var(--accent)] border-transparent text-white'
                      : 'border-[var(--border-subtle)]'
                  }`}
                >
                  {t.completed && <Check className="w-3.5 h-3.5" />}
                </button>
                <span
                  className={`text-sm font-medium flex-1 ${
                    t.completed ? 'line-through text-[var(--text-secondary)]' : ''
                  }`}
                >
                  {t.title}
                </span>
                <button
                  type="button"
                  onClick={() => saveTargets(todayKey, targets.filter((x) => x.id !== t.id))}
                  aria-label="Remove target"
                  className="text-xs text-[var(--text-secondary)] hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Subtasks */}
              <div className="pl-7 space-y-1.5">
                {(t.subtasks || []).map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={s.done}
                      onChange={() => handleToggleSubtask(t.id, s.id)}
                      className="accent-[var(--accent)]"
                    />
                    <span className={s.done ? 'line-through text-[var(--text-secondary)]' : ''}>
                      {s.title}
                    </span>
                  </label>
                ))}
                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newSubtaskText[t.id] || ''}
                    onChange={(e) =>
                      setNewSubtaskText((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSubtask(t.id);
                      }
                    }}
                    placeholder="+ Add subtask"
                    className="text-xs bg-transparent border-b border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none py-0.5 flex-1"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {targets.length < 3 && (
          <form onSubmit={handleAddTarget} className="flex gap-2">
            <input
              type="text"
              value={newTargetText}
              onChange={(e) => setNewTargetText(e.target.value)}
              placeholder="Add a main target for today..."
              className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-sm font-medium"
            >
              Add
            </button>
          </form>
        )}
      </section>

      {/* Habits by Routine */}
      {activeHabits.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] p-10 text-center space-y-3">
          <p className="font-serif-display text-lg">Your slate is clean</p>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Start small with a single habit or load a Study, Fitness, or Sleep template above.
          </p>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={activeHabits.map((h) => h.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-6">
              {ROUTINES.map((routine) => {
                const routineHabits = activeHabits.filter(
                  (h) => (h.routine || 'anytime') === routine.id
                );
                if (!routineHabits.length) return null;

                return (
                  <section key={routine.id} className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] px-1">
                      {routine.label}
                    </h3>
                    <div className="space-y-2">
                      {routineHabits.map((habit) => {
                        const statusInfo = resolveHabitDayStatus({
                          habit,
                          dateKey: todayKey,
                          todayKey,
                          startDateKey,
                          dayDoc: todayDoc,
                          daysMap,
                          vacationMode,
                        });
                        const streak = calculateHabitStreak({
                          habit,
                          daysMap,
                          todayKey,
                          startDateKey,
                          vacationMode,
                        });
                        const stackedAfter = habit.stackAfterHabitId
                          ? habits.find((x) => x.id === habit.stackAfterHabitId)?.title
                          : null;

                        return (
                          <SortableHabitItem
                            key={habit.id}
                            habit={habit}
                            statusInfo={statusInfo}
                            streak={streak}
                            stackedAfterTitle={stackedAfter}
                            reducedMotion={reducedMotion}
                            onToggleDone={handleToggleDone}
                            onIncrement={handleIncrement}
                            onSkip={handleSkip}
                            onPauseToggle={handlePauseToggle}
                            onEdit={(h) => {
                              setEditingHabit(h);
                              setModalOpen(true);
                            }}
                            onDelete={removeHabit}
                            onStartFocus={setFocusHabit}
                          />
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Gentle Mood Check-in */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Smile className="w-4 h-4 text-[var(--accent)]" />
          <span>How are you feeling today?</span>
        </div>
        <div className="flex items-center gap-2">
          {MOODS.map((m) => (
            <button
              key={m.val}
              type="button"
              onClick={() => setDayMood(todayKey, m.val)}
              aria-label={m.label}
              title={m.label}
              className={`w-9 h-9 rounded-full text-lg flex items-center justify-center transition-transform ${
                todayDoc.mood === m.val
                  ? 'bg-[var(--accent-soft)] ring-2 ring-[var(--accent)] scale-110'
                  : 'hover:bg-[var(--bg-muted)]'
              }`}
            >
              {m.emoji}
            </button>
          ))}
        </div>
      </section>

      {modalOpen && (
        <HabitModal
          initialHabit={editingHabit}
          habits={activeHabits}
          goals={goals}
          onSave={upsertHabit}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
