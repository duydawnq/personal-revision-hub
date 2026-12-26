import { useMemo, useState } from 'react';
import {
  Calendar,
  CloudDownload,
  Columns2,
  FolderOpen,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import type { NoteFormat, NoteGrouping, PracticeProblem, StudyNote } from '../../types';
import { formatBytes, formatDateGroup, formatRelativeTime, stripMarkdownSimple } from '../../lib/utils';
import { NoteViewer } from '../NoteViewer';

interface NotesLibraryTabProps {
  notes: StudyNote[];
  problems: PracticeProblem[];
  activeNoteId: string | null;
  activeNoteSection?: string;
  onSelectNote: (noteId: string | null) => void;
  onUploadNote: () => void;
  onOpenNotebookLM?: () => void;
  onUpdateNote: (note: StudyNote) => Promise<void>;
  onDeleteNote: (note: StudyNote) => void;
  onGenerateFromNotes: (noteIds: string[]) => void;
  onPracticeSideBySide: (note: StudyNote) => void;
}

export function NotesLibraryTab({
  notes,
  problems,
  activeNoteId,
  activeNoteSection,
  onSelectNote,
  onUploadNote,
  onOpenNotebookLM,
  onUpdateNote,
  onDeleteNote,
  onGenerateFromNotes,
  onPracticeSideBySide,
}: NotesLibraryTabProps) {
  const [groupBy, setGroupBy] = useState<NoteGrouping>('chapter');
  const [search, setSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState<NoteFormat | ''>('');
  const [tagFilter, setTagFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const problemCountsByNote = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of problems) {
      if (p.sourceNoteId) map.set(p.sourceNoteId, (map.get(p.sourceNoteId) ?? 0) + 1);
    }
    return map;
  }, [problems]);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const n of notes) n.tags.forEach((t) => s.add(t));
    return Array.from(s).sort();
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((note) => {
      if (formatFilter && note.format !== formatFilter) return false;
      if (tagFilter && !note.tags.includes(tagFilter)) return false;
      if (q) {
        const hay = `${note.title} ${note.chapter} ${note.tags.join(' ')} ${note.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, search, formatFilter, tagFilter]);

  const groupedNotes = useMemo(() => {
    const groups = new Map<string, StudyNote[]>();
    for (const note of filteredNotes) {
      if (groupBy === 'chapter') {
        const key = note.chapter || 'General';
        groups.set(key, [...(groups.get(key) ?? []), note]);
      } else if (groupBy === 'tag') {
        if (note.tags.length === 0) {
          groups.set('Untagged', [...(groups.get('Untagged') ?? []), note]);
        } else {
          for (const tag of note.tags) {
            groups.set(`#${tag}`, [...(groups.get(`#${tag}`) ?? []), note]);
          }
        }
      } else {
        const key = formatDateGroup(note.updatedAt);
        groups.set(key, [...(groups.get(key) ?? []), note]);
      }
    }
    return Array.from(groups.entries());
  }, [filteredNotes, groupBy]);

  const activeNote = activeNoteId ? notes.find((n) => n.id === activeNoteId) : undefined;
  if (activeNote) {
    return (
      <NoteViewer
        note={activeNote}
        linkedProblemCount={problemCountsByNote.get(activeNote.id) ?? 0}
        scrollToSection={activeNoteSection}
        onBack={() => onSelectNote(null)}
        onUpdateNote={onUpdateNote}
        onDeleteNote={(n) => {
          onDeleteNote(n);
          onSelectNote(null);
        }}
        onGenerateProblems={(n) => onGenerateFromNotes([n.id])}
        onPracticeSideBySide={onPracticeSideBySide}
      />
    );
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="toolbar">
        <div className="filter-bar">
          <div className="search-box">
            <Search size={14} className="search-icon" />
            <input
              className="input input-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes…"
            />
          </div>
          <select
            className="select select-sm"
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value as NoteFormat | '')}
          >
            <option value="">All formats</option>
            <option value="markdown">Markdown</option>
            <option value="text">Plain Text</option>
            <option value="pdf">PDF</option>
            <option value="image">Image</option>
            <option value="pasted">Pasted</option>
          </select>
          {allTags.length > 0 && (
            <select
              className="select select-sm"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
            >
              <option value="">All tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>#{t}</option>
              ))}
            </select>
          )}
        </div>

        <div className="row-wrap">
          <div className="pill-switch" role="group" aria-label="Organize notes by">
            <button
              type="button"
              className={groupBy === 'chapter' ? 'active' : ''}
              onClick={() => setGroupBy('chapter')}
            >
              <FolderOpen size={13} /> Chapter
            </button>
            <button
              type="button"
              className={groupBy === 'tag' ? 'active' : ''}
              onClick={() => setGroupBy('tag')}
            >
              <Tag size={13} /> Tag
            </button>
            <button
              type="button"
              className={groupBy === 'date' ? 'active' : ''}
              onClick={() => setGroupBy('date')}
            >
              <Calendar size={13} /> Date
            </button>
          </div>
          {onOpenNotebookLM && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenNotebookLM}>
              <CloudDownload size={14} /> NotebookLM
            </button>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={onUploadNote}>
            <Plus size={14} /> Upload / Paste Note
          </button>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div
          className="card row-between"
          style={{ padding: '10px 14px', background: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
        >
          <span className="small">
            <strong>{selectedIds.length}</strong> note{selectedIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="row">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                onGenerateFromNotes(selectedIds);
                setSelectedIds([]);
              }}
            >
              <Sparkles size={13} /> Generate Problems from Selected
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {notes.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">
            <FolderOpen size={22} />
          </div>
          <h3>No study notes yet</h3>
          <p>
            Upload Markdown (.md), plain text (.txt), PDFs, or screenshots — or paste raw text directly. Formulas, proofs, and code blocks render cleanly.
          </p>
          <button type="button" className="btn btn-primary" onClick={onUploadNote}>
            <Plus size={15} /> Add First Note
          </button>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="card empty-state">
          <h3>No notes match your filters</h3>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setSearch('');
              setFormatFilter('');
              setTagFilter('');
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="stack" style={{ gap: 20 }}>
          {groupedNotes.map(([groupTitle, groupItems]) => (
            <section key={groupTitle} className="note-group">
              <div className="note-group-header">
                <span>{groupTitle}</span>
                <span className="tab-count">{groupItems.length}</span>
              </div>
              <div className="notes-grid">
                {groupItems.map((note) => {
                  const selected = selectedIds.includes(note.id);
                  const linkedCount = problemCountsByNote.get(note.id) ?? 0;
                  const snippet =
                    stripMarkdownSimple(note.content) ||
                    (note.format === 'image'
                      ? 'Image / screenshot note — click to inspect or add notes.'
                      : 'PDF attachment — click to preview.');

                  return (
                    <article
                      key={`${groupTitle}-${note.id}`}
                      className={`card card-hover note-card ${selected ? 'selected' : ''}`}
                      onClick={() => onSelectNote(note.id)}
                    >
                      <div className="row-between" style={{ alignItems: 'flex-start' }}>
                        <div className="row" style={{ gap: 8, minWidth: 0 }}>
                          <input
                            type="checkbox"
                            checked={selected}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleSelect(note.id)}
                            title="Select note for bulk problem generation"
                            style={{ accentColor: 'var(--accent)', width: 15, height: 15, cursor: 'pointer', flexShrink: 0 }}
                          />
                          <h4 className="note-card-title">{note.title}</h4>
                        </div>
                        <span className="badge badge-format">{note.format}</span>
                      </div>

                      <p className="note-card-snippet">{snippet}</p>

                      {note.tags.length > 0 && (
                        <div className="row-wrap" style={{ gap: 4 }}>
                          {note.tags.slice(0, 4).map((t) => (
                            <span key={t} className="tag-chip">#{t}</span>
                          ))}
                        </div>
                      )}

                      <div className="note-card-footer">
                        <span>
                          {linkedCount} problem{linkedCount === 1 ? '' : 's'} · {formatBytes(note.fileSize)} · {formatRelativeTime(note.updatedAt)}
                        </span>
                        <div className="row" style={{ gap: 2 }} onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 26, height: 26 }}
                            title="Practice side-by-side"
                            aria-label="Practice side-by-side"
                            onClick={() => onPracticeSideBySide(note)}
                          >
                            <Columns2 size={13} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 26, height: 26 }}
                            title="Generate problems"
                            aria-label="Generate problems"
                            onClick={() => onGenerateFromNotes([note.id])}
                          >
                            <Sparkles size={13} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            style={{ width: 26, height: 26 }}
                            title="Delete note"
                            aria-label="Delete note"
                            onClick={() => onDeleteNote(note)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
