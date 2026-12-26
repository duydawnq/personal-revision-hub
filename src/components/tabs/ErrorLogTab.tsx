import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  MISTAKE_TYPES,
  type ErrorLogEntry,
  type ErrorStatus,
  type StudyNote,
} from '../../types';
import { formatRelativeTime } from '../../lib/utils';
import { MarkdownView } from '../MarkdownView';

interface ErrorLogTabProps {
  entries: ErrorLogEntry[];
  notes: StudyNote[];
  onAddEntry: () => void;
  onEditEntry: (entry: ErrorLogEntry) => void;
  onDeleteEntry: (entry: ErrorLogEntry) => void;
  onCycleStatus: (entry: ErrorLogEntry, nextStatus: ErrorStatus) => Promise<void>;
  onConvertToProblem: (entry: ErrorLogEntry) => void;
  onOpenSourceNote: (noteId: string) => void;
}

export function ErrorLogTab({
  entries,
  notes,
  onAddEntry,
  onEditEntry,
  onDeleteEntry,
  onCycleStatus,
  onConvertToProblem,
  onOpenSourceNote,
}: ErrorLogTabProps) {
  const [statusFilter, setStatusFilter] = useState<ErrorStatus | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');

  const noteMap = useMemo(() => {
    const m = new Map<string, StudyNote>();
    notes.forEach((n) => m.set(n.id, n));
    return m;
  }, [notes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (typeFilter && e.mistakeType !== typeFilter) return false;
      if (q) {
        const hay = `${e.title} ${e.description} ${e.correction} ${e.topic} ${e.mistakeType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, statusFilter, typeFilter, search]);

  const counts = useMemo(
    () => ({
      all: entries.length,
      Open: entries.filter((e) => e.status === 'Open').length,
      Reviewing: entries.filter((e) => e.status === 'Reviewing').length,
      Resolved: entries.filter((e) => e.status === 'Resolved').length,
    }),
    [entries],
  );

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="toolbar">
        <div className="filter-bar">
          <div className="pill-switch">
            {(['all', 'Open', 'Reviewing', 'Resolved'] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={statusFilter === st ? 'active' : ''}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'all' ? 'All' : st} ({counts[st]})
              </button>
            ))}
          </div>

          <select
            className="select select-sm"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All mistake types</option>
            {MISTAKE_TYPES.map((mt) => (
              <option key={mt} value={mt}>{mt}</option>
            ))}
          </select>

          <div className="search-box">
            <Search size={14} className="search-icon" />
            <input
              className="input input-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search mistakes…"
            />
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-sm" onClick={onAddEntry}>
          <Plus size={14} /> Log Mistake
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">
            <AlertTriangle size={22} />
          </div>
          <h3>Error Log is clean</h3>
          <p>
            Track tricky concepts, careless slips, and bugs specific to this subject. You can also press <kbd>E</kbd> during any practice session to capture a mistake instantly.
          </p>
          <button type="button" className="btn btn-primary" onClick={onAddEntry}>
            <Plus size={15} /> Add First Entry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card empty-state">
          <h3>No entries match your filters</h3>
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {filtered.map((entry) => {
            const note = entry.sourceNoteId ? noteMap.get(entry.sourceNoteId) : undefined;
            return (
              <article
                key={entry.id}
                className="card card-pad stack"
                style={{
                  gap: 10,
                  borderLeft: `3px solid ${
                    entry.status === 'Resolved'
                      ? 'var(--ok)'
                      : entry.status === 'Reviewing'
                        ? 'var(--warn)'
                        : 'var(--bad)'
                  }`,
                }}
              >
                <div className="row-between" style={{ flexWrap: 'wrap' }}>
                  <div className="row-wrap" style={{ gap: 7 }}>
                    <span className={`badge badge-${entry.status.toLowerCase()}`}>
                      {entry.status}
                    </span>
                    <span className="badge">{entry.mistakeType}</span>
                    <span className="badge">{entry.topic}</span>
                    <span className="xs muted">{formatRelativeTime(entry.updatedAt)}</span>
                  </div>
                  <div className="row-wrap" style={{ gap: 4 }}>
                    <select
                      className="select select-sm"
                      style={{ width: 'auto', height: 28, fontSize: 12 }}
                      value={entry.status}
                      onChange={(e) =>
                        void onCycleStatus(entry, e.target.value as ErrorStatus)
                      }
                      aria-label="Update error status"
                    >
                      <option value="Open">Open</option>
                      <option value="Reviewing">Reviewing</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onConvertToProblem(entry)}
                      title="Turn this mistake into a practice problem"
                    >
                      <Sparkles size={13} /> Drill
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onEditEntry(entry)}
                      aria-label="Edit error entry"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => onDeleteEntry(entry)}
                      aria-label="Delete error entry"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <h3 style={{ fontSize: 15, fontWeight: 640 }}>{entry.title}</h3>

                {entry.description && (
                  <div className="small secondary">
                    <MarkdownView content={entry.description} compact />
                  </div>
                )}

                {entry.correction && (
                  <div
                    style={{
                      padding: '9px 12px',
                      borderRadius: 8,
                      background: 'var(--ok-soft)',
                      fontSize: 13,
                    }}
                  >
                    <div className="row" style={{ gap: 5, color: 'var(--ok)', fontWeight: 620, marginBottom: 3, fontSize: 11.5, textTransform: 'uppercase' }}>
                      <CheckCircle2 size={13} /> Fix / Key Rule
                    </div>
                    <MarkdownView content={entry.correction} compact />
                  </div>
                )}

                {note && (
                  <div className="row" style={{ paddingTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ height: 24, padding: '0 6px', fontSize: 12 }}
                      onClick={() => onOpenSourceNote(note.id)}
                    >
                      <BookOpen size={12} /> Review note: {note.title}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
