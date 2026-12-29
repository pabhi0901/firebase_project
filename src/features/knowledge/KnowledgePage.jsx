import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  Pin,
  Trash2,
  FolderOpen,
  ChevronRight,
  Code,
  CheckSquare,
  List,
  Type,
  Link2,
  Sparkles,
  Film,
  GraduationCap,
  Archive,
  ArrowUp,
  ArrowDown,
  Lightbulb,
  Brain,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '../../app/AppContext';
import { getAdjacentDateKey } from '../../lib/dates';

const SUBJECT_COLORS = ['#ea7b58', '#4e8be6', '#3f9468', '#9e6ca1', '#e5a34d'];

export default function KnowledgePage() {
  const {
    todayKey,
    knowledgeSubjects,
    knowledgeTopics,
    knowledgeNotes,
    knowledgeMedia,
    loadKnowledgeBase,
    loadKnowledgeNotesForSubject,
    upsertKnowledgeItem,
    removeKnowledgeItem,
  } = useApp();

  const [tab, setTab] = useState('subjects'); // subjects | media | til
  const [activeSubjectId, setActiveSubjectId] = useState(null);
  const [activeTopicId, setActiveTopicId] = useState(null);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Create forms
  const [newSubName, setNewSubName] = useState('');
  const [newSubColor, setNewSubColor] = useState(SUBJECT_COLORS[0]);
  const [newTopicName, setNewTopicName] = useState('');
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState(null); // { kind, item, count }

  // Media & TIL forms
  const [mediaKind, setMediaKind] = useState('book');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaCreator, setMediaCreator] = useState('');
  const [tilText, setTilText] = useState('');

  // Note editor local state + autosave
  const [noteDraft, setNoteDraft] = useState(null);
  const [saveLabel, setSaveLabel] = useState('Saved');
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newFcFront, setNewFcFront] = useState('');
  const [newFcBack, setNewFcBack] = useState('');
  const autosaveRef = useRef(null);

  useEffect(() => {
    loadKnowledgeBase();
  }, [loadKnowledgeBase]);

  useEffect(() => {
    if (activeSubjectId) {
      loadKnowledgeNotesForSubject(activeSubjectId);
    }
  }, [activeSubjectId, loadKnowledgeNotesForSubject]);

  const activeSubject = knowledgeSubjects.find((s) => s.id === activeSubjectId);
  const activeTopic = knowledgeTopics.find((t) => t.id === activeTopicId);
  const activeNote = knowledgeNotes.find((n) => n.id === activeNoteId);

  useEffect(() => {
    if (activeNote) {
      setNoteDraft(activeNote);
      setSaveLabel('Saved');
    } else {
      setNoteDraft(null);
    }
  }, [activeNoteId]);

  // Debounced autosave for active note
  useEffect(() => {
    if (!noteDraft || !activeNote) return;
    if (JSON.stringify(noteDraft) === JSON.stringify(activeNote)) return;
    setSaveLabel('Saving...');
    window.clearTimeout(autosaveRef.current);
    autosaveRef.current = window.setTimeout(async () => {
      const updated = { ...noteDraft, updatedAt: new Date().toISOString() };
      await upsertKnowledgeItem('knowledgeNotes', updated);
      setSaveLabel('Saved');
    }, 800);
    return () => window.clearTimeout(autosaveRef.current);
  }, [noteDraft]);

  const visibleSubjects = useMemo(
    () =>
      knowledgeSubjects
        .filter((s) => (showArchived ? s.archived : !s.archived))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [knowledgeSubjects, showArchived]
  );

  const subjectTopics = useMemo(
    () =>
      knowledgeTopics
        .filter((t) => t.subjectId === activeSubjectId && !t.archived)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [knowledgeTopics, activeSubjectId]
  );

  const recentNotes = useMemo(
    () =>
      [...knowledgeNotes]
        .filter((n) => !n.archived)
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
        .slice(0, 5),
    [knowledgeNotes]
  );

  const filteredNotes = useMemo(() => {
    let list = knowledgeNotes.filter((n) => (showArchived ? n.archived : !n.archived));
    if (activeSubjectId) list = list.filter((n) => n.subjectId === activeSubjectId);
    if (activeTopicId) list = list.filter((n) => n.topicId === activeTopicId);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((n) => {
        const blockText = (n.blocks || []).map((b) => b.text).join(' ');
        const hay = `${n.title || ''} ${(n.tags || []).join(' ')} ${blockText}`.toLowerCase();
        return hay.includes(q);
      });
    }
    return list.sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }, [knowledgeNotes, showArchived, activeSubjectId, activeTopicId, search]);

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    await upsertKnowledgeItem('knowledgeSubjects', {
      id: `sub_${crypto.randomUUID().slice(0, 8)}`,
      name: newSubName.trim(),
      color: newSubColor,
      order: knowledgeSubjects.length,
      archived: false,
    });
    setNewSubName('');
  };

  const handleCreateTopic = async (e) => {
    e.preventDefault();
    if (!newTopicName.trim() || !activeSubjectId) return;
    await upsertKnowledgeItem('knowledgeTopics', {
      id: `top_${crypto.randomUUID().slice(0, 8)}`,
      subjectId: activeSubjectId,
      name: newTopicName.trim(),
      order: subjectTopics.length,
      archived: false,
    });
    setNewTopicName('');
  };

  const handleCreateNote = async () => {
    if (!activeSubjectId) return;
    const note = {
      id: `note_${crypto.randomUUID().slice(0, 8)}`,
      subjectId: activeSubjectId,
      topicId: activeTopicId || null,
      title: 'Untitled Note',
      blocks: [{ id: `blk_${crypto.randomUUID().slice(0, 6)}`, type: 'paragraph', text: '' }],
      tags: [],
      links: [],
      flashcards: [],
      pinned: false,
      archived: false,
      updatedAt: new Date().toISOString(),
    };
    await upsertKnowledgeItem('knowledgeNotes', note);
    setActiveNoteId(note.id);
  };

  const requestDeleteSubjectOrTopic = (kind, item) => {
    const count =
      kind === 'subject'
        ? knowledgeNotes.filter((n) => n.subjectId === item.id).length
        : knowledgeNotes.filter((n) => n.topicId === item.id).length;

    if (count > 0) {
      setConfirmDeleteTarget({ kind, item, count });
    } else {
      removeKnowledgeItem(
        kind === 'subject' ? 'knowledgeSubjects' : 'knowledgeTopics',
        item,
        item.name
      );
      if (kind === 'subject' && activeSubjectId === item.id) setActiveSubjectId(null);
      if (kind === 'topic' && activeTopicId === item.id) setActiveTopicId(null);
    }
  };

  const reorderSubject = async (idx, dir) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= visibleSubjects.length) return;
    const a = visibleSubjects[idx];
    const b = visibleSubjects[swapIdx];
    await Promise.all([
      upsertKnowledgeItem('knowledgeSubjects', { ...a, order: swapIdx }),
      upsertKnowledgeItem('knowledgeSubjects', { ...b, order: idx }),
    ]);
  };

  const addBlock = (type) => {
    if (!noteDraft) return;
    setNoteDraft((prev) => ({
      ...prev,
      blocks: [
        ...(prev.blocks || []),
        { id: `blk_${crypto.randomUUID().slice(0, 6)}`, type, text: '', checked: false },
      ],
    }));
  };

  const addFlashcard = () => {
    if (!newFcFront.trim() || !newFcBack.trim() || !noteDraft) return;
    setNoteDraft((prev) => ({
      ...prev,
      flashcards: [
        ...(prev.flashcards || []),
        {
          id: `fc_${crypto.randomUUID().slice(0, 6)}`,
          front: newFcFront.trim(),
          back: newFcBack.trim(),
          intervalDays: 1,
          nextReviewDate: todayKey,
        },
      ],
    }));
    setNewFcFront('');
    setNewFcBack('');
  };

  const reviewFlashcard = (fcId, days) => {
    if (!noteDraft) return;
    setNoteDraft((prev) => ({
      ...prev,
      flashcards: (prev.flashcards || []).map((fc) =>
        fc.id === fcId
          ? {
              ...fc,
              intervalDays: days,
              nextReviewDate: getAdjacentDateKey(todayKey, days),
            }
          : fc
      ),
    }));
    toast.success(`Next review in ${days}d`);
  };

  return (
    <div className="space-y-5">
      {/* Top Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-[var(--bg-muted)]">
          {[
            { id: 'subjects', label: 'Subjects & Notes', Icon: BookOpen },
            { id: 'media', label: 'Books / Movies / Courses', Icon: Film },
            { id: 'til', label: 'Today I Learned', Icon: Lightbulb },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setActiveNoteId(null);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                tab === id ? 'bg-[var(--bg-surface)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {tab === 'subjects' && (
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={activeSubject ? `Search ${activeSubject.name}...` : 'Search all notes...'}
                className="pl-8 pr-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs w-44 sm:w-56"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowArchived((a) => !a)}
              className={`px-3 py-1.5 rounded-full border text-xs ${
                showArchived
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <Archive className="w-3.5 h-3.5 inline mr-1" />
              {showArchived ? 'Archived' : 'Archive'}
            </button>
          </div>
        )}
      </div>

      {/* Confirm Delete Modal for Subject/Topic with Notes */}
      {confirmDeleteTarget && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>
            <strong>{confirmDeleteTarget.item.name}</strong> contains{' '}
            <strong>{confirmDeleteTarget.count}</strong> note(s). Delete anyway?
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const { kind, item } = confirmDeleteTarget;
                removeKnowledgeItem(
                  kind === 'subject' ? 'knowledgeSubjects' : 'knowledgeTopics',
                  item,
                  item.name
                );
                if (kind === 'subject' && activeSubjectId === item.id) setActiveSubjectId(null);
                if (kind === 'topic' && activeTopicId === item.id) setActiveTopicId(null);
                setConfirmDeleteTarget(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteTarget(null)}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {tab === 'subjects' && (
        <div className="space-y-5">
          {/* Breadcrumbs */}
          <nav className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <button
              type="button"
              onClick={() => {
                setActiveSubjectId(null);
                setActiveTopicId(null);
                setActiveNoteId(null);
              }}
              className="hover:text-[var(--text-primary)] font-medium"
            >
              All Subjects
            </button>
            {activeSubject && (
              <>
                <ChevronRight className="w-3.5 h-3.5" />
                <button
                  type="button"
                  onClick={() => {
                    setActiveTopicId(null);
                    setActiveNoteId(null);
                  }}
                  className="hover:text-[var(--text-primary)] font-medium"
                >
                  {activeSubject.name}
                </button>
              </>
            )}
            {activeTopic && (
              <>
                <ChevronRight className="w-3.5 h-3.5" />
                <button
                  type="button"
                  onClick={() => setActiveNoteId(null)}
                  className="hover:text-[var(--text-primary)] font-medium"
                >
                  {activeTopic.name}
                </button>
              </>
            )}
            {activeNote && (
              <>
                <ChevronRight className="w-3.5 h-3.5" />
                <span className="text-[var(--text-primary)] font-semibold truncate max-w-[180px]">
                  {activeNote.title}
                </span>
              </>
            )}
          </nav>

          {/* Note Editor View */}
          {noteDraft ? (
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-[var(--card-shadow)] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={noteDraft.title}
                  onChange={(e) => setNoteDraft((p) => ({ ...p, title: e.target.value }))}
                  className="text-2xl font-serif-display font-semibold bg-transparent focus:outline-none flex-1 min-w-[200px]"
                  placeholder="Note title..."
                />
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[var(--text-secondary)]">{saveLabel}</span>
                  <button
                    type="button"
                    onClick={() => setNoteDraft((p) => ({ ...p, pinned: !p.pinned }))}
                    className={`p-2 rounded-xl border ${
                      noteDraft.pinned
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)]'
                    }`}
                    title="Pin note"
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      removeKnowledgeItem('knowledgeNotes', activeNote, activeNote.title);
                      setActiveNoteId(null);
                    }}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"
                    title="Delete note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Move Subject / Topic + Tags */}
              <div className="flex flex-wrap gap-2 text-xs">
                <select
                  value={noteDraft.subjectId || ''}
                  onChange={(e) =>
                    setNoteDraft((p) => ({ ...p, subjectId: e.target.value, topicId: null }))
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                >
                  {knowledgeSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      Subject: {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={noteDraft.topicId || ''}
                  onChange={(e) =>
                    setNoteDraft((p) => ({ ...p, topicId: e.target.value || null }))
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                >
                  <option value="">No Topic</option>
                  {knowledgeTopics
                    .filter((t) => t.subjectId === noteDraft.subjectId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        Topic: {t.name}
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  value={(noteDraft.tags || []).join(', ')}
                  onChange={(e) =>
                    setNoteDraft((p) => ({
                      ...p,
                      tags: e.target.value
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean),
                    }))
                  }
                  placeholder="Tags (comma separated)..."
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] flex-1 min-w-[160px]"
                />
              </div>

              {/* Rich Blocks */}
              <div className="space-y-2.5">
                {(noteDraft.blocks || []).map((blk, i) => (
                  <div key={blk.id} className="flex items-start gap-2">
                    {blk.type === 'checklist' && (
                      <input
                        type="checkbox"
                        checked={Boolean(blk.checked)}
                        onChange={(e) =>
                          setNoteDraft((p) => ({
                            ...p,
                            blocks: p.blocks.map((b, idx) =>
                              idx === i ? { ...b, checked: e.target.checked } : b
                            ),
                          }))
                        }
                        className="mt-2 accent-[var(--accent)]"
                      />
                    )}
                    {blk.type === 'list' && <span className="mt-1.5 text-sm">•</span>}
                    <textarea
                      rows={blk.type === 'code' || blk.type === 'paragraph' ? 3 : 1}
                      value={blk.text}
                      onChange={(e) =>
                        setNoteDraft((p) => ({
                          ...p,
                          blocks: p.blocks.map((b, idx) =>
                            idx === i ? { ...b, text: e.target.value } : b
                          ),
                        }))
                      }
                      placeholder={`Write ${blk.type}...`}
                      className={`flex-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/60 focus:outline-none focus:ring-1 focus:ring-[var(--accent)] ${
                        blk.type === 'heading'
                          ? 'text-lg font-serif-display font-semibold'
                          : blk.type === 'code'
                          ? 'font-mono text-xs bg-black/20'
                          : blk.type === 'checklist' && blk.checked
                          ? 'text-sm line-through text-[var(--text-secondary)]'
                          : 'text-sm'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setNoteDraft((p) => ({
                          ...p,
                          blocks: p.blocks.filter((_, idx) => idx !== i),
                        }))
                      }
                      className="p-1.5 text-[var(--text-secondary)] hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    { type: 'heading', label: 'Heading', Icon: Type },
                    { type: 'paragraph', label: 'Text', Icon: BookOpen },
                    { type: 'list', label: 'List', Icon: List },
                    { type: 'checklist', label: 'Checklist', Icon: CheckSquare },
                    { type: 'code', label: 'Code', Icon: Code },
                  ].map(({ type, label, Icon }) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => addBlock(type)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-muted)] text-xs hover:text-[var(--accent)]"
                    >
                      <Icon className="w-3 h-3" /> + {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Saved Links */}
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                <h3 className="text-xs font-semibold flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[var(--accent)]" /> Saved Links
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  <input
                    type="text"
                    value={newLinkTitle}
                    onChange={(e) => setNewLinkTitle(e.target.value)}
                    placeholder="Link title"
                    className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                  />
                  <input
                    type="url"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newLinkUrl.trim()) return;
                      setNoteDraft((p) => ({
                        ...p,
                        links: [
                          ...(p.links || []),
                          { title: newLinkTitle.trim() || newLinkUrl.trim(), url: newLinkUrl.trim() },
                        ],
                      }));
                      setNewLinkTitle('');
                      setNewLinkUrl('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                  >
                    + Link
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(noteDraft.links || []).map((lnk, idx) => (
                    <a
                      key={idx}
                      href={lnk.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs px-3 py-1 rounded-full bg-[var(--bg-muted)] text-[var(--accent)] hover:underline"
                    >
                      {lnk.title} ↗
                    </a>
                  ))}
                </div>
              </div>

              {/* Flashcards (Spaced Repetition) */}
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                <h3 className="text-xs font-semibold flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-[var(--accent)]" /> Flashcards (Spaced Repetition)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <input
                    type="text"
                    value={newFcFront}
                    onChange={(e) => setNewFcFront(e.target.value)}
                    placeholder="Question / Front"
                    className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                  />
                  <input
                    type="text"
                    value={newFcBack}
                    onChange={(e) => setNewFcBack(e.target.value)}
                    placeholder="Answer / Back"
                    className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                  />
                  <button
                    type="button"
                    onClick={addFlashcard}
                    className="px-3 py-1.5 rounded-xl bg-[var(--accent)] text-white font-semibold"
                  >
                    + Add Flashcard
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(noteDraft.flashcards || []).map((fc) => (
                    <div
                      key={fc.id}
                      className="p-3 rounded-2xl bg-[var(--bg-base)]/70 border border-[var(--border-subtle)] text-xs space-y-2"
                    >
                      <p className="font-semibold">{fc.front}</p>
                      <p className="text-[var(--text-secondary)]">{fc.back}</p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          Due: {fc.nextReviewDate}
                        </span>
                        <div className="flex gap-1">
                          {[
                            { l: 'Again (1d)', d: 1 },
                            { l: 'Good (3d)', d: 3 },
                            { l: 'Easy (7d)', d: 7 },
                          ].map((opt) => (
                            <button
                              key={opt.d}
                              type="button"
                              onClick={() => reviewFlashcard(fc.id, opt.d)}
                              className="px-2 py-0.5 rounded-md bg-[var(--bg-muted)] hover:text-[var(--accent)]"
                            >
                              {opt.l}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : !activeSubjectId && !search.trim() ? (
            /* All Subjects View */
            <div className="space-y-6">
              <form
                onSubmit={handleCreateSubject}
                className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center gap-2.5"
              >
                <input
                  type="text"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="New subject (e.g. System Design, Philosophy)..."
                  className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm"
                />
                <div className="flex gap-1.5">
                  {SUBJECT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewSubColor(c)}
                      className={`w-6 h-6 rounded-full border-2 ${
                        newSubColor === c ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold"
                >
                  + Add Subject
                </button>
              </form>

              {visibleSubjects.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] p-10 text-center text-xs text-[var(--text-secondary)]">
                  No subjects yet. Create your first subject above to organize notes and flashcards.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleSubjects.map((sub, idx) => {
                    const count = knowledgeNotes.filter(
                      (n) => n.subjectId === sub.id && !n.archived
                    ).length;
                    return (
                      <div
                        key={sub.id}
                        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] flex flex-col justify-between gap-4 hover:border-[var(--accent)]/60 transition-all"
                      >
                        <button
                          type="button"
                          onClick={() => setActiveSubjectId(sub.id)}
                          className="text-left space-y-2"
                        >
                          <div
                            className="w-10 h-10 rounded-2xl flex items-center justify-center text-white"
                            style={{ backgroundColor: sub.color || '#ea7b58' }}
                          >
                            <BookOpen className="w-5 h-5" />
                          </div>
                          <h3 className="font-serif-display font-semibold text-lg">{sub.name}</h3>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {count} note{count === 1 ? '' : 's'}
                          </p>
                        </button>

                        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs">
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => reorderSubject(idx, -1)}
                              className="p-1 rounded-lg hover:bg-[var(--bg-muted)]"
                              title="Move up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => reorderSubject(idx, 1)}
                              className="p-1 rounded-lg hover:bg-[var(--bg-muted)]"
                              title="Move down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                upsertKnowledgeItem('knowledgeSubjects', {
                                  ...sub,
                                  archived: !sub.archived,
                                })
                              }
                              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                              title={sub.archived ? 'Unarchive' : 'Archive'}
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteSubjectOrTopic('subject', sub)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                              title="Delete subject"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Recently Edited Notes */}
              {recentNotes.length > 0 && (
                <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Recently Edited Notes
                  </h3>
                  <div className="space-y-2">
                    {recentNotes.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setActiveSubjectId(n.subjectId);
                          setActiveTopicId(n.topicId || null);
                          setActiveNoteId(n.id);
                        }}
                        className="w-full text-left p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] hover:border-[var(--accent)] flex justify-between text-xs"
                      >
                        <span className="font-medium">{n.title}</span>
                        <span className="text-[var(--text-secondary)]">
                          {n.updatedAt?.slice(0, 10)}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : (
            /* Inside Subject: Topics + Notes List */
            <div className="space-y-5">
              {activeSubjectId && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <form onSubmit={handleCreateTopic} className="flex gap-2">
                    <input
                      type="text"
                      value={newTopicName}
                      onChange={(e) => setNewTopicName(e.target.value)}
                      placeholder="Optional topic..."
                      className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium"
                    >
                      + Topic
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={handleCreateNote}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Note
                  </button>
                </div>
              )}

              {activeSubjectId && subjectTopics.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTopicId(null)}
                    className={`px-3 py-1 rounded-full text-xs border ${
                      !activeTopicId
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-transparent font-medium'
                        : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    All Notes
                  </button>
                  {subjectTopics.map((t) => (
                    <div key={t.id} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setActiveTopicId(t.id)}
                        className={`px-3 py-1 rounded-full text-xs border inline-flex items-center gap-1.5 ${
                          activeTopicId === t.id
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-transparent font-medium'
                            : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        <FolderOpen className="w-3 h-3" /> {t.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteSubjectOrTopic('topic', t)}
                        className="p-1 text-rose-500"
                        title="Delete topic"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {filteredNotes.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] p-10 text-center text-xs text-[var(--text-secondary)]">
                  No notes found here yet. Click <strong>New Note</strong> to start writing.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredNotes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setActiveSubjectId(n.subjectId);
                        setActiveTopicId(n.topicId || null);
                        setActiveNoteId(n.id);
                      }}
                      className="text-left p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate">{n.title}</span>
                        {n.pinned && <Pin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                        {n.blocks?.[0]?.text || 'Empty note'}
                      </p>
                      <p className="text-[10px] text-[var(--text-secondary)]">
                        {(n.flashcards || []).length} flashcards • {n.updatedAt?.slice(0, 10)}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* BOOKS / MOVIES / COURSES TAB */}
      {tab === 'media' && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!mediaTitle.trim()) return;
              await upsertKnowledgeItem('knowledgeMedia', {
                id: `med_${crypto.randomUUID().slice(0, 8)}`,
                kind: mediaKind,
                title: mediaTitle.trim(),
                creator: mediaCreator.trim(),
                status: 'planned',
                date: todayKey,
              });
              setMediaTitle('');
              setMediaCreator('');
            }}
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-wrap gap-2.5 text-sm"
          >
            <select
              value={mediaKind}
              onChange={(e) => setMediaKind(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            >
              <option value="book">Book</option>
              <option value="movie">Movie</option>
              <option value="course">Course</option>
            </select>
            <input
              type="text"
              required
              value={mediaTitle}
              onChange={(e) => setMediaTitle(e.target.value)}
              placeholder="Title..."
              className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
            <input
              type="text"
              value={mediaCreator}
              onChange={(e) => setMediaCreator(e.target.value)}
              placeholder="Author / Director / Platform"
              className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold"
            >
              + Add
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { kind: 'book', label: 'Books', Icon: BookOpen },
              { kind: 'movie', label: 'Movies', Icon: Film },
              { kind: 'course', label: 'Courses', Icon: GraduationCap },
            ].map(({ kind, label, Icon }) => {
              const items = knowledgeMedia.filter((m) => m.kind === kind);
              return (
                <section
                  key={kind}
                  className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
                >
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Icon className="w-4 h-4 text-[var(--accent)]" /> {label} ({items.length})
                  </h3>
                  <div className="space-y-2">
                    {items.map((m) => (
                      <div
                        key={m.id}
                        className="p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] text-xs space-y-1.5"
                      >
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold">{m.title}</span>
                          <button
                            type="button"
                            onClick={() => removeKnowledgeItem('knowledgeMedia', m, m.title)}
                            className="text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {m.creator && <p className="text-[var(--text-secondary)]">{m.creator}</p>}
                        <select
                          value={m.status}
                          onChange={(e) =>
                            upsertKnowledgeItem('knowledgeMedia', { ...m, status: e.target.value })
                          }
                          className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px]"
                        >
                          <option value="planned">Planned</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Completed</option>
                        </select>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* TODAY I LEARNED TAB */}
      {tab === 'til' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!tilText.trim()) return;
              await upsertKnowledgeItem('knowledgeMedia', {
                id: `til_${crypto.randomUUID().slice(0, 8)}`,
                kind: 'til',
                title: tilText.trim(),
                date: todayKey,
              });
              setTilText('');
            }}
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex gap-2"
          >
            <input
              type="text"
              value={tilText}
              onChange={(e) => setTilText(e.target.value)}
              placeholder="Today I learned..."
              className="flex-1 px-4 py-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-2xl bg-[var(--accent)] text-white text-xs font-semibold"
            >
              Save TIL
            </button>
          </form>

          <div className="space-y-2">
            {knowledgeMedia
              .filter((m) => m.kind === 'til')
              .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
              .map((t) => (
                <div
                  key={t.id}
                  className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-start justify-between gap-3 text-sm"
                >
                  <div>
                    <p className="text-[11px] text-[var(--accent)] font-semibold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> {t.date}
                    </p>
                    <p className="mt-0.5">{t.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeKnowledgeItem('knowledgeMedia', t, 'TIL')}
                    className="p-1 text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
