import { useState } from 'react';
import {
  Archive,
  BookMarked,
  ChevronDown,
  ChevronRight,
  CloudDownload,
  DatabaseBackup,
  Home,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import type { ActiveRoute, ErrorLogEntry, PracticeProblem, ReviewEvent, StudyNote, Subject, ThemeMode } from '../types';
import { computeSubjectStats } from '../lib/srs';

interface SidebarProps {
  subjects: Subject[];
  notes: StudyNote[];
  problems: PracticeProblem[];
  errorLogs: ErrorLogEntry[];
  reviewEvents: ReviewEvent[];
  route: ActiveRoute;
  theme: ThemeMode;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigateHome: () => void;
  onSelectSubject: (subjectId: string) => void;
  onNewSubject: () => void;
  onOpenNotebookLM: () => void;
  onOpenBackup: () => void;
  onToggleTheme: () => void;
}

export function Sidebar({
  subjects,
  notes,
  problems,
  errorLogs,
  reviewEvents,
  route,
  theme,
  mobileOpen,
  onCloseMobile,
  onNavigateHome,
  onSelectSubject,
  onNewSubject,
  onOpenNotebookLM,
  onOpenBackup,
  onToggleTheme,
}: SidebarProps) {
  const [showArchived, setShowArchived] = useState(false);

  const activeSubjects = subjects.filter((s) => !s.archived);
  const archivedSubjects = subjects.filter((s) => s.archived);

  const totalDue = activeSubjects.reduce((sum, s) => {
    const stats = computeSubjectStats(s, notes, problems, errorLogs, reviewEvents);
    return sum + stats.dueCount;
  }, 0);

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Workspace navigation">
        <div className="sidebar-brand">
          <button
            type="button"
            className="brand-mark"
            onClick={() => {
              onNavigateHome();
              onCloseMobile();
            }}
          >
            <div className="brand-icon">
              <BookMarked size={17} />
            </div>
            <div>
              <div className="brand-title">Revision Hub</div>
              <div className="brand-subtitle">Personal study studio</div>
            </div>
          </button>
          <button
            type="button"
            className="icon-btn mobile-only-close"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            style={{ display: mobileOpen ? 'inline-flex' : 'none' }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-scroll">
          <div>
            <button
              type="button"
              className={`nav-item ${route.view === 'home' ? 'active' : ''}`}
              onClick={() => {
                onNavigateHome();
                onCloseMobile();
              }}
            >
              <Home size={16} />
              <span className="nav-subject-name">Dashboard</span>
              {totalDue > 0 && <span className="nav-due-pill urgent">{totalDue}</span>}
            </button>
          </div>

          <div>
            <div className="sidebar-section-head">
              <span>Subjects ({activeSubjects.length})</span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 22, height: 22 }}
                onClick={onNewSubject}
                title="Create new subject"
                aria-label="Create new subject"
              >
                <Plus size={14} />
              </button>
            </div>

            {activeSubjects.length === 0 ? (
              <div className="small muted" style={{ padding: '6px 10px' }}>
                No active subjects yet.
              </div>
            ) : (
              <div className="stack" style={{ gap: 2 }}>
                {activeSubjects.map((subject) => {
                  const stats = computeSubjectStats(
                    subject,
                    notes,
                    problems,
                    errorLogs,
                    reviewEvents,
                  );
                  const isActive =
                    route.view === 'subject' && route.subjectId === subject.id;
                  return (
                    <button
                      key={subject.id}
                      type="button"
                      className={`nav-item ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        onSelectSubject(subject.id);
                        onCloseMobile();
                      }}
                    >
                      <span
                        className="nav-subject-dot"
                        style={{ background: subject.color }}
                      />
                      <span className="nav-subject-name">{subject.name}</span>
                      {stats.dueCount > 0 ? (
                        <span className="nav-due-pill urgent" title={`${stats.dueCount} due`}>
                          {stats.dueCount}
                        </span>
                      ) : stats.problemCount > 0 ? (
                        <span className="nav-due-pill" title="Mastery">
                          {stats.masteryPercent}%
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ width: '100%', justifyContent: 'flex-start', marginTop: 6 }}
              onClick={() => {
                onNewSubject();
                onCloseMobile();
              }}
            >
              <Plus size={14} />
              New Subject
            </button>
          </div>

          {archivedSubjects.length > 0 && (
            <div>
              <button
                type="button"
                className="nav-item"
                style={{ fontSize: 12, color: 'var(--text-muted)', padding: '6px 8px' }}
                onClick={() => setShowArchived((v) => !v)}
              >
                {showArchived ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <Archive size={13} />
                <span className="nav-subject-name">
                  Archived ({archivedSubjects.length})
                </span>
              </button>
              {showArchived && (
                <div className="stack" style={{ gap: 2, marginTop: 4 }}>
                  {archivedSubjects.map((subject) => {
                    const isActive =
                      route.view === 'subject' && route.subjectId === subject.id;
                    return (
                      <button
                        key={subject.id}
                        type="button"
                        className={`nav-item archived ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          onSelectSubject(subject.id);
                          onCloseMobile();
                        }}
                      >
                        <span
                          className="nav-subject-dot"
                          style={{ background: subject.color, opacity: 0.55 }}
                        />
                        <span className="nav-subject-name">{subject.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <button
            type="button"
            className="nav-item"
            onClick={() => {
              onOpenNotebookLM();
              onCloseMobile();
            }}
          >
            <CloudDownload size={16} />
            <span>Import NotebookLM</span>
          </button>
          <button
            type="button"
            className="nav-item"
            onClick={() => {
              onOpenBackup();
              onCloseMobile();
            }}
          >
            <DatabaseBackup size={16} />
            <span>Backup & Data</span>
          </button>
          <button
            type="button"
            className="nav-item"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
