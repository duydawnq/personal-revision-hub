import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  MISTAKE_TYPES,
  type ErrorLogEntry,
  type ErrorStatus,
  type PracticeProblem,
  type StudyNote,
} from '../types';
import { uid } from '../lib/utils';

interface ErrorLogModalProps {
  subjectId: string;
  notes: StudyNote[];
  problems: PracticeProblem[];
  existing?: ErrorLogEntry;
  prefillProblem?: PracticeProblem;
  onClose: () => void;
  onSave: (entry: ErrorLogEntry) => Promise<void>;
}

export function ErrorLogModal({
  subjectId,
  notes,
  problems,
  existing,
  prefillProblem,
  onClose,
  onSave,
}: ErrorLogModalProps) {
  const [title, setTitle] = useState(
    existing?.title ?? (prefillProblem ? `Mistake in: ${prefillProblem.topic}` : ''),
  );
  const [mistakeType, setMistakeType] = useState<ErrorLogEntry['mistakeType']>(
    existing?.mistakeType ?? 'Conceptual Gap',
  );
  const [status, setStatus] = useState<ErrorStatus>(existing?.status ?? 'Open');
  const [topic, setTopic] = useState(existing?.topic ?? prefillProblem?.topic ?? '');
  const [sourceNoteId, setSourceNoteId] = useState(
    existing?.sourceNoteId ?? prefillProblem?.sourceNoteId ?? '',
  );
  const [sourceProblemId, setSourceProblemId] = useState(
    existing?.sourceProblemId ?? prefillProblem?.id ?? '',
  );
  const [description, setDescription] = useState(existing?.description ?? '');
  const [correction, setCorrection] = useState(existing?.correction ?? '');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a brief title for the mistake or tricky concept.');
      return;
    }
    const now = Date.now();
    await onSave({
      id: existing?.id ?? uid('err'),
      subjectId,
      title: title.trim(),
      mistakeType,
      status,
      topic: topic.trim() || 'General',
      sourceNoteId: sourceNoteId || undefined,
      sourceProblemId: sourceProblemId || undefined,
      description: description.trim(),
      correction: correction.trim(),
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
          <h2>{existing ? 'Edit Error Log Entry' : 'Log Mistake / Tricky Concept'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="field">
            <label className="field-label">What went wrong?</label>
            <input
              className="input"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError('');
              }}
              placeholder="e.g., Forgot to add +1 for null terminator in malloc"
              autoFocus
            />
            {error && <span className="xs" style={{ color: 'var(--bad)' }}>{error}</span>}
          </div>

          <div className="grid-3">
            <div className="field">
              <label className="field-label">Mistake Type</label>
              <select
                className="select"
                value={mistakeType}
                onChange={(e) => setMistakeType(e.target.value as ErrorLogEntry['mistakeType'])}
              >
                {MISTAKE_TYPES.map((mt) => (
                  <option key={mt} value={mt}>{mt}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label">Status</label>
              <select
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as ErrorStatus)}
              >
                <option value="Open">Open</option>
                <option value="Reviewing">Reviewing</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label">Topic</label>
              <input
                className="input"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., String Manipulation"
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label className="field-label">Linked Source Note <span className="muted">(opt)</span></label>
              <select
                className="select"
                value={sourceNoteId}
                onChange={(e) => setSourceNoteId(e.target.value)}
              >
                <option value="">None</option>
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>{n.title}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label">Linked Problem <span className="muted">(opt)</span></label>
              <select
                className="select"
                value={sourceProblemId}
                onChange={(e) => setSourceProblemId(e.target.value)}
              >
                <option value="">None</option>
                {problems.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.topic}] {p.question.replace(/\s+/g, ' ').slice(0, 52)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label className="field-label">Details / Why I got stuck <span className="muted">(Markdown & LaTeX)</span></label>
            <textarea
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the misconception, wrong step, or edge case..."
            />
          </div>

          <div className="field">
            <label className="field-label">Correct Approach / Takeaway Rule</label>
            <textarea
              className="textarea"
              value={correction}
              onChange={(e) => setCorrection(e.target.value)}
              placeholder="How to recognize and solve this cleanly next time..."
            />
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {existing ? 'Save Entry' : 'Log Error'}
          </button>
        </div>
      </form>
    </div>
  );
}
