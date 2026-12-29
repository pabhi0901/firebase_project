import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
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
  Edit2,
  SkipForward,
  Trash2,
  Lock,
  HeartPulse,
  BookOpen,
  Brain,
  Dumbbell,
  Calendar,
  Moon,
  Wallet,
  GraduationCap,
  Code2,
  ExternalLink,
} from 'lucide-react';
import { format, eachDayOfInterval } from 'date-fns';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  Tooltip,
} from 'recharts';
import { useApp } from '../../app/AppContext';
import {
  resolveHabitDayStatus,
  calculateHabitStreak,
  resolveTargetStatus,
  resolveGoalHealth,
  isGoalApplicableOnDate,
  calculateGoalStreak,
  calculateOverallStreak,
  isBeforeStartDate,
  parseDateKey,
  getPeriodBounds,
  getLocalDateKey,
  getRecentDateKeys,
  getAdjacentDateKey,
} from '../../lib/dates';
import { isCodingRevisionDue } from '../coding/codingUtils';
import { HABIT_TEMPLATES } from './habitTemplates';
import HabitModal from './HabitModal';
import {
  CheckmarkDraw,
  DragLift,
  NumberOdometer,
  SwipeRow,
  TextDecode,
  ConfettiBurst,
} from '../../components/effects/Effects';
import { toast } from 'sonner';

const ROUTINES = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'anytime', label: 'Anytime' },
];

const MOODS = [
  { val: 1, emoji: '😢', label: 'Sad', glow: 'rgba(148, 163, 184, 0.45)', tint: 'rgba(148, 163, 184, 0.16)' },
  { val: 2, emoji: '🥱', label: 'Tired', glow: 'rgba(224, 118, 84, 0.42)', tint: 'rgba(224, 118, 84, 0.15)' },
  { val: 3, emoji: '😐', label: 'Neutral', glow: 'rgba(229, 163, 77, 0.45)', tint: 'rgba(229, 163, 77, 0.16)' },
  { val: 4, emoji: '🙂', label: 'Good', glow: 'rgba(63, 148, 104, 0.45)', tint: 'rgba(63, 148, 104, 0.16)' },
  { val: 5, emoji: '😄', label: 'Joyful', glow: 'rgba(138, 90, 140, 0.48)', tint: 'rgba(138, 90, 140, 0.18)' },
];

function getCategoryStyle(category = '') {
  const c = category.toLowerCase();
  if (c.includes('health') || c.includes('water') || c.includes('hydrat')) {
    return { hex: '#3f9468', soft: 'rgba(63, 148, 104, 0.14)', Icon: HeartPulse };
  }
  if (c.includes('study') || c.includes('learn') || c.includes('read') || c.includes('work')) {
    return { hex: '#4e8be6', soft: 'rgba(78, 139, 230, 0.14)', Icon: BookOpen };
  }
  if (c.includes('mind') || c.includes('sleep') || c.includes('medit') || c.includes('calm')) {
    return { hex: '#9e6ca1', soft: 'rgba(158, 108, 161, 0.15)', Icon: Brain };
  }
  if (c.includes('fit') || c.includes('nutri') || c.includes('run') || c.includes('gym')) {
    return { hex: '#ea7b58', soft: 'rgba(234, 123, 88, 0.15)', Icon: Dumbbell };
  }
  return { hex: '#ea7b58', soft: 'rgba(234, 123, 88, 0.14)', Icon: Sparkles };
}

function HabitStatusBadge({ state }) {
  const map = {
    done_late: { label: 'Done late', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
    missed: { label: 'Missed', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' },
    skipped: { label: 'Skipped', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
    moved_forward: { label: 'Moved', cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
    paused: { label: 'Paused', cls: 'bg-[var(--bg-muted)] text-[var(--text-secondary)]' },
    rest: { label: 'Rest day', cls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300' },
    unscheduled: { label: 'Off schedule', cls: 'bg-[var(--bg-muted)] text-[var(--text-secondary)]' },
  };
  const info = map[state];
  if (!info) return null;
  return <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${info.cls}`}>{info.label}</span>;
}

function SortableHabitItem({
  habit,
  statusInfo,
  streak,
  stackedAfterTitle,
  reducedMotion,
  readOnly,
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
    disabled: readOnly,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const snap = statusInfo.log?.snapshot;
  const displayTitle = snap?.title || habit.title;
  const displayType = snap?.type || habit.type;
  const displayTarget = snap?.targetValue || habit.targetValue || 1;
  const displayUnit = snap?.unit ?? habit.unit ?? '';
  const displayMin = snap?.minimumVersion ?? habit.minimumVersion;

  const cat = getCategoryStyle(habit.category);
  const CatIcon = cat.Icon;

  const isDone = statusInfo.state === 'done' || statusInfo.state === 'done_late';
  const isCrossed =
    isDone ||
    statusInfo.state === 'skipped' ||
    statusInfo.state === 'missed' ||
    statusInfo.state === 'moved_forward';
  const isPaused = statusInfo.state === 'paused';
  const currentVal = statusInfo.log?.value ?? statusInfo.value ?? 0;
  const pct =
    isDone
      ? 100
      : displayType === 'count' || displayType === 'timer'
      ? Math.min(100, Math.round((currentVal / displayTarget) * 100))
      : 0;

  const rowContent = (
    <div
      className="group flex items-center gap-2.5 sm:gap-3.5 p-3 sm:p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/60 hover:-translate-y-0.5 transition-all"
      style={{
        backgroundImage: isDone ? `linear-gradient(135deg, ${cat.soft}, transparent 65%)` : undefined,
      }}
    >
      {!readOnly && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${displayTitle}`}
          className="hidden sm:inline-flex text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing touch-none"
        >
          <GripVertical className="w-4 h-4" />
        </button>
      )}

      <div
        className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: cat.soft, color: cat.hex }}
      >
        <CatIcon className="w-4 h-4 sm:w-5 sm:h-5" />
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`text-sm font-semibold ${
              isCrossed ? 'line-through text-[var(--text-secondary)]' : ''
            }`}
          >
            {displayTitle}
          </span>
          {displayType === 'avoid' && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 font-medium">
              Avoid
            </span>
          )}
          <HabitStatusBadge state={statusInfo.state} />
        </div>

        <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)] flex-wrap">
          {!readOnly && streak.current > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold" style={{ color: cat.hex }}>
              <Flame className="w-3.5 h-3.5" />
              <NumberOdometer value={streak.current} reducedMotion={reducedMotion} />d
            </span>
          )}
          {(displayType === 'count' || displayType === 'timer') && (
            <span className="tabular-nums font-medium">
              {currentVal}/{displayTarget} {displayUnit}
            </span>
          )}
          {displayMin && <span>Min: {displayMin}</span>}
          {stackedAfterTitle && <span>After: {stackedAfterTitle}</span>}
        </div>

        {(displayType === 'count' || displayType === 'timer') && (
          <div className="h-1.5 w-full max-w-[180px] rounded-full bg-[var(--bg-muted)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, backgroundColor: cat.hex }}
            />
          </div>
        )}
      </div>

      {!readOnly && (displayType === 'count' || displayType === 'timer') && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onIncrement(habit, currentVal, displayType === 'timer' ? 5 : 1)}
            className="px-2.5 py-1 rounded-xl bg-[var(--bg-muted)] text-xs font-semibold hover:opacity-85"
          >
            +{displayType === 'timer' ? '5m' : '1'}
          </button>
          {displayType === 'timer' && (
            <button
              type="button"
              onClick={() => onStartFocus(habit)}
              aria-label={`Start focus timer for ${displayTitle}`}
              className="p-2 rounded-xl"
              style={{ backgroundColor: cat.soft, color: cat.hex }}
            >
              <Timer className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {!readOnly && (
        <div className="hidden sm:flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onPauseToggle(habit)}
            title={isPaused ? 'Resume habit' : 'Pause habit'}
            aria-label={isPaused ? 'Resume habit' : 'Pause habit'}
            className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onSkip(habit)}
            title="Skip today"
            aria-label="Skip today"
            className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(habit)}
            title="Edit habit"
            aria-label="Edit habit"
            className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(habit.id)}
            title="Delete habit"
            aria-label="Delete habit"
            className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <button
        type="button"
        disabled={readOnly}
        onClick={() => !readOnly && onToggleDone(habit, statusInfo)}
        aria-label={`Mark ${displayTitle} ${isDone ? 'incomplete' : 'complete'}`}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all ${
          isDone
            ? 'text-white shadow-md'
            : 'bg-[var(--bg-muted)] text-transparent hover:scale-105'
        } ${readOnly ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
        style={isDone ? { backgroundColor: cat.hex, boxShadow: `0 6px 16px -4px ${cat.hex}` } : undefined}
      >
        <CheckmarkDraw checked={isDone} reducedMotion={reducedMotion} className="w-4 h-4" />
      </button>
    </div>
  );

  if (readOnly) {
    return <div ref={setNodeRef} style={style}>{rowContent}</div>;
  }

  return (
    <div ref={setNodeRef} style={style}>
      <DragLift isDragging={isDragging} reducedMotion={reducedMotion}>
        <SwipeRow
          onEdit={() => onEdit(habit)}
          onSkip={() => onSkip(habit)}
          onDelete={() => onDelete(habit.id)}
          reducedMotion={reducedMotion}
        >
          {rowContent}
        </SwipeRow>
      </DragLift>
    </div>
  );
}

export default function TodayPage() {
  const {
    user,
    profile,
    habits,
    daysMap,
    goals,
    todayKey,
    yesterdayKey,
    selectedDate,
    setSelectedDate,
    reducedMotion,
    ensureDayLoaded,
    upsertHabit,
    removeHabit,
    reorderHabits,
    logHabit,
    logGoalProgress,
    saveTargets,
    toggleRestDay,
    setDayMood,
    toggleVacationMode,
    setFocusHabit,
    moneyConfig,
    knowledgeNotes,
    upsertKnowledgeItem,
    codingQuestions,
    upsertCodingQuestion,
  } = useApp();

  const [editingHabit, setEditingHabit] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeSlotIndex, setActiveSlotIndex] = useState(null);
  const [openSubtaskInputId, setOpenSubtaskInputId] = useState(null);
  const [newTargetText, setNewTargetText] = useState('');
  const [newSubtaskText, setNewSubtaskText] = useState({});
  const [showTemplates, setShowTemplates] = useState(false);
  const [showMobileOptions, setShowMobileOptions] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
  const prevAllDoneRef = useRef(false);

  const startDateKey = profile?.startDate;
  const vacationMode = profile?.vacationMode;
  const features = profile?.preferences?.features || {};
  const isPastDate = selectedDate < todayKey;
  const readOnly = isPastDate;

  // Due bills & due repayments (only when Money module is enabled)
  const dueBills = useMemo(() => {
    if (features.money === false) return [];
    const dayNum = Number(selectedDate.slice(8, 10));
    return (moneyConfig?.bills || []).filter(
      (b) => b.active !== false && Math.abs((b.dayOfMonth || 1) - dayNum) <= 2
    );
  }, [features.money, moneyConfig?.bills, selectedDate]);

  const dueRepayments = useMemo(() => {
    if (features.money === false) return [];
    return (moneyConfig?.debts || []).filter(
      (d) => !d.settled && d.dueDate && d.dueDate <= selectedDate
    );
  }, [features.money, moneyConfig?.debts, selectedDate]);

  // Due flashcards (only when Knowledge module is enabled)
  const dueFlashcards = useMemo(() => {
    if (features.knowledge === false) return [];
    const list = [];
    for (const note of knowledgeNotes) {
      if (note.archived) continue;
      for (const fc of note.flashcards || []) {
        if (!fc.nextReviewDate || fc.nextReviewDate <= selectedDate) {
          list.push({ note, fc });
        }
      }
    }
    return list;
  }, [features.knowledge, knowledgeNotes, selectedDate]);

  const [flippedFcId, setFlippedFcId] = useState(null);

  // Due Coding Revisions (only when Coding module is enabled)
  const dueCodingRevisions = useMemo(() => {
    if (features.coding === false) return [];
    return codingQuestions
      .filter((q) => !q.deleted && isCodingRevisionDue(q, selectedDate))
      .sort((a, b) => (a.revisionDate || '').localeCompare(b.revisionDate || ''));
  }, [features.coding, codingQuestions, selectedDate]);

  const [revisingCodingQ, setRevisingCodingQ] = useState(null);
  const [revNextDate, setRevNextDate] = useState('');
  const [revDifficultyRating, setRevDifficultyRating] = useState('Okay');

  useEffect(() => {
    setSelectedDate((prev) => (prev > todayKey ? todayKey : prev));
  }, [todayKey]);

  useEffect(() => {
    if (selectedDate && selectedDate < todayKey) {
      ensureDayLoaded(selectedDate);
    }
  }, [selectedDate, todayKey, ensureDayLoaded]);

  const activeDoc = daysMap[selectedDate] || {};
  const todayDoc = daysMap[todayKey] || {};
  const yesterdayDoc = daysMap[yesterdayKey] || {};
  const targets = activeDoc.targets || [];

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const visibleHabits = useMemo(
    () =>
      habits.filter((h) => {
        if (h.status === 'archived') return false;
        if (isPastDate && h.createdAt && h.createdAt > selectedDate) return false;
        return true;
      }),
    [habits, isPastDate, selectedDate]
  );

  const applicableGoals = useMemo(
    () => goals.filter((g) => isGoalApplicableOnDate(g, selectedDate)),
    [goals, selectedDate]
  );

  // Overall stats (habits + daily targets + applicable goals)
  const dayStats = useMemo(() => {
    let done = 0;
    let total = 0;

    for (const h of visibleHabits) {
      const res = resolveHabitDayStatus({
        habit: h,
        dateKey: selectedDate,
        todayKey,
        startDateKey,
        dayDoc: activeDoc,
        daysMap,
        vacationMode,
      });
      if (res.state === 'done' || res.state === 'done_late') {
        done += 1;
        total += 1;
      } else if (res.state === 'pending' || res.state === 'in_progress' || res.state === 'missed') {
        total += 1;
      }
    }

    for (const t of targets) {
      total += 1;
      if (t.completed) done += 1;
    }

    for (const g of applicableGoals) {
      total += 1;
      if (activeDoc.goalLogs?.[g.id]?.done || g.status === 'completed') {
        done += 1;
      }
    }

    const overallStreak = calculateOverallStreak({
      habits: visibleHabits,
      goals,
      daysMap,
      todayKey,
      startDateKey,
      vacationMode,
    });

    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const left = Math.max(0, total - done);
    return { done, total, pct, left, overallStreak };
  }, [visibleHabits, targets, applicableGoals, goals, selectedDate, todayKey, startDateKey, activeDoc, daysMap, vacationMode]);

  useEffect(() => {
    const allDone = !isPastDate && dayStats.total > 0 && dayStats.left === 0;
    if (allDone && !prevAllDoneRef.current) {
      setConfettiKey((k) => k + 1);
    }
    prevAllDoneRef.current = allDone;
  }, [isPastDate, dayStats.total, dayStats.left]);

  // Monday-to-Sunday Week Strip from real date; empty before startDate and future days
  const weekStripDays = useMemo(() => {
    const bounds = getPeriodBounds('weekly', selectedDate);
    return eachDayOfInterval({
      start: parseDateKey(bounds.start),
      end: parseDateKey(bounds.end),
    }).map((d) => {
      const key = getLocalDateKey(d);
      const isEmptyDay = Boolean((startDateKey && key < startDateKey) || key > todayKey);
      const doc = daysMap[key];
      let hasActivity = false;
      if (!isEmptyDay && doc) {
        const habitDone = Object.values(doc.habitLogs || {}).some(
          (l) => l.status === 'done' || l.status === 'done_late'
        );
        const targetDone = (doc.targets || []).some((t) => t.completed);
        const goalDone = Object.values(doc.goalLogs || {}).some((g) => g.done);
        hasActivity = habitDone || targetDone || goalDone;
      }
      return {
        key,
        short: format(d, 'EEEEE'), // M, T, W, T, F, S, S
        dayNum: format(d, 'd'),
        isEmptyDay,
        hasActivity,
      };
    });
  }, [selectedDate, daysMap, startDateKey, todayKey]);

  // Real Mood Flow data (last 7 days with mood check-ins)
  const moodFlowData = useMemo(() => {
    const keys = getRecentDateKeys(todayKey, 7, startDateKey);
    return keys
      .map((k) => ({
        label: format(parseDateKey(k), 'EEE'),
        mood: daysMap[k]?.mood || null,
      }))
      .filter((d) => d.mood !== null);
  }, [todayKey, startDateKey, daysMap]);

  // Yesterday's missed items
  const yesterdayMissed = useMemo(() => {
    if (isPastDate || isBeforeStartDate(yesterdayKey, startDateKey)) return [];
    const missedHabits = visibleHabits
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
  }, [isPastDate, visibleHabits, yesterdayKey, todayKey, startDateKey, yesterdayDoc, daysMap, vacationMode]);

  const handleToggleDone = async (habit, statusInfo) => {
    if (readOnly) return;
    const isDone = statusInfo.state === 'done' || statusInfo.state === 'done_late';
    await logHabit(todayKey, habit, {
      status: isDone ? 'pending' : 'done',
      value: isDone ? 0 : habit.targetValue || 1,
      completedAt: isDone ? null : new Date().toISOString(),
    });
  };

  const handleIncrement = async (habit, currentVal, delta) => {
    if (readOnly) return;
    const nextVal = currentVal + delta;
    const target = habit.targetValue || 1;
    await logHabit(todayKey, habit, {
      status: nextVal >= target ? 'done' : 'in_progress',
      value: nextVal,
      completedAt: nextVal >= target ? new Date().toISOString() : null,
    });
  };

  const handleSkip = async (habit) => {
    if (readOnly) return;
    await logHabit(todayKey, habit, { status: 'skipped', value: 0 });
    toast('Skipped for today — streak protected');
  };

  const handlePauseToggle = async (habit) => {
    if (readOnly) return;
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
    await logHabit(yesterdayKey, habit, {
      status: 'moved_forward',
      movedTo: todayKey,
      value: 0,
    });
    const todayTargets = todayDoc.targets || [];
    if (todayTargets.length < 3) {
      await saveTargets(todayKey, [
        ...todayTargets,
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
    if (readOnly || !newTargetText.trim() || targets.length >= 3) return;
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
    setActiveSlotIndex(null);
    await saveTargets(todayKey, next);
  };

  const handleToggleTarget = async (targetId) => {
    if (readOnly) return;
    const next = targets.map((t) =>
      t.id === targetId ? { ...t, completed: !t.completed } : t
    );
    await saveTargets(todayKey, next);
  };

  const handleAddSubtask = async (targetId) => {
    if (readOnly) return;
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
    if (readOnly) return;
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
    const todayTargets = todayDoc.targets || [];
    if (todayTargets.length >= 3) {
      toast.error('You already have 3 main targets for today.');
      return;
    }
    const updatedYesterday = (yesterdayDoc.targets || []).map((t) =>
      t.id === oldTarget.id ? { ...t, movedTo: todayKey } : t
    );
    await saveTargets(yesterdayKey, updatedYesterday);
    await saveTargets(todayKey, [
      ...todayTargets,
      {
        ...oldTarget,
        id: `tgt_${crypto.randomUUID().slice(0, 8)}`,
        movedFrom: yesterdayKey,
      },
    ]);
    toast.success('Target moved to today');
  };

  const handleToggleGoalCheckIn = async (goal) => {
    if (readOnly) return;
    const isChecked = Boolean(activeDoc.goalLogs?.[goal.id]?.done);
    await logGoalProgress(goal, {}, todayKey, !isChecked);
  };

  const handleGoalIncrementFromToday = async (goal) => {
    if (readOnly) return;
    const nextVal = (Number(goal.currentValue) || 0) + 1;
    const done = nextVal >= Number(goal.targetValue || 1);
    await logGoalProgress(
      goal,
      {
        currentValue: nextVal,
        status: done ? 'completed' : 'active',
        completedAt: done ? todayKey : null,
      },
      todayKey,
      true
    );
  };

  const handleGoalMilestoneFromToday = async (goal, msId) => {
    if (readOnly) return;
    const updatedMs = (goal.milestones || []).map((m) =>
      m.id === msId ? { ...m, done: !m.done } : m
    );
    const allDone = updatedMs.length > 0 && updatedMs.every((m) => m.done);
    await logGoalProgress(
      goal,
      {
        milestones: updatedMs,
        status: allDone ? 'completed' : 'active',
        completedAt: allDone ? todayKey : null,
      },
      todayKey,
      true
    );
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
    if (readOnly) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = visibleHabits.findIndex((h) => h.id === active.id);
    const newIdx = visibleHabits.findIndex((h) => h.id === over.id);
    if (oldIdx !== -1 && newIdx !== -1) {
      reorderHabits(arrayMove(visibleHabits, oldIdx, newIdx));
    }
  };

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.displayName?.split(' ')[0] || 'Friend';

  const freeSlots = Math.max(0, 3 - targets.length);
  const unifiedDone =
    targets.filter((t) => t.completed).length +
    applicableGoals.filter((g) => activeDoc.goalLogs?.[g.id]?.done || g.status === 'completed').length;
  const unifiedTotal = targets.length + applicableGoals.length;

  return (
    <div className="space-y-4">
      <ConfettiBurst key={confettiKey} trigger={confettiKey > 0} reducedMotion={reducedMotion} />

      {/* TOP GREETING + ACTION PILLS ON ONE ROW */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h1 className="text-2xl sm:text-[28px] font-serif-display font-medium tracking-tight text-[#ea7b58]">
            <TextDecode
              text={`${greeting}, ${firstName}.`}
              reducedMotion={reducedMotion}
            />
          </h1>
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--text-secondary)]">
            <span>{format(parseDateKey(selectedDate), 'EEEE, MMM d')}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
              <Flame className="w-3.5 h-3.5 text-[#ea7b58]" />
              <NumberOdometer value={dayStats.overallStreak} suffix="d" reducedMotion={reducedMotion} /> overall streak
            </span>
            <span>•</span>
            <span className="tabular-nums">
              <NumberOdometer value={dayStats.done} reducedMotion={reducedMotion} />/{dayStats.total} done
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
          {/* Mobile-only compact date picker */}
          <label className="sm:hidden inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]">
            <Calendar className="w-3.5 h-3.5" />
            <input
              type="date"
              value={selectedDate}
              min={startDateKey || undefined}
              max={todayKey}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                if (startDateKey && val < startDateKey) setSelectedDate(startDateKey);
                else if (val > todayKey) setSelectedDate(todayKey);
                else setSelectedDate(val);
              }}
              aria-label="Select date"
              className="bg-transparent focus:outline-none text-xs font-medium w-[102px]"
            />
          </label>

          {!readOnly && (
            <>
              {/* Desktop: all pills inline; Mobile: Options toggle + Add Habit */}
              <button
                type="button"
                onClick={() => setShowMobileOptions((o) => !o)}
                className="sm:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              >
                Options
              </button>

              <div
                className={`${
                  showMobileOptions ? 'flex w-full pt-1' : 'hidden'
                } sm:flex flex-wrap items-center gap-2`}
              >
                <button
                  type="button"
                  onClick={() => toggleRestDay(todayKey)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    todayDoc.isRestDay
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Coffee className="w-3.5 h-3.5" />
                  Rest Day
                </button>

                <button
                  type="button"
                  onClick={() => toggleVacationMode(!vacationMode?.active)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    vacationMode?.active
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Plane className="w-3.5 h-3.5" />
                  Vacation Mode
                </button>

                <button
                  type="button"
                  onClick={() => setShowTemplates((s) => !s)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#ea7b58]" />
                  Templates
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingHabit(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gradient-to-r from-[#ea7b58] to-[#d96745] text-white shadow-md shadow-[#ea7b58]/30 hover:opacity-95"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Habit
              </button>
            </>
          )}
        </div>
      </div>

      {/* Read-only Past Date Banner */}
      {isPastDate && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 flex items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-2 text-[var(--text-secondary)]">
            <Lock className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span>
              Viewing <strong className="text-[var(--text-primary)]">{selectedDate}</strong> in read-only mode. Past days cannot be edited.
            </span>
          </span>
        </div>
      )}

      {/* Templates Drawer (on button toggle) */}
      {!readOnly && showTemplates && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {Object.entries(HABIT_TEMPLATES).map(([key, tpl]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyTemplate(key)}
              className="text-left p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] hover:border-[var(--accent)] transition-all space-y-1"
            >
              <p className="font-semibold text-sm">{tpl.label}</p>
              <p className="text-xs text-[var(--text-secondary)]">{tpl.description}</p>
              <span className="inline-block text-xs font-semibold text-[var(--accent)] pt-1">
                + Add {tpl.habits.length} habits
              </span>
            </button>
          ))}
        </div>
      )}

      {/* TWO-COLUMN DESKTOP LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Yesterday's Missed */}
          {!readOnly && (yesterdayMissed.habits?.length > 0 || yesterdayMissed.targets?.length > 0) && (
            <section className="rounded-3xl border border-amber-500/30 bg-amber-500/8 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                  From Yesterday ({yesterdayKey})
                </h2>
                <span className="text-[11px] text-[var(--text-secondary)]">Done late: yesterday only</span>
              </div>
              <div className="space-y-2">
                {yesterdayMissed.habits.map(({ habit }) => (
                  <div
                    key={habit.id}
                    className="flex items-center justify-between gap-2 text-xs bg-[var(--bg-surface)] px-3.5 py-2.5 rounded-2xl border border-[var(--border-subtle)]"
                  >
                    <span className="line-through text-[var(--text-secondary)]">{habit.title}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDoneLate(habit)}
                        className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium"
                      >
                        Done late
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveForwardHabit(habit)}
                        className="px-2.5 py-1 rounded-xl bg-[var(--bg-muted)] font-medium inline-flex items-center gap-1"
                      >
                        Move <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
                {yesterdayMissed.targets.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 text-xs bg-[var(--bg-surface)] px-3.5 py-2.5 rounded-2xl border border-[var(--border-subtle)]"
                  >
                    <span className="line-through text-[var(--text-secondary)]">Target: {t.title}</span>
                    <button
                      type="button"
                      onClick={() => handleMoveTargetForward(t)}
                      className="px-2.5 py-1 rounded-xl bg-[var(--bg-muted)] font-medium inline-flex items-center gap-1"
                    >
                      Move to Today <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* UNIFIED TARGETS & GOALS CARD */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-serif-display font-medium">
                {isPastDate ? `Targets & Goals (${selectedDate})` : "Today's Main Targets & Goals"}
              </h2>
              <span className="px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-base)]/60 text-[11px] sm:text-xs text-[var(--text-secondary)] tabular-nums">
                {unifiedDone} of {unifiedTotal} done{!isPastDate ? ` • ${freeSlots} slots free` : ''}
              </span>
            </div>

            <div className="space-y-2.5">
              {/* Daily Targets */}
              {targets.map((t) => {
                const tStatus = resolveTargetStatus(t, selectedDate, todayKey);
                return (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/50 space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => handleToggleTarget(t.id)}
                        className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                          t.completed
                            ? 'bg-[var(--accent)] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-muted)]'
                        } ${readOnly ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
                      >
                        <CheckmarkDraw checked={t.completed} reducedMotion={reducedMotion} className="w-3.5 h-3.5" />
                      </button>
                      <span
                        className={`text-sm font-medium flex-1 ${
                          t.completed || tStatus === 'missed'
                            ? 'line-through text-[var(--text-secondary)]'
                            : ''
                        }`}
                      >
                        {t.title}
                      </span>
                      {tStatus === 'missed' && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300">
                          Missed
                        </span>
                      )}
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() =>
                            setOpenSubtaskInputId((prev) => (prev === t.id ? null : t.id))
                          }
                          className="px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
                        >
                          + Add subtask
                        </button>
                      )}
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => saveTargets(todayKey, targets.filter((x) => x.id !== t.id))}
                          aria-label="Remove target"
                          className="p-1 text-[var(--text-secondary)] hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {((t.subtasks && t.subtasks.length > 0) || openSubtaskInputId === t.id) && (
                      <div className="pl-9 space-y-1.5">
                        {(t.subtasks || []).map((s) => (
                          <label
                            key={s.id}
                            className={`flex items-center gap-2 text-xs ${
                              readOnly ? 'cursor-default' : 'cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={readOnly}
                              checked={s.done}
                              onChange={() => handleToggleSubtask(t.id, s.id)}
                              className="accent-[var(--accent)]"
                            />
                            <span className={s.done ? 'line-through text-[var(--text-secondary)]' : ''}>
                              {s.title}
                            </span>
                          </label>
                        ))}
                        {!readOnly && openSubtaskInputId === t.id && (
                          <input
                            autoFocus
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
                            placeholder="Type subtask and press Enter..."
                            className="w-full text-xs bg-transparent border-b border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none py-0.5 text-[var(--text-secondary)]"
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Applicable Weekly / Monthly / Yearly Goals */}
              {applicableGoals.map((goal) => {
                const health = resolveGoalHealth(goal, selectedDate);
                const gStreak = calculateGoalStreak({
                  goal,
                  daysMap,
                  todayKey: selectedDate,
                  startDateKey,
                  vacationMode,
                });
                const checkedToday = Boolean(activeDoc.goalLogs?.[goal.id]?.done || goal.status === 'completed');

                return (
                  <div
                    key={goal.id}
                    className="p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/50 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => handleToggleGoalCheckIn(goal)}
                        aria-label={`Check in ${goal.title}`}
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          checkedToday
                            ? 'bg-[#3f9468] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-muted)]'
                        } ${readOnly ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
                      >
                        <CheckmarkDraw checked={checkedToday} reducedMotion={reducedMotion} className="w-3.5 h-3.5" />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--accent)]">
                            {goal.period} Goal
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            <Flame className="w-3 h-3" />
                            <NumberOdometer value={gStreak.current} reducedMotion={reducedMotion} />d
                          </span>
                          {goal.status === 'completed' && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium">
                              Completed
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-sm font-medium mt-0.5 ${
                            checkedToday ? 'line-through text-[var(--text-secondary)]' : ''
                          }`}
                        >
                          {goal.title}
                        </p>
                      </div>

                      {!readOnly && goal.progressType === 'numeric' && (
                        <button
                          type="button"
                          onClick={() => handleGoalIncrementFromToday(goal)}
                          className="px-2.5 py-1 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold shrink-0"
                        >
                          +1 {goal.unit}
                        </button>
                      )}
                    </div>

                    <div className="pl-9 space-y-1">
                      <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                        <span>
                          {goal.progressType === 'numeric'
                            ? `${goal.currentValue || 0} / ${goal.targetValue} ${goal.unit || ''}`
                            : `${(goal.milestones || []).filter((m) => m.done).length} / ${(goal.milestones || []).length} milestones`}
                        </span>
                        <span className="tabular-nums">{health.progressPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#ea7b58] to-[#9e6ca1] transition-all"
                          style={{ width: `${health.progressPct}%` }}
                        />
                      </div>
                    </div>

                    {goal.progressType === 'milestone' && (goal.milestones || []).length > 0 && (
                      <div className="pl-9 space-y-1">
                        {goal.milestones.map((m) => (
                          <label
                            key={m.id}
                            className={`flex items-center gap-2 text-xs ${
                              readOnly ? 'cursor-default' : 'cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={readOnly}
                              checked={m.done}
                              onChange={() => handleGoalMilestoneFromToday(goal, m.id)}
                              className="accent-[var(--accent)]"
                            />
                            <span className={m.done ? 'line-through text-[var(--text-secondary)]' : ''}>
                              {m.title}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Dashed Empty Target Slots (matching image) */}
              {!readOnly &&
                Array.from({ length: freeSlots }).map((_, idx) =>
                  activeSlotIndex === idx ? (
                    <form
                      key={`slot-form-${idx}`}
                      onSubmit={handleAddTarget}
                      className="flex items-center gap-2 p-2.5 rounded-2xl border border-[var(--accent)] bg-[var(--bg-base)]/60"
                    >
                      <input
                        autoFocus
                        type="text"
                        value={newTargetText}
                        onChange={(e) => setNewTargetText(e.target.value)}
                        onBlur={() => {
                          if (!newTargetText.trim()) setActiveSlotIndex(null);
                        }}
                        placeholder="Type a main target..."
                        className="flex-1 bg-transparent px-2 text-sm focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                    </form>
                  ) : (
                    <button
                      key={`slot-btn-${idx}`}
                      type="button"
                      onClick={() => setActiveSlotIndex(idx)}
                      className="w-full flex items-center gap-2.5 px-4 py-3 rounded-2xl border border-dashed border-[var(--border-subtle)] text-sm text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] transition-colors text-left"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add a target</span>
                    </button>
                  )
                )}
            </div>
          </section>

          {/* DAILY HABITS CARD */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] p-4 sm:p-6 space-y-4 sm:space-y-5">
            <h2 className="text-lg sm:text-xl font-serif-display font-medium">Daily Habits</h2>

            {visibleHabits.length === 0 ? (
              <div className="space-y-6 py-2">
                <div className="flex items-center gap-4">
                  {/* Glowing botanical flower illustration */}
                  <div className="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
                      <path
                        d="M24 40V22M24 22c-6-2-10-8-8-14 4 1 7 4 8 8 1-4 4-7 8-8 2 6-2 12-8 14z"
                        fill="#ea7b58"
                        fillOpacity="0.35"
                        stroke="#ea7b58"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M24 34c-4-1-7-4-8-7M24 31c4-1 7-4 8-7"
                        stroke="#ea7b58"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <div>
                    <p className="font-serif-display text-lg font-medium">
                      {isPastDate ? 'No habits existed on this date' : 'Start with one small habit'}
                    </p>
                    {!isPastDate && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Choose a starter template or click + Add Habit above.
                      </p>
                    )}
                  </div>
                </div>

                {!isPastDate && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => applyTemplate('study')}
                      className="flex items-center gap-3 p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/60 hover:border-[#4e8be6] transition-all text-left"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#4e8be6]/15 text-[#4e8be6] flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Study</p>
                        <p className="text-xs text-[var(--text-secondary)]">Template</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => applyTemplate('fitness')}
                      className="flex items-center gap-3 p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/60 hover:border-[#ea7b58] transition-all text-left"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#ea7b58]/15 text-[#ea7b58] flex items-center justify-center shrink-0">
                        <Dumbbell className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Fitness</p>
                        <p className="text-xs text-[var(--text-secondary)]">Template</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => applyTemplate('sleep')}
                      className="flex items-center gap-3 p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/60 hover:border-[#9e6ca1] transition-all text-left"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#9e6ca1]/15 text-[#9e6ca1] flex items-center justify-center shrink-0">
                        <Moon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Sleep</p>
                        <p className="text-xs text-[var(--text-secondary)]">Template</p>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext
                  items={visibleHabits.map((h) => h.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-5">
                    {ROUTINES.map((routine) => {
                      const routineHabits = visibleHabits.filter(
                        (h) => (h.routine || 'anytime') === routine.id
                      );
                      if (!routineHabits.length) return null;

                      return (
                        <div key={routine.id} className="space-y-2">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] px-1">
                            {routine.label}
                          </h3>
                          <div className="space-y-2.5">
                            {routineHabits.map((habit) => {
                              const statusInfo = resolveHabitDayStatus({
                                habit,
                                dateKey: selectedDate,
                                todayKey,
                                startDateKey,
                                dayDoc: activeDoc,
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
                                  readOnly={readOnly}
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
                        </div>
                      );
                    })}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (4 cols): This Week, How are you feeling?, Mood Flow */}
        <div className="lg:col-span-4 space-y-6">
          {/* THIS WEEK (Mon-Sun, empty before startDate & future days, today highlighted) */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] p-4 sm:p-5 space-y-3 sm:space-y-4">
            <h2 className="text-lg font-serif-display font-medium">This Week</h2>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
              {weekStripDays.map((d) => {
                const isToday = d.key === todayKey;
                const isSelected = d.key === selectedDate;
                return (
                  <button
                    key={d.key}
                    type="button"
                    disabled={d.isEmptyDay}
                    onClick={() => !d.isEmptyDay && setSelectedDate(d.key)}
                    className={`flex flex-col items-center gap-1.5 sm:gap-2 py-1 rounded-2xl transition-all ${
                      d.isEmptyDay ? 'cursor-default opacity-45' : 'cursor-pointer hover:opacity-90'
                    }`}
                  >
                    <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {d.short}
                    </span>
                    <div
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all ${
                        isToday
                          ? 'bg-gradient-to-br from-[#ea7b58] to-[#c95f44] text-white shadow-md shadow-[#ea7b58]/40'
                          : isSelected
                          ? 'ring-2 ring-[var(--accent)] bg-[var(--accent-soft)]'
                          : !d.isEmptyDay && d.hasActivity
                          ? 'border-2 border-[#3f9468] bg-[#3f9468]/15'
                          : 'border border-[var(--border-subtle)] bg-transparent'
                      }`}
                    />
                    <span
                      className={`text-xs tabular-nums ${
                        isToday || isSelected
                          ? 'font-bold text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {d.dayNum}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* HOW ARE YOU FEELING? */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] p-4 sm:p-5 space-y-3 sm:space-y-4">
            <h2 className="text-lg font-serif-display font-medium">
              {isPastDate ? `Mood on ${selectedDate}` : 'How are you feeling?'}
            </h2>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {MOODS.map((m) => {
                const selected = activeDoc.mood === m.val;
                return (
                  <button
                    key={m.val}
                    type="button"
                    disabled={readOnly}
                    onClick={() => !readOnly && setDayMood(todayKey, m.val)}
                    className={`flex flex-col items-center gap-1.5 py-2.5 px-1 rounded-2xl border transition-all ${
                      selected
                        ? 'border-transparent scale-105 font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-base)]/60 hover:border-[var(--accent)]/50'
                    } ${readOnly ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
                    style={
                      selected
                        ? {
                            backgroundColor: m.tint,
                            boxShadow: `0 8px 20px -4px ${m.glow}`,
                          }
                        : undefined
                    }
                  >
                    <span className="text-2xl">{m.emoji}</span>
                    <span className="text-[11px] text-[var(--text-secondary)]">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* MOOD FLOW (No sparkle shape, real data only) */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] p-5 space-y-3">
            <h2 className="text-lg font-serif-display font-medium">Mood Flow</h2>
            {moodFlowData.length < 2 ? (
              <div
                className="h-28 rounded-2xl flex items-center justify-center text-xs text-[var(--text-secondary)]"
                style={{
                  backgroundImage:
                    'radial-gradient(var(--border-subtle) 1px, transparent 1px)',
                  backgroundSize: '14px 14px',
                }}
              >
                Check in to see your trend
              </div>
            ) : (
              <div className="h-28 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={moodFlowData}>
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="var(--text-secondary)" />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="mood"
                      name="Mood (1-5)"
                      stroke="var(--accent)"
                      fill="var(--accent-soft)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* DUE BILLS & REPAYMENTS (Money module) */}
          {features.money !== false && (dueBills.length > 0 || dueRepayments.length > 0) && (
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] p-4 sm:p-5 space-y-3">
              <h2 className="text-base font-serif-display font-medium flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#ea7b58]" />
                Due Bills & Repayments
              </h2>
              <div className="space-y-2 text-xs">
                {dueBills.map((b) => (
                  <div
                    key={b.id}
                    className="p-2.5 rounded-xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] flex justify-between"
                  >
                    <span className="font-medium">{b.title}</span>
                    <span className="text-[var(--text-secondary)]">Day {b.dayOfMonth}</span>
                  </div>
                ))}
                {dueRepayments.map((d) => (
                  <div
                    key={d.id}
                    className="p-2.5 rounded-xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] flex justify-between"
                  >
                    <span className="font-medium">
                      {d.kind === 'lent' ? 'Receive from' : 'Repay'} {d.person}
                    </span>
                    <span className="text-[var(--text-secondary)]">{d.dueDate}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* DUE FLASHCARDS (Knowledge module) */}
          {features.knowledge !== false && dueFlashcards.length > 0 && (
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] p-4 sm:p-5 space-y-3">
              <h2 className="text-base font-serif-display font-medium flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#4e8be6]" />
                Due Flashcards ({dueFlashcards.length})
              </h2>
              <div className="space-y-2">
                {dueFlashcards.slice(0, 3).map(({ note, fc }) => {
                  const flipped = flippedFcId === fc.id;
                  return (
                    <div
                      key={fc.id}
                      className="p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] text-xs space-y-2"
                    >
                      <button
                        type="button"
                        onClick={() => setFlippedFcId(flipped ? null : fc.id)}
                        className="w-full text-left font-medium"
                      >
                        {flipped ? fc.back : fc.front}
                      </button>
                      {!readOnly && flipped && (
                        <div className="flex gap-1.5 pt-1">
                          {[
                            { l: '1d', d: 1 },
                            { l: '3d', d: 3 },
                            { l: '7d', d: 7 },
                          ].map((opt) => (
                            <button
                              key={opt.d}
                              type="button"
                              onClick={() => {
                                upsertKnowledgeItem('knowledgeNotes', {
                                  ...note,
                                  flashcards: (note.flashcards || []).map((x) =>
                                    x.id === fc.id
                                      ? {
                                          ...x,
                                          intervalDays: opt.d,
                                          nextReviewDate: format(
                                            new Date(Date.now() + opt.d * 86400000),
                                            'yyyy-MM-dd'
                                          ),
                                        }
                                      : x
                                  ),
                                });
                                setFlippedFcId(null);
                              }}
                              className="px-2 py-0.5 rounded-md bg-[var(--bg-muted)] hover:text-[var(--accent)]"
                            >
                              {opt.l}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* REVISION QUESTIONS (Coding module — max 3 + View all) */}
          {features.coding !== false && dueCodingRevisions.length > 0 && (
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-serif-display font-medium flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[#ea7b58]" />
                  Revision Questions ({dueCodingRevisions.length})
                </h2>
                {dueCodingRevisions.length > 3 && (
                  <Link
                    to="/coding"
                    className="text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    View all
                  </Link>
                )}
              </div>

              {revisingCodingQ && (
                <div className="p-3 rounded-2xl border border-[var(--accent)] bg-[var(--bg-base)]/80 space-y-2 text-xs">
                  <p className="font-semibold">Rate {revisingCodingQ.name}:</p>
                  <div className="flex gap-1.5">
                    {[
                      { l: 'Easy', d: 7 },
                      { l: 'Okay', d: 3 },
                      { l: 'Hard', d: 1 },
                    ].map((opt) => (
                      <button
                        key={opt.l}
                        type="button"
                        onClick={() => {
                          setRevDifficultyRating(opt.l);
                          setRevNextDate(getAdjacentDateKey(todayKey, opt.d));
                        }}
                        className={`px-2.5 py-1 rounded-full border ${
                          revDifficultyRating === opt.l
                            ? 'bg-[var(--accent)] text-white border-transparent'
                            : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        {opt.l}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={revNextDate}
                      onChange={(e) => setRevNextDate(e.target.value)}
                      className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await upsertCodingQuestion({
                          ...revisingCodingQ,
                          lastSolvedDate: todayKey,
                          revisionDate: revNextDate,
                          revisionHistory: [
                            ...(revisingCodingQ.revisionHistory || []),
                            { date: todayKey, rating: revDifficultyRating, nextDate: revNextDate },
                          ],
                        });
                        setRevisingCodingQ(null);
                        toast.success(`Revised! Next: ${revNextDate}`);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#3f9468] text-white font-semibold"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevisingCodingQ(null)}
                      className="px-2 py-1 rounded-lg border border-[var(--border-subtle)]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {dueCodingRevisions.slice(0, 3).map((q) => (
                  <div
                    key={q.id}
                    className="p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] text-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{q.name}</p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {q.difficulty}
                          {q.lastSolvedDate ? ` • Last solved: ${q.lastSolvedDate}` : ''}
                        </p>
                      </div>
                      {q.link && (
                        <a
                          href={q.link}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--accent)] shrink-0"
                          title="Open"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    {!readOnly && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRevisingCodingQ(q);
                            setRevDifficultyRating('Okay');
                            setRevNextDate(getAdjacentDateKey(todayKey, 3));
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium"
                        >
                          Revised
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            upsertCodingQuestion({
                              ...q,
                              revisionDate: getAdjacentDateKey(todayKey, 1),
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg-muted)]"
                        >
                          Snooze
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            upsertCodingQuestion({
                              ...q,
                              revisionDate: getAdjacentDateKey(todayKey, 2),
                            })
                          }
                          className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                        >
                          Skip
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {!readOnly && modalOpen && (
        <HabitModal
          initialHabit={editingHabit}
          habits={visibleHabits}
          goals={goals}
          onSave={upsertHabit}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
