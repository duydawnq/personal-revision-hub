import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Columns2,
  Edit3,
  Eye,
  Lightbulb,
  RotateCcw,
  X,
} from 'lucide-react';
import type {
  ConfidenceRating,
  PracticeProblem,
  StudyNote,
  Subject,
} from '../types';
import { previewInterval } from '../lib/srs';
import { clamp, isTypingInInput } from '../lib/utils';
import { MarkdownView } from './MarkdownView';
import { NoteViewer } from './NoteViewer';

interface PracticeSessionProps {
  subject: Subject;
  title: string;
  initialQueue: PracticeProblem[];
  allNotes: StudyNote[];
  initialNoteId?: string;
  initialNoteSection?: string;
  startSplitView?: boolean;
  onRateProblem: (problem: PracticeProblem, rating: ConfidenceRating) => Promise<void>;
  onLogMistake: (problem: PracticeProblem) => void;
  onEditProblem: (problem: PracticeProblem) => void;
  onClose: () => void;
}

const RATING_BUTTONS: Array<{
  rating: ConfidenceRating;
  key: string;
  className: string;
}> = [
  { rating: 'Again', key: '1', className: 'again' },
  { rating: 'Hard', key: '2', className: 'hard' },
  { rating: 'Good', key: '3', className: 'good' },
  { rating: 'Easy', key: '4', className: 'easy' },
];

export function PracticeSession({
  subject,
  title,
  initialQueue,
  allNotes,
  initialNoteId,
  initialNoteSection,
  startSplitView = false,
  onRateProblem,
  onLogMistake,
  onEditProblem,
  onClose,
}: PracticeSessionProps) {
  const [queueIds, setQueueIds] = useState<string[]>(() => initialQueue.map((p) => p.id));
  const [retriedSet, setRetriedSet] = useState<Set<string>>(() => new Set());
  const [problemMap, setProblemMap] = useState<Map<string, PracticeProblem>>(() => {
    const m = new Map<string, PracticeProblem>();
    initialQueue.forEach((p) => m.set(p.id, p));
    return m;
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [scratchpad, setScratchpad] = useState('');
  const [showNotePane, setShowNotePane] = useState(startSplitView);
  const [manualNoteId, setManualNoteId] = useState<string>(initialNoteId ?? '');
  const [notePaneWidth, setNotePaneWidth] = useState(460);
  const [mobilePane, setMobilePane] = useState<'practice' | 'note'>('practice');
  const [ratingsSummary, setRatingsSummary] = useState<Record<ConfidenceRating, number>>({
    Again: 0,
    Hard: 0,
    Good: 0,
    Easy: 0,
  });
  const [finished, setFinished] = useState(queueIds.length === 0);
  const draggingSplitRef = useRef(false);

  // Sync updated problem objects from parent edits cleanly
  useEffect(() => {
    setProblemMap((prev) => {
      const next = new Map(prev);
      for (const p of initialQueue) {
        next.set(p.id, p);
      }
      return next;
    });
  }, [initialQueue]);

  const currentProblem = !finished ? problemMap.get(queueIds[currentIndex]) : undefined;

  const activeNoteId = manualNoteId || currentProblem?.sourceNoteId || allNotes[0]?.id || '';
  const activeNote = useMemo(
    () => allNotes.find((n) => n.id === activeNoteId),
    [allNotes, activeNoteId],
  );

  // Reset per-card UI state when switching card
  useEffect(() => {
    setRevealed(false);
    setShowHint(false);
    setSelectedOption(null);
    setScratchpad('');
    if (currentProblem?.sourceNoteId) {
      setManualNoteId(currentProblem.sourceNoteId);
    }
  }, [currentIndex, currentProblem?.id, currentProblem?.sourceNoteId]);

  const handleRate = useCallback(
    async (rating: ConfidenceRating) => {
      if (!currentProblem) return;
      await onRateProblem(currentProblem, rating);
      setRatingsSummary((prev) => ({ ...prev, [rating]: prev[rating] + 1 }));

      let nextQueue = queueIds;
      // Resurface cards rated "Again" once more within the same session
      if (rating === 'Again' && !retriedSet.has(currentProblem.id)) {
        const insertAt = Math.min(queueIds.length, currentIndex + 3);
        nextQueue = [
          ...queueIds.slice(0, insertAt),
          currentProblem.id,
          ...queueIds.slice(insertAt),
        ];
        setQueueIds(nextQueue);
        setRetriedSet((prev) => new Set(prev).add(currentProblem.id));
      }

      if (currentIndex + 1 >= nextQueue.length) {
        setFinished(true);
      } else {
        setCurrentIndex((i) => i + 1);
      }
    },
    [currentProblem, currentIndex, onRateProblem, queueIds, retriedSet],
  );

  // Keyboard shortcuts during practice
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('.modal-backdrop')) return;
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (finished || isTypingInInput(e.target)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key === 'h' || e.key === 'H') {
        if (currentProblem?.hint) setShowHint((v) => !v);
      } else if (e.key === 'n' || e.key === 'N') {
        setShowNotePane((v) => !v);
      } else if (e.key === 'e' || e.key === 'E') {
        if (currentProblem) onLogMistake(currentProblem);
      } else if (revealed && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        const map: Record<string, ConfidenceRating> = {
          '1': 'Again',
          '2': 'Hard',
          '3': 'Good',
          '4': 'Easy',
        };
        void handleRate(map[e.key]);
      } else if (e.key === 'ArrowRight' && currentIndex + 1 < queueIds.length) {
        setCurrentIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        setCurrentIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, currentProblem, finished, handleRate, onClose, onLogMistake, queueIds.length, revealed]);

  // Split pane drag resizing
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingSplitRef.current) return;
      const width = window.innerWidth - e.clientX;
      setNotePaneWidth(clamp(width, 300, Math.max(360, window.innerWidth * 0.62)));
    };
    const onUp = () => {
      draggingSplitRef.current = false;
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const progressPct = queueIds.length > 0
    ? finished
      ? 100
      : Math.round((currentIndex / queueIds.length) * 100)
    : 0;

  const totalRated =
    ratingsSummary.Again + ratingsSummary.Hard + ratingsSummary.Good + ratingsSummary.Easy;

  const handleRestart = () => {
    setQueueIds(initialQueue.map((p) => p.id));
    setRetriedSet(new Set());
    setCurrentIndex(0);
    setFinished(initialQueue.length === 0);
    setRatingsSummary({ Again: 0, Hard: 0, Good: 0, Easy: 0 });
  };

  return (
    <div
      className="practice-overlay"
      style={{ '--subject-color': subject.color } as React.CSSProperties}
    >
      <header className="practice-topbar">
        <div className="row" style={{ minWidth: 0, gap: 10 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <ArrowLeft size={15} />
            Exit
          </button>
          <span
            className="nav-subject-dot"
            style={{ background: subject.color }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 640, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {subject.name} · {title}
            </div>
            {!finished && queueIds.length > 0 && (
              <div className="xs muted">
                Card {currentIndex + 1} of {queueIds.length}
                {retriedSet.size > 0 ? ` · ${retriedSet.size} re-queued` : ''}
              </div>
            )}
          </div>
        </div>

        <div className="row" style={{ gap: 8 }}>
          {showNotePane && (
            <div className="pill-switch mobile-pane-switch">
              <button
                type="button"
                className={mobilePane === 'practice' ? 'active' : ''}
                onClick={() => setMobilePane('practice')}
              >
                Problem
              </button>
              <button
                type="button"
                className={mobilePane === 'note' ? 'active' : ''}
                onClick={() => setMobilePane('note')}
              >
                Note
              </button>
            </div>
          )}

          <button
            type="button"
            className={`btn btn-sm ${showNotePane ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setShowNotePane((v) => !v);
              setMobilePane('note');
            }}
            title="Toggle side-by-side source note (N)"
          >
            <Columns2 size={14} />
            {showNotePane ? 'Hide Note' : 'Source Note'}
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close session">
            <X size={18} />
          </button>
        </div>
      </header>

      <div className="practice-progress-line">
        <div style={{ width: `${progressPct}%` }} />
      </div>

      <div className="practice-workspace">
        <main className={`practice-pane ${showNotePane && mobilePane === 'note' ? 'mobile-hidden' : ''}`}>
          {finished ? (
            <div className="practice-card-shell" style={{ marginTop: 28 }}>
              <div className="card practice-card" style={{ alignItems: 'center', textAlign: 'center' }}>
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: '50%',
                    background: 'var(--ok-soft)',
                    color: 'var(--ok)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <CheckCircle2 size={28} />
                </div>
                <div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>Session Complete</h2>
                  <p className="secondary" style={{ marginTop: 4 }}>
                    You rated <strong>{totalRated}</strong> review{totalRated === 1 ? '' : 's'} in <strong>{subject.name}</strong>.
                    Spaced-repetition schedules are saved locally.
                  </p>
                </div>

                <div className="rating-grid" style={{ width: '100%' }}>
                  {RATING_BUTTONS.map((r) => (
                    <div
                      key={r.rating}
                      className="card"
                      style={{ padding: '12px 10px', textAlign: 'center', background: 'var(--bg-subtle)' }}
                    >
                      <div style={{ fontSize: 22, fontWeight: 700 }}>{ratingsSummary[r.rating]}</div>
                      <div className="xs muted">{r.rating}</div>
                    </div>
                  ))}
                </div>

                <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 6 }}>
                  <button type="button" className="btn btn-secondary" onClick={handleRestart}>
                    <RotateCcw size={14} />
                    Practice Again
                  </button>
                  <button type="button" className="btn btn-primary" onClick={onClose}>
                    Back to {subject.name}
                  </button>
                </div>
              </div>
            </div>
          ) : currentProblem ? (
            <div className="practice-card-shell">
              <div className="row-between" style={{ flexWrap: 'wrap' }}>
                <div className="row-wrap" style={{ gap: 6 }}>
                  <span className="badge badge-info">{currentProblem.type}</span>
                  <span className={`badge badge-${currentProblem.difficulty.toLowerCase()}`}>
                    {currentProblem.difficulty}
                  </span>
                  <span
                    className={`badge badge-${currentProblem.mastery.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    {currentProblem.mastery}
                  </span>
                  <span className="badge">{currentProblem.topic}</span>
                  {currentProblem.subtopic && (
                    <span className="badge">{currentProblem.subtopic}</span>
                  )}
                </div>

                <div className="row" style={{ gap: 4 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onEditProblem(currentProblem)}
                    title="Edit problem"
                  >
                    <Edit3 size={13} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onLogMistake(currentProblem)}
                    title="Log mistake to Error Log (E)"
                  >
                    <AlertTriangle size={13} />
                    Log Error
                  </button>
                </div>
              </div>

              <div className="card practice-card">
                <div style={{ fontSize: 16 }}>
                  <MarkdownView content={currentProblem.question} />
                </div>

                {currentProblem.type === 'Multiple Choice' &&
                  currentProblem.options &&
                  currentProblem.options.length > 0 && (
                    <div className="stack" style={{ gap: 8 }}>
                      {currentProblem.options.map((opt, idx) => {
                        const isPicked = selectedOption === idx;
                        const isCorrect = idx === (currentProblem.correctOptionIndex ?? 0);
                        let stateClass = '';
                        if (revealed) {
                          if (isCorrect) stateClass = 'correct';
                          else if (isPicked) stateClass = 'wrong';
                        } else if (isPicked) {
                          stateClass = 'selected';
                        }
                        return (
                          <button
                            key={idx}
                            type="button"
                            className={`mcq-option ${stateClass}`}
                            disabled={revealed}
                            onClick={() => {
                              setSelectedOption(idx);
                              setRevealed(true);
                            }}
                          >
                            <span className="mcq-letter">{String.fromCharCode(65 + idx)}</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <MarkdownView content={opt} compact />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                {(currentProblem.type === 'Coding / Short Answer' ||
                  currentProblem.type === 'Worked Calculation' ||
                  currentProblem.type === 'Free Recall') &&
                  !revealed && (
                    <div className="field">
                      <label className="field-label xs muted">
                        Scratchpad / Your Attempt (optional — press Space outside to reveal)
                      </label>
                      <textarea
                        className={`textarea ${currentProblem.type === 'Coding / Short Answer' ? 'mono' : ''}`}
                        style={{ minHeight: 82 }}
                        value={scratchpad}
                        onChange={(e) => setScratchpad(e.target.value)}
                        placeholder="Write out your answer or steps before revealing..."
                      />
                    </div>
                  )}

                {showHint && currentProblem.hint && (
                  <div className="hint-box">
                    <div className="row" style={{ gap: 6, fontWeight: 620, marginBottom: 2 }}>
                      <Lightbulb size={14} /> Hint
                    </div>
                    <MarkdownView content={currentProblem.hint} compact />
                  </div>
                )}

                {revealed ? (
                  <div className="solution-box stack" style={{ gap: 8 }}>
                    <div className="xs muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--ok)' }}>
                      Solution / Explanation
                    </div>
                    <MarkdownView content={currentProblem.solution} />
                    {currentProblem.sourceNoteId && (
                      <div className="row-wrap" style={{ paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setManualNoteId(currentProblem.sourceNoteId ?? '');
                            setShowNotePane(true);
                            setMobilePane('note');
                          }}
                        >
                          <BookOpen size={13} />
                          Review source note
                          {currentProblem.sourceSection ? `: ${currentProblem.sourceSection}` : ''}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="row-between" style={{ flexWrap: 'wrap', paddingTop: 4 }}>
                    <div className="row">
                      {currentProblem.hint && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setShowHint((v) => !v)}
                        >
                          <Lightbulb size={14} />
                          {showHint ? 'Hide Hint' : 'Show Hint'} <kbd>H</kbd>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-lg"
                      onClick={() => setRevealed(true)}
                    >
                      <Eye size={16} />
                      Reveal Answer <kbd style={{ background: 'rgba(255,255,255,0.2)', borderColor: 'rgba(255,255,255,0.35)', color: '#fff' }}>Space</kbd>
                    </button>
                  </div>
                )}
              </div>

              {revealed && (
                <div className="stack" style={{ gap: 8 }}>
                  <div className="xs muted" style={{ textAlign: 'center', fontWeight: 560 }}>
                    How confidently did you recall this?
                  </div>
                  <div className="rating-grid">
                    {RATING_BUTTONS.map((btn) => (
                      <button
                        key={btn.rating}
                        type="button"
                        className={`rating-btn ${btn.className}`}
                        onClick={() => void handleRate(btn.rating)}
                      >
                        <strong>
                          <kbd>{btn.key}</kbd>
                          {btn.rating}
                        </strong>
                        <span>Next in {previewInterval(currentProblem, btn.rating)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="row-between" style={{ marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  <ArrowLeft size={14} /> Previous
                </button>
                <div className="shortcut-strip">
                  <span className="shortcut-item"><kbd>Space</kbd> Reveal</span>
                  <span className="shortcut-item"><kbd>1</kbd>–<kbd>4</kbd> Rate</span>
                  <span className="shortcut-item"><kbd>H</kbd> Hint</span>
                  <span className="shortcut-item"><kbd>N</kbd> Note</span>
                  <span className="shortcut-item"><kbd>E</kbd> Error</span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={currentIndex + 1 >= queueIds.length}
                  onClick={() => setCurrentIndex((i) => Math.min(queueIds.length - 1, i + 1))}
                >
                  Skip <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : null}
        </main>

        {showNotePane && (
          <>
            <div
              className="split-resizer"
              role="separator"
              aria-orientation="vertical"
              title="Drag to resize note viewer"
              onMouseDown={() => {
                draggingSplitRef.current = true;
                document.body.style.cursor = 'col-resize';
              }}
            />
            <aside
              className={`note-side-pane ${mobilePane === 'practice' ? 'mobile-hidden' : ''}`}
              style={{ width: notePaneWidth }}
            >
              <div className="note-side-header">
                <div className="row" style={{ flex: 1, minWidth: 0 }}>
                  <BookOpen size={14} color="var(--text-muted)" />
                  <select
                    className="select select-sm"
                    value={activeNoteId}
                    onChange={(e) => setManualNoteId(e.target.value)}
                    aria-label="Choose note to view"
                  >
                    {allNotes.length === 0 ? (
                      <option value="">No notes uploaded</option>
                    ) : (
                      allNotes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    setShowNotePane(false);
                    setMobilePane('practice');
                  }}
                  aria-label="Close source note pane"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="note-side-body">
                {activeNote ? (
                  <NoteViewer
                    note={activeNote}
                    linkedProblemCount={0}
                    compact
                    scrollToSection={
                      activeNote.id === currentProblem?.sourceNoteId
                        ? currentProblem.sourceSection
                        : initialNoteId === activeNote.id
                          ? initialNoteSection
                          : undefined
                    }
                  />
                ) : (
                  <div className="small muted">
                    Upload a note in this subject to read it side-by-side while practicing.
                  </div>
                )}
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
