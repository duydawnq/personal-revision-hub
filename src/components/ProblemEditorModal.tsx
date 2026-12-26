import { useState, type FormEvent } from 'react';
import { Eye, Plus, Trash2, X } from 'lucide-react';
import {
  DIFFICULTIES,
  PROBLEM_TYPES,
  type Difficulty,
  type PracticeProblem,
  type ProblemType,
  type StudyNote,
} from '../types';
import { normalizeTags, uid } from '../lib/utils';
import { MarkdownView } from './MarkdownView';

interface ProblemEditorModalProps {
  subjectId: string;
  notes: StudyNote[];
  existingTopics: string[];
  existing?: PracticeProblem;
  defaultSourceNoteId?: string;
  onClose: () => void;
  onSave: (problem: PracticeProblem) => Promise<void>;
}

export function ProblemEditorModal({
  subjectId,
  notes,
  existingTopics,
  existing,
  defaultSourceNoteId,
  onClose,
  onSave,
}: ProblemEditorModalProps) {
  const [topic, setTopic] = useState(existing?.topic ?? '');
  const [subtopic, setSubtopic] = useState(existing?.subtopic ?? '');
  const [difficulty, setDifficulty] = useState<Difficulty>(existing?.difficulty ?? 'Medium');
  const [type, setType] = useState<ProblemType>(existing?.type ?? 'Concept Check / Flashcard');
  const [sourceNoteId, setSourceNoteId] = useState(
    existing?.sourceNoteId ?? defaultSourceNoteId ?? '',
  );
  const [sourceSection, setSourceSection] = useState(existing?.sourceSection ?? '');
  const [question, setQuestion] = useState(existing?.question ?? '');
  const [hint, setHint] = useState(existing?.hint ?? '');
  const [solution, setSolution] = useState(existing?.solution ?? '');
  const [options, setOptions] = useState<string[]>(
    existing?.options && existing.options.length >= 2
      ? existing.options
      : ['', '', '', ''],
  );
  const [correctOptionIndex, setCorrectOptionIndex] = useState(
    existing?.correctOptionIndex ?? 0,
  );
  const [tagsText, setTagsText] = useState(existing?.tags.join(', ') ?? '');
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) {
      setError('Question text is required.');
      return;
    }
    if (!solution.trim()) {
      setError('Solution / explanation is required.');
      return;
    }
    let cleanOptions: string[] | undefined;
    let cleanCorrect: number | undefined;
    if (type === 'Multiple Choice') {
      const kept = options.map((o, idx) => ({ text: o.trim(), idx })).filter((o) => o.text.length > 0);
      if (kept.length < 2) {
        setError('Multiple Choice problems need at least 2 options.');
        return;
      }
      cleanOptions = kept.map((o) => o.text);
      const found = kept.findIndex((o) => o.idx === correctOptionIndex);
      cleanCorrect = found >= 0 ? found : 0;
    }

    const now = Date.now();
    await onSave({
      id: existing?.id ?? uid('prob'),
      subjectId,
      sourceNoteId: sourceNoteId || undefined,
      sourceSection: sourceSection.trim() || undefined,
      sourceExcerpt: existing?.sourceExcerpt,
      topic: topic.trim() || 'General',
      subtopic: subtopic.trim() || undefined,
      difficulty,
      type,
      question: question.trim(),
      options: cleanOptions,
      correctOptionIndex: cleanCorrect,
      hint: hint.trim() || undefined,
      solution: solution.trim(),
      codeLanguage: existing?.codeLanguage,
      tags: normalizeTags(tagsText),
      mastery: existing?.mastery ?? 'New',
      reps: existing?.reps ?? 0,
      lapses: existing?.lapses ?? 0,
      ease: existing?.ease ?? 2.5,
      intervalDays: existing?.intervalDays ?? 0,
      dueAt: existing?.dueAt ?? now,
      lastReviewedAt: existing?.lastReviewedAt,
      lastRating: existing?.lastRating,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="modal-panel wide"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <div className="row" style={{ gap: 12 }}>
            <h2>{existing ? 'Edit Practice Problem' : 'Create Practice Problem'}</h2>
            <button
              type="button"
              className={`btn btn-sm ${preview ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setPreview((v) => !v)}
            >
              <Eye size={14} />
              {preview ? 'Back to Edit' : 'Preview Markdown/LaTeX'}
            </button>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {preview ? (
            <div className="stack" style={{ gap: 16 }}>
              <div className="card card-pad stack">
                <div className="xs muted" style={{ fontWeight: 650, textTransform: 'uppercase' }}>
                  Question Preview
                </div>
                <MarkdownView content={question || '*Empty question*'} />
                {type === 'Multiple Choice' && (
                  <div className="stack" style={{ gap: 6 }}>
                    {options.filter((o) => o.trim()).map((opt, idx) => (
                      <div
                        key={idx}
                        className={`mcq-option ${idx === correctOptionIndex ? 'correct' : ''}`}
                        style={{ cursor: 'default' }}
                      >
                        <span className="mcq-letter">{String.fromCharCode(65 + idx)}</span>
                        <MarkdownView content={opt} compact />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {hint && (
                <div className="hint-box">
                  <strong>Hint:</strong> <MarkdownView content={hint} compact />
                </div>
              )}
              <div className="solution-box">
                <div className="xs muted" style={{ fontWeight: 650, textTransform: 'uppercase', marginBottom: 6 }}>
                  Solution / Explanation
                </div>
                <MarkdownView content={solution || '*Empty solution*'} />
              </div>
            </div>
          ) : (
            <>
              <div className="grid-3">
                <div className="field">
                  <label className="field-label">Problem Type</label>
                  <select
                    className="select"
                    value={type}
                    onChange={(e) => setType(e.target.value as ProblemType)}
                  >
                    {PROBLEM_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Difficulty</label>
                  <select
                    className="select"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Source Note</label>
                  <select
                    className="select"
                    value={sourceNoteId}
                    onChange={(e) => setSourceNoteId(e.target.value)}
                  >
                    <option value="">No linked note</option>
                    {notes.map((n) => (
                      <option key={n.id} value={n.id}>{n.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid-3">
                <div className="field">
                  <label className="field-label">Topic</label>
                  <input
                    list="topic-suggestions"
                    className="input"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g., Integration by Parts"
                  />
                  <datalist id="topic-suggestions">
                    {existingTopics.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
                <div className="field">
                  <label className="field-label">Subtopic <span className="muted">(opt)</span></label>
                  <input
                    className="input"
                    value={subtopic}
                    onChange={(e) => setSubtopic(e.target.value)}
                    placeholder="e.g., LIATE Rule"
                  />
                </div>
                <div className="field">
                  <label className="field-label">Section Anchor <span className="muted">(opt)</span></label>
                  <input
                    className="input"
                    value={sourceSection}
                    onChange={(e) => setSourceSection(e.target.value)}
                    placeholder="Heading inside note"
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label">
                  Question <span className="muted">(Markdown, LaTeX, code blocks)</span>
                </label>
                <textarea
                  className="textarea mono"
                  style={{ minHeight: 110 }}
                  value={question}
                  onChange={(e) => {
                    setQuestion(e.target.value);
                    setError('');
                  }}
                  placeholder="Evaluate $\int x e^x \, dx$..."
                />
              </div>

              {type === 'Multiple Choice' && (
                <div className="field">
                  <div className="field-label">
                    <span>Options (select the correct answer)</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setOptions((prev) => [...prev, ''])}
                    >
                      <Plus size={13} /> Add Option
                    </button>
                  </div>
                  <div className="stack" style={{ gap: 7 }}>
                    {options.map((opt, idx) => (
                      <div key={idx} className="row">
                        <input
                          type="radio"
                          name="correct-opt"
                          checked={correctOptionIndex === idx}
                          onChange={() => setCorrectOptionIndex(idx)}
                          title="Mark as correct answer"
                          style={{ accentColor: 'var(--ok)', width: 16, height: 16 }}
                        />
                        <input
                          className="input"
                          value={opt}
                          placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                          onChange={(e) =>
                            setOptions((prev) =>
                              prev.map((item, i) => (i === idx ? e.target.value : item)),
                            )
                          }
                        />
                        {options.length > 2 && (
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => {
                              setOptions((prev) => prev.filter((_, i) => i !== idx));
                              if (correctOptionIndex === idx) setCorrectOptionIndex(0);
                              else if (correctOptionIndex > idx) {
                                setCorrectOptionIndex((c) => c - 1);
                              }
                            }}
                            aria-label="Remove option"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="field">
                <label className="field-label">Hint <span className="muted">(optional)</span></label>
                <input
                  className="input"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  placeholder="A gentle nudge before revealing the answer"
                />
              </div>

              <div className="field">
                <label className="field-label">Solution / Explanation</label>
                <textarea
                  className="textarea mono"
                  style={{ minHeight: 120 }}
                  value={solution}
                  onChange={(e) => {
                    setSolution(e.target.value);
                    setError('');
                  }}
                  placeholder="Step-by-step derivation, explanation, or model answer..."
                />
              </div>

              <div className="field">
                <label className="field-label">Tags <span className="muted">(comma-separated)</span></label>
                <input
                  className="input"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="exam, high-yield"
                />
              </div>
            </>
          )}

          {error && (
            <div className="small" style={{ color: 'var(--bad)' }}>
              {error}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {existing ? 'Save Problem' : 'Add to Practice Bank'}
          </button>
        </div>
      </form>
    </div>
  );
}
