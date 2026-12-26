import { useMemo, useState } from 'react';
import { Check, Copy, FileJson, Sparkles, Wand2, X } from 'lucide-react';
import {
  DIFFICULTIES,
  PROBLEM_TYPES,
  type Difficulty,
  type PracticeProblem,
  type ProblemType,
  type StudyNote,
} from '../types';
import {
  buildExternalAIPrompt,
  draftToProblem,
  generateProblemsFromNotes,
  parseImportedProblemsJSON,
  type GeneratedProblemDraft,
} from '../lib/problemGenerator';

interface ProblemGeneratorModalProps {
  subjectId: string;
  subjectName: string;
  notes: StudyNote[];
  initialNoteIds?: string[];
  onClose: () => void;
  onSaveProblems: (problems: PracticeProblem[]) => Promise<void>;
}

export function ProblemGeneratorModal({
  subjectId,
  subjectName,
  notes,
  initialNoteIds,
  onClose,
  onSaveProblems,
}: ProblemGeneratorModalProps) {
  const [tab, setTab] = useState<'auto' | 'import'>('auto');
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>(
    initialNoteIds && initialNoteIds.length > 0
      ? initialNoteIds
      : notes.slice(0, 1).map((n) => n.id),
  );
  const [maxPerNote, setMaxPerNote] = useState(6);
  const [defaultDifficulty, setDefaultDifficulty] = useState<Difficulty | 'auto'>('auto');
  const [allowedTypes, setAllowedTypes] = useState<ProblemType[]>([...PROBLEM_TYPES]);
  const [drafts, setDrafts] = useState<GeneratedProblemDraft[] | null>(null);
  const [jsonInput, setJsonInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedNotes = useMemo(
    () => notes.filter((n) => selectedNoteIds.includes(n.id)),
    [notes, selectedNoteIds],
  );

  const toggleNoteId = (id: string) => {
    setSelectedNoteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAllowedType = (type: ProblemType) => {
    setAllowedTypes((prev) => {
      if (prev.includes(type)) {
        return prev.length === 1 ? prev : prev.filter((t) => t !== type);
      }
      return [...prev, type];
    });
  };

  const handleGenerate = () => {
    setError('');
    if (selectedNotes.length === 0) {
      setError('Select at least one note to extract concepts from.');
      return;
    }
    const generated = generateProblemsFromNotes(selectedNotes, {
      maxPerNote,
      allowedTypes,
      defaultDifficulty,
    });
    if (generated.length === 0) {
      setError(
        'No extractable text was found in the selected notes. Add text content or a summary to PDFs/screenshots first.',
      );
      return;
    }
    setDrafts(generated);
  };

  const updateDraft = (tempId: string, patch: Partial<GeneratedProblemDraft>) => {
    setDrafts((prev) =>
      prev ? prev.map((d) => (d.tempId === tempId ? { ...d, ...patch } : d)) : prev,
    );
  };

  const handleSaveDrafts = async () => {
    if (!drafts) return;
    const chosen = drafts.filter((d) => d.selected && d.question.trim() && d.solution.trim());
    if (chosen.length === 0) {
      setError('Select at least one valid problem to save.');
      return;
    }
    setSaving(true);
    try {
      await onSaveProblems(chosen.map((d) => draftToProblem(d, subjectId)));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleImportJson = async () => {
    setError('');
    try {
      const imported = parseImportedProblemsJSON(
        jsonInput,
        subjectId,
        selectedNoteIds[0],
        notes,
      );
      if (imported.length === 0) {
        setError('JSON array contained no valid problems.');
        return;
      }
      setSaving(true);
      await onSaveProblems(imported);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPrompt = async () => {
    const prompt = buildExternalAIPrompt(subjectName, selectedNotes);
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not access clipboard. Select notes and copy manually.');
    }
  };

  const selectedDraftCount = drafts?.filter((d) => d.selected).length ?? 0;

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-panel xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="row" style={{ gap: 12 }}>
            <h2>Generate Problems from Notes</h2>
            <div className="pill-switch">
              <button
                type="button"
                className={tab === 'auto' ? 'active' : ''}
                onClick={() => setTab('auto')}
              >
                <Wand2 size={13} /> Auto-Extract (Local)
              </button>
              <button
                type="button"
                className={tab === 'import' ? 'active' : ''}
                onClick={() => setTab('import')}
              >
                <FileJson size={13} /> JSON / AI Prompt
              </button>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {tab === 'auto' ? (
            drafts === null ? (
              <div className="stack" style={{ gap: 16 }}>
                <div className="small secondary">
                  Choose one or more notes in <strong>{subjectName}</strong>. Key definitions, LaTeX formulas, code snippets, vocabulary tables, rules, and bullet lists are extracted locally (zero API key required), and you can customize every card before saving.
                </div>

                <div className="field">
                  <div className="field-label">
                    <span>Source Notes ({selectedNoteIds.length} selected)</span>
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ height: 22, fontSize: 11.5 }}
                        onClick={() => setSelectedNoteIds(notes.map((n) => n.id))}
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ height: 22, fontSize: 11.5 }}
                        onClick={() => setSelectedNoteIds([])}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div
                    className="card"
                    style={{ maxHeight: 230, overflowY: 'auto', padding: 6, display: 'flex', flexDirection: 'column', gap: 4 }}
                  >
                    {notes.length === 0 ? (
                      <div className="small muted" style={{ padding: 12 }}>
                        No notes in this subject yet. Upload a note first!
                      </div>
                    ) : (
                      notes.map((note) => {
                        const checked = selectedNoteIds.includes(note.id);
                        const hasText = note.content.trim().length >= 20;
                        return (
                          <label
                            key={note.id}
                            className="checkbox-row"
                            style={{
                              padding: '8px 10px',
                              borderRadius: 8,
                              background: checked ? 'var(--accent-soft)' : 'transparent',
                              justifyContent: 'space-between',
                            }}
                          >
                            <div className="row" style={{ minWidth: 0 }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleNoteId(note.id)}
                              />
                              <span style={{ color: 'var(--text-primary)', fontWeight: 550 }}>
                                {note.title}
                              </span>
                              <span className="badge badge-format">{note.format}</span>
                            </div>
                            <span className="xs muted">
                              {hasText ? `${note.chapter}` : 'No text layer yet'}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="grid-2">
                  <div className="field">
                    <label className="field-label">Max problems per note</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      className="input"
                      value={maxPerNote}
                      onChange={(e) => setMaxPerNote(Math.max(1, Math.min(20, Number(e.target.value) || 6)))}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Difficulty assignment</label>
                    <select
                      className="select"
                      value={defaultDifficulty}
                      onChange={(e) => setDefaultDifficulty(e.target.value as Difficulty | 'auto')}
                    >
                      <option value="auto">Auto-estimate from complexity</option>
                      {DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>Force {d}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="field">
                  <span className="field-label">Problem types to generate</span>
                  <div className="row-wrap">
                    {PROBLEM_TYPES.map((pt) => {
                      const active = allowedTypes.includes(pt);
                      return (
                        <button
                          key={pt}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => toggleAllowedType(pt)}
                        >
                          {active && <Check size={13} />}
                          {pt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="stack" style={{ gap: 12 }}>
                <div className="row-between" style={{ flexWrap: 'wrap' }}>
                  <div className="small secondary">
                    Generated <strong>{drafts.length}</strong> draft problem{drafts.length === 1 ? '' : 's'} — edit, recategorize, or uncheck any item before saving.
                  </div>
                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setDrafts(null)}
                    >
                      Back to Settings
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setDrafts((prev) =>
                          prev?.map((d) => ({ ...d, selected: selectedDraftCount < prev.length })) ?? null,
                        )
                      }
                    >
                      {selectedDraftCount < drafts.length ? 'Select All' : 'Unselect All'}
                    </button>
                  </div>
                </div>

                {drafts.map((draft) => (
                  <div
                    key={draft.tempId}
                    className={`draft-card ${draft.selected ? '' : 'deselected'}`}
                  >
                    <div className="row-between" style={{ flexWrap: 'wrap' }}>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={draft.selected}
                          onChange={(e) =>
                            updateDraft(draft.tempId, { selected: e.target.checked })
                          }
                        />
                        <span className="xs muted">
                          From <strong>{draft.sourceNoteTitle}</strong>
                          {draft.sourceSection ? ` › ${draft.sourceSection}` : ''}
                        </span>
                      </label>
                      <div className="row-wrap">
                        <select
                          className="select select-sm"
                          style={{ width: 'auto' }}
                          value={draft.type}
                          onChange={(e) =>
                            updateDraft(draft.tempId, { type: e.target.value as ProblemType })
                          }
                        >
                          {PROBLEM_TYPES.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                        <select
                          className="select select-sm"
                          style={{ width: 'auto' }}
                          value={draft.difficulty}
                          onChange={(e) =>
                            updateDraft(draft.tempId, { difficulty: e.target.value as Difficulty })
                          }
                        >
                          {DIFFICULTIES.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid-2">
                      <input
                        className="input input-sm"
                        value={draft.topic}
                        placeholder="Topic"
                        onChange={(e) => updateDraft(draft.tempId, { topic: e.target.value })}
                      />
                      <input
                        className="input input-sm"
                        value={draft.subtopic}
                        placeholder="Subtopic (optional)"
                        onChange={(e) => updateDraft(draft.tempId, { subtopic: e.target.value })}
                      />
                    </div>

                    <div className="grid-2">
                      <div className="field">
                        <label className="field-label xs">Question</label>
                        <textarea
                          className="textarea mono"
                          style={{ minHeight: 82 }}
                          value={draft.question}
                          onChange={(e) => updateDraft(draft.tempId, { question: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label className="field-label xs">Solution / Explanation</label>
                        <textarea
                          className="textarea mono"
                          style={{ minHeight: 82 }}
                          value={draft.solution}
                          onChange={(e) => updateDraft(draft.tempId, { solution: e.target.value })}
                        />
                      </div>
                    </div>

                    {draft.type === 'Multiple Choice' && draft.options && (
                      <div className="stack" style={{ gap: 5 }}>
                        <span className="xs muted">Multiple Choice Options (mark correct):</span>
                        {draft.options.map((opt, idx) => (
                          <div key={idx} className="row">
                            <input
                              type="radio"
                              name={`draft-opt-${draft.tempId}`}
                              checked={(draft.correctOptionIndex ?? 0) === idx}
                              onChange={() =>
                                updateDraft(draft.tempId, { correctOptionIndex: idx })
                              }
                              style={{ accentColor: 'var(--ok)' }}
                            />
                            <input
                              className="input input-sm"
                              value={opt}
                              onChange={(e) =>
                                updateDraft(draft.tempId, {
                                  options: draft.options?.map((o, i) =>
                                    i === idx ? e.target.value : o,
                                  ),
                                })
                              }
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <input
                      className="input input-sm"
                      value={draft.hint}
                      placeholder="Hint (optional)"
                      onChange={(e) => updateDraft(draft.tempId, { hint: e.target.value })}
                    />
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="stack" style={{ gap: 14 }}>
              <div className="card card-pad stack" style={{ background: 'var(--bg-subtle)' }}>
                <div className="small secondary">
                  Want to use an external AI model? Copy a pre-formatted prompt with your selected notes, paste the returned JSON array below, and import straight into <strong>{subjectName}</strong>.
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={selectedNotes.length === 0}
                  onClick={() => void handleCopyPrompt()}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied Prompt!' : `Copy Prompt (${selectedNotes.length} notes)`}
                </button>
              </div>
              <div className="field">
                <label className="field-label">Paste Problems JSON Array</label>
                <textarea
                  className="textarea mono"
                  style={{ minHeight: 240 }}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  placeholder={`[\n  {\n    "topic": "Integration by Parts",\n    "difficulty": "Medium",\n    "type": "Worked Calculation",\n    "question": "Evaluate $\\\\int x \\\\cos(x)\\\\,dx$",\n    "hint": "Let u = x, dv = cos(x)dx",\n    "solution": "$x\\\\sin(x) + \\\\cos(x) + C$"\n  }\n]`}
                />
              </div>
            </div>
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
          {tab === 'auto' ? (
            drafts === null ? (
              <button type="button" className="btn btn-primary" onClick={handleGenerate}>
                <Sparkles size={15} />
                Extract & Preview Problems
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={saving || selectedDraftCount === 0}
                onClick={() => void handleSaveDrafts()}
              >
                Save {selectedDraftCount} Selected Problem{selectedDraftCount === 1 ? '' : 's'}
              </button>
            )
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving || !jsonInput.trim()}
              onClick={() => void handleImportJson()}
            >
              Import JSON Problems
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
