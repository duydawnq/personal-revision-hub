import { useState, type FormEvent } from 'react';
import { Archive, Check, Trash2, X } from 'lucide-react';
import { SUBJECT_COLORS, SUBJECT_ICONS, type Subject } from '../types';
import { pickNextSubjectColor, uid } from '../lib/utils';
import { SubjectIcon } from './SubjectIcon';

interface SubjectModalProps {
  existing?: Subject;
  usedColors: string[];
  onClose: () => void;
  onSave: (subject: Subject) => void;
  onDelete?: (subject: Subject) => void;
}

export function SubjectModal({
  existing,
  usedColors,
  onClose,
  onSave,
  onDelete,
}: SubjectModalProps) {
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [color, setColor] = useState(existing?.color ?? pickNextSubjectColor(usedColors));
  const [icon, setIcon] = useState(existing?.icon ?? 'book');
  const [dailyReviewGoal, setDailyReviewGoal] = useState(existing?.dailyReviewGoal ?? 10);
  const [targetLabel, setTargetLabel] = useState(existing?.targetLabel ?? '');
  const [targetDate, setTargetDate] = useState(existing?.targetDate ?? '');
  const [archived, setArchived] = useState(existing?.archived ?? false);
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Please enter a subject name.');
      return;
    }
    const now = Date.now();
    onSave({
      id: existing?.id ?? uid('subj'),
      name: cleanName,
      description: description.trim(),
      color,
      icon,
      archived,
      dailyReviewGoal: Math.max(1, Math.min(200, Number(dailyReviewGoal) || 10)),
      targetLabel: targetLabel.trim() || undefined,
      targetDate: targetDate || undefined,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="modal-panel"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <h2>{existing ? 'Edit Subject Space' : 'New Subject Space'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="field">
            <label className="field-label" htmlFor="subj-name">
              Subject Name
            </label>
            <input
              id="subj-name"
              className="input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g., Calculus, C Programming, IELTS, Mandarin..."
              autoFocus
            />
            {error && (
              <span className="xs" style={{ color: 'var(--bad)' }}>
                {error}
              </span>
            )}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="subj-desc">
              Short Description <span className="muted">(optional)</span>
            </label>
            <input
              id="subj-desc"
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Key modules, syllabus focus, or goals"
            />
          </div>

          <div className="field">
            <span className="field-label">Color Code</span>
            <div className="color-swatches">
              {SUBJECT_COLORS.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  className={`color-swatch ${color.toLowerCase() === swatch.hex.toLowerCase() ? 'active' : ''}`}
                  style={{ background: swatch.hex }}
                  title={swatch.name}
                  aria-label={swatch.name}
                  onClick={() => setColor(swatch.hex)}
                >
                  {color.toLowerCase() === swatch.hex.toLowerCase() && <Check size={14} />}
                </button>
              ))}
              <input
                type="color"
                aria-label="Custom color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                style={{
                  width: 28,
                  height: 28,
                  padding: 0,
                  border: '1px solid var(--border-strong)',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  background: 'transparent',
                }}
              />
            </div>
          </div>

          <div className="field">
            <span className="field-label">Icon</span>
            <div className="icon-grid">
              {SUBJECT_ICONS.map((iconName) => (
                <button
                  key={iconName}
                  type="button"
                  className={`icon-pick ${icon === iconName ? 'active' : ''}`}
                  onClick={() => setIcon(iconName)}
                  aria-label={`Select ${iconName} icon`}
                >
                  <SubjectIcon name={iconName} size={17} />
                </button>
              ))}
            </div>
          </div>

          <div className="grid-3">
            <div className="field">
              <label className="field-label" htmlFor="subj-goal">
                Daily Goal
              </label>
              <input
                id="subj-goal"
                type="number"
                min={1}
                max={200}
                className="input"
                value={dailyReviewGoal}
                onChange={(e) => setDailyReviewGoal(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="subj-target-label">
                Milestone
              </label>
              <input
                id="subj-target-label"
                className="input"
                value={targetLabel}
                onChange={(e) => setTargetLabel(e.target.value)}
                placeholder="Midterm Exam"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="subj-target-date">
                Target Date
              </label>
              <input
                id="subj-target-date"
                type="date"
                className="input"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          {existing && (
            <label className="checkbox-row" style={{ marginTop: 4 }}>
              <input
                type="checkbox"
                checked={archived}
                onChange={(e) => setArchived(e.target.checked)}
              />
              <Archive size={14} />
              Archive this subject (hide from main dashboard)
            </label>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: existing && onDelete ? 'space-between' : 'flex-end' }}>
          {existing && onDelete && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onDelete(existing)}
            >
              <Trash2 size={14} />
              Delete Subject
            </button>
          )}
          <div className="row">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {existing ? 'Save Changes' : 'Create Subject'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
