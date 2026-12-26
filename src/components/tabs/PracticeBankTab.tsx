import { useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  Layers,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DIFFICULTIES,
  MASTERY_STATUSES,
  PROBLEM_TYPES,
  type Difficulty,
  type MasteryStatus,
  type PracticeFilters,
  type PracticeProblem,
  type ProblemType,
  type StudyNote,
} from '../../types';
import { isProblemDue } from '../../lib/srs';
import { MarkdownView } from '../MarkdownView';

interface PracticeBankTabProps {
  problems: PracticeProblem[];
  notes: StudyNote[];
  initialFilters?: Partial<PracticeFilters>;
  onStartPractice: (filteredProblems: PracticeProblem[], label: string) => void;
  onGenerateProblems: () => void;
  onCreateProblem: () => void;
  onEditProblem: (problem: PracticeProblem) => void;
  onDeleteProblem: (problem: PracticeProblem) => void;
  onOpenSourceNote: (noteId: string, section?: string) => void;
}

export function PracticeBankTab({
  problems,
  notes,
  initialFilters,
  onStartPractice,
  onGenerateProblems,
  onCreateProblem,
  onEditProblem,
  onDeleteProblem,
  onOpenSourceNote,
}: PracticeBankTabProps) {
  const [filters, setFilters] = useState<PracticeFilters>({
    topic: initialFilters?.topic ?? '',
    difficulty: initialFilters?.difficulty ?? '',
    type: initialFilters?.type ?? '',
    sourceNoteId: initialFilters?.sourceNoteId ?? '',
    mastery: initialFilters?.mastery ?? '',
    search: initialFilters?.search ?? '',
  });

  const noteMap = useMemo(() => {
    const m = new Map<string, StudyNote>();
    notes.forEach((n) => m.set(n.id, n));
    return m;
  }, [notes]);

  const topics = useMemo(() => {
    return Array.from(new Set(problems.map((p) => p.topic).filter(Boolean))).sort();
  }, [problems]);

  const filteredProblems = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return problems.filter((p) => {
      if (filters.topic && p.topic !== filters.topic) return false;
      if (filters.difficulty && p.difficulty !== filters.difficulty) return false;
      if (filters.type && p.type !== filters.type) return false;
      if (filters.sourceNoteId && p.sourceNoteId !== filters.sourceNoteId) return false;
      if (filters.mastery === 'due') {
        if (!isProblemDue(p)) return false;
      } else if (filters.mastery && p.mastery !== filters.mastery) {
        return false;
      }
      if (q) {
        const hay = `${p.question} ${p.solution} ${p.topic} ${p.subtopic ?? ''} ${p.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [problems, filters]);

  const hasActiveFilter = Boolean(
    filters.topic ||
      filters.difficulty ||
      filters.type ||
      filters.sourceNoteId ||
      filters.mastery ||
      filters.search.trim(),
  );

  const sessionLabel = filters.topic
    ? filters.topic
    : filters.mastery === 'due'
      ? 'Due Queue'
      : filters.sourceNoteId
        ? noteMap.get(filters.sourceNoteId)?.title ?? 'Linked Note'
        : hasActiveFilter
          ? 'Filtered Practice'
          : 'All Problems';

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="toolbar">
        <div className="filter-bar">
          <div className="search-box">
            <Search size={14} className="search-icon" />
            <input
              className="input input-sm"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Search problems…"
            />
          </div>

          <select
            className="select select-sm"
            value={filters.topic}
            onChange={(e) => setFilters((f) => ({ ...f, topic: e.target.value }))}
          >
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            className="select select-sm"
            value={filters.difficulty}
            onChange={(e) =>
              setFilters((f) => ({ ...f, difficulty: e.target.value as Difficulty | '' }))
            }
          >
            <option value="">All difficulties</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            className="select select-sm"
            value={filters.type}
            onChange={(e) =>
              setFilters((f) => ({ ...f, type: e.target.value as ProblemType | '' }))
            }
          >
            <option value="">All types</option>
            {PROBLEM_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            className="select select-sm"
            value={filters.sourceNoteId}
            onChange={(e) => setFilters((f) => ({ ...f, sourceNoteId: e.target.value }))}
          >
            <option value="">All source notes</option>
            {notes.map((n) => (
              <option key={n.id} value={n.id}>{n.title}</option>
            ))}
          </select>

          <select
            className="select select-sm"
            value={filters.mastery}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                mastery: e.target.value as MasteryStatus | 'due' | '',
              }))
            }
          >
            <option value="">All mastery</option>
            <option value="due">Due Now</option>
            {MASTERY_STATUSES.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          {hasActiveFilter && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() =>
                setFilters({
                  topic: '',
                  difficulty: '',
                  type: '',
                  sourceNoteId: '',
                  mastery: '',
                  search: '',
                })
              }
            >
              Reset
            </button>
          )}
        </div>

        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={notes.length === 0}
            onClick={onGenerateProblems}
          >
            <Sparkles size={13} /> Generate from Notes
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCreateProblem}>
            <Plus size={14} /> New Problem
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={filteredProblems.length === 0}
            onClick={() => onStartPractice(filteredProblems, sessionLabel)}
          >
            <Play size={13} /> Practice ({filteredProblems.length})
          </button>
        </div>
      </div>

      {problems.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">
            <Layers size={22} />
          </div>
          <h3>No practice problems yet</h3>
          <p>
            Generate categorized problems directly from your uploaded notes, or create custom exercises manually.
          </p>
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={notes.length === 0}
              onClick={onGenerateProblems}
            >
              <Sparkles size={15} /> Generate from Notes
            </button>
            <button type="button" className="btn btn-secondary" onClick={onCreateProblem}>
              <Plus size={15} /> Create Manually
            </button>
          </div>
        </div>
      ) : filteredProblems.length === 0 ? (
        <div className="card empty-state">
          <h3>No problems match these filters</h3>
          <p>Adjust your topic, difficulty, type, source note, or mastery filter.</p>
        </div>
      ) : (
        <div className="problem-list">
          {filteredProblems.map((prob) => {
            const sourceNote = prob.sourceNoteId ? noteMap.get(prob.sourceNoteId) : undefined;
            return (
              <article key={prob.id} className="card card-hover problem-item">
                <div className="row-between" style={{ flexWrap: 'wrap' }}>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="badge badge-info">{prob.type}</span>
                    <span className={`badge badge-${prob.difficulty.toLowerCase()}`}>
                      {prob.difficulty}
                    </span>
                    <span
                      className={`badge badge-${prob.mastery.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      {prob.mastery}
                    </span>
                    <span className="badge">{prob.topic}</span>
                    {prob.subtopic && <span className="badge">{prob.subtopic}</span>}
                  </div>
                  <div className="row" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onStartPractice([prob], prob.topic)}
                    >
                      <Play size={12} /> Try
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Edit problem"
                      aria-label="Edit problem"
                      onClick={() => onEditProblem(prob)}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Delete problem"
                      aria-label="Delete problem"
                      onClick={() => onDeleteProblem(prob)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="problem-item-prompt">
                  <MarkdownView content={prob.question} compact />
                </div>

                <div className="row-between" style={{ flexWrap: 'wrap', paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    {sourceNote ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ height: 24, padding: '0 6px', fontSize: 12 }}
                        onClick={() => onOpenSourceNote(sourceNote.id, prob.sourceSection)}
                      >
                        <BookOpen size={12} />
                        {sourceNote.title}
                        {prob.sourceSection ? ` › ${prob.sourceSection}` : ''}
                      </button>
                    ) : (
                      <span className="xs muted">Manual problem</span>
                    )}
                    {prob.tags.map((t) => (
                      <span key={t} className="tag-chip">#{t}</span>
                    ))}
                  </div>
                  <span className="xs muted mono">
                    {prob.reps} rep{prob.reps === 1 ? '' : 's'}
                    {prob.lapses > 0 ? ` · ${prob.lapses} lapse${prob.lapses === 1 ? '' : 's'}` : ''}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
