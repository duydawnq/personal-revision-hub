import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CalendarClock,
  LayoutDashboard,
  Layers,
  Play,
  Settings2,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  ErrorLogEntry,
  ErrorStatus,
  PracticeFilters,
  PracticeProblem,
  ReviewEvent,
  StudyNote,
  StudyPlanTask,
  Subject,
  SubjectTab,
} from '../types';
import { computeSubjectStats } from '../lib/srs';
import { hexToRgba } from '../lib/utils';
import { SubjectIcon } from './SubjectIcon';
import { SubjectOverviewTab } from './tabs/SubjectOverviewTab';
import { StudyPlanTab } from './tabs/StudyPlanTab';
import { NotesLibraryTab } from './tabs/NotesLibraryTab';
import { PracticeBankTab } from './tabs/PracticeBankTab';
import { ErrorLogTab } from './tabs/ErrorLogTab';

interface SubjectWorkspaceProps {
  subject: Subject;
  tab: SubjectTab;
  notes: StudyNote[];
  problems: PracticeProblem[];
  errorLogs: ErrorLogEntry[];
  reviewEvents: ReviewEvent[];
  studyPlanTasks: StudyPlanTask[];
  pendingNoteOpen?: { noteId: string; section?: string } | null;
  onClearPendingNote: () => void;
  onChangeTab: (tab: SubjectTab) => void;
  onEditSubject: () => void;
  onUpdateSubject: (subject: Subject) => Promise<void>;
  onRestoreSubject: () => Promise<void>;
  onUploadNote: () => void;
  onOpenNotebookLM: () => void;
  onUpdateNote: (note: StudyNote) => Promise<void>;
  onDeleteNote: (note: StudyNote) => void;
  onGenerateProblems: (noteIds?: string[]) => void;
  onCreateProblem: () => void;
  onEditProblem: (problem: PracticeProblem) => void;
  onDeleteProblem: (problem: PracticeProblem) => void;
  onStartPractice: (
    problemsToPractice: PracticeProblem[],
    label: string,
    opts?: { initialNoteId?: string; initialNoteSection?: string; startSplitView?: boolean },
  ) => void;
  onAddError: () => void;
  onEditError: (entry: ErrorLogEntry) => void;
  onDeleteError: (entry: ErrorLogEntry) => void;
  onCycleErrorStatus: (entry: ErrorLogEntry, nextStatus: ErrorStatus) => Promise<void>;
  onConvertErrorToProblem: (entry: ErrorLogEntry) => void;
  onReplacePlan: (
    nextTasks: StudyPlanTask[],
    removedIds: string[],
    message: string,
  ) => Promise<void>;
  onSaveTask: (task: StudyPlanTask) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

export function SubjectWorkspace({
  subject,
  tab,
  notes,
  problems,
  errorLogs,
  reviewEvents,
  studyPlanTasks,
  pendingNoteOpen,
  onClearPendingNote,
  onChangeTab,
  onEditSubject,
  onUpdateSubject,
  onRestoreSubject,
  onUploadNote,
  onOpenNotebookLM,
  onUpdateNote,
  onDeleteNote,
  onGenerateProblems,
  onCreateProblem,
  onEditProblem,
  onDeleteProblem,
  onStartPractice,
  onAddError,
  onEditError,
  onDeleteError,
  onCycleErrorStatus,
  onConvertErrorToProblem,
  onReplacePlan,
  onSaveTask,
  onDeleteTask,
}: SubjectWorkspaceProps) {
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [activeNoteSection, setActiveNoteSection] = useState<string | undefined>();
  const [bankFilterSeed, setBankFilterSeed] = useState<{ key: number; filters: Partial<PracticeFilters> }>({
    key: 0,
    filters: {},
  });

  // Clear open note when changing subject
  useEffect(() => {
    setActiveNoteId(null);
    setActiveNoteSection(undefined);
    setBankFilterSeed((s) => ({ key: s.key + 1, filters: {} }));
  }, [subject.id]);

  // Handle cross-tab jump straight to a note & section
  useEffect(() => {
    if (pendingNoteOpen) {
      setActiveNoteId(pendingNoteOpen.noteId);
      setActiveNoteSection(pendingNoteOpen.section);
      onClearPendingNote();
    }
  }, [pendingNoteOpen, onClearPendingNote]);

  const stats = computeSubjectStats(subject, notes, problems, errorLogs, reviewEvents);

  const openNoteJump = (noteId: string, section?: string) => {
    setActiveNoteId(noteId);
    setActiveNoteSection(section);
    onChangeTab('notes');
  };

  const handlePracticeSideBySide = (note: StudyNote) => {
    const linked = problems.filter((p) => p.sourceNoteId === note.id);
    if (linked.length === 0) {
      // Offer generating immediately when none exist yet
      onGenerateProblems([note.id]);
      return;
    }
    onStartPractice(linked, note.title, {
      initialNoteId: note.id,
      startSplitView: true,
    });
  };

  const handleStartDuePractice = () => {
    const now = Date.now();
    const due = problems.filter(
      (p) => p.mastery === 'New' || p.mastery === 'Needs Review' || p.dueAt <= now,
    );
    const chosen = due.length > 0 ? due : problems;
    onStartPractice(chosen, due.length > 0 ? 'Due Review Queue' : 'All Problems');
  };

  const handleStartTopicPractice = (topic: string) => {
    const matching = problems.filter((p) => p.topic === topic);
    setBankFilterSeed((s) => ({ key: s.key + 1, filters: { topic } }));
    if (matching.length > 0) {
      onStartPractice(matching, topic);
    } else {
      onChangeTab('practice');
    }
  };

  return (
    <div
      className="page-container"
      style={{ '--subject-color': subject.color } as React.CSSProperties}
    >
      <div className="subject-banner">
        <div className="subject-banner-top">
          <div className="subject-identity">
            <div
              className="subject-hero-icon"
              style={{
                background: hexToRgba(subject.color, 0.14),
                color: subject.color,
              }}
            >
              <SubjectIcon name={subject.icon} size={23} />
            </div>
            <div>
              <div className="row-wrap" style={{ gap: 8 }}>
                <h1 className="page-title">{subject.name}</h1>
                {subject.archived && (
                  <span className="badge badge-medium">
                    <Archive size={11} /> Archived
                  </span>
                )}
              </div>
              {subject.description && (
                <p className="page-subtitle">{subject.description}</p>
              )}
            </div>
          </div>

          <div className="row-wrap">
            {subject.archived && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void onRestoreSubject()}
              >
                Restore
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onUploadNote}
            >
              <Upload size={14} /> Upload Note
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={notes.length === 0}
              onClick={() => onGenerateProblems(activeNoteId ? [activeNoteId] : undefined)}
            >
              <Sparkles size={14} /> Generate Problems
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={problems.length === 0}
              onClick={handleStartDuePractice}
            >
              <Play size={13} />
              {stats.dueCount > 0 ? `Practice Due (${stats.dueCount})` : 'Practice All'}
            </button>
            <button
              type="button"
              className="icon-btn bordered"
              onClick={onEditSubject}
              title="Subject settings (rename, color, archive, delete)"
              aria-label="Subject settings"
            >
              <Settings2 size={16} />
            </button>
          </div>
        </div>

        <nav className="tab-strip" aria-label={`${subject.name} sections`}>
          <button
            type="button"
            className={`tab-btn ${tab === 'overview' ? 'active' : ''}`}
            onClick={() => onChangeTab('overview')}
          >
            <LayoutDashboard size={15} />
            Overview
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'plan' ? 'active' : ''}`}
            onClick={() => onChangeTab('plan')}
          >
            <CalendarClock size={15} />
            Study Plan
            {studyPlanTasks.filter((t) => !t.completed).length > 0 && (
              <span className="tab-count">{studyPlanTasks.filter((t) => !t.completed).length}</span>
            )}
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'notes' ? 'active' : ''}`}
            onClick={() => onChangeTab('notes')}
          >
            <BookOpen size={15} />
            Notes Library
            <span className="tab-count">{stats.noteCount}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'practice' ? 'active' : ''}`}
            onClick={() => onChangeTab('practice')}
          >
            <Layers size={15} />
            Practice Bank
            <span className="tab-count">{stats.problemCount}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'errors' ? 'active' : ''}`}
            onClick={() => onChangeTab('errors')}
          >
            <AlertTriangle size={15} />
            Error Log
            <span className="tab-count">{stats.openErrorCount}</span>
          </button>
        </nav>
      </div>

      {tab === 'overview' && (
        <SubjectOverviewTab
          subject={subject}
          notes={notes}
          problems={problems}
          errorLogs={errorLogs}
          reviewEvents={reviewEvents}
          onStartTopicPractice={handleStartTopicPractice}
          onStartDuePractice={handleStartDuePractice}
          onOpenNote={(id) => openNoteJump(id)}
          onUploadNote={onUploadNote}
          onGenerateProblems={() => onGenerateProblems()}
          onGoToErrors={() => onChangeTab('errors')}
          onEditSubject={() => onChangeTab('plan')}
        />
      )}

      {tab === 'plan' && (
        <StudyPlanTab
          subject={subject}
          notes={notes}
          problems={problems}
          errorLogs={errorLogs}
          tasks={studyPlanTasks}
          onUpdateSubject={onUpdateSubject}
          onReplacePlan={onReplacePlan}
          onSaveTask={onSaveTask}
          onDeleteTask={onDeleteTask}
          onStartTopicPractice={handleStartTopicPractice}
          onStartAllPractice={handleStartDuePractice}
          onOpenNote={(id) => openNoteJump(id)}
          onGoToErrors={() => onChangeTab('errors')}
        />
      )}

      {tab === 'notes' && (
        <NotesLibraryTab
          notes={notes}
          problems={problems}
          activeNoteId={activeNoteId}
          activeNoteSection={activeNoteSection}
          onSelectNote={(id) => {
            setActiveNoteId(id);
            setActiveNoteSection(undefined);
          }}
          onUploadNote={onUploadNote}
          onOpenNotebookLM={onOpenNotebookLM}
          onUpdateNote={onUpdateNote}
          onDeleteNote={onDeleteNote}
          onGenerateFromNotes={(ids) => onGenerateProblems(ids)}
          onPracticeSideBySide={handlePracticeSideBySide}
        />
      )}

      {tab === 'practice' && (
        <PracticeBankTab
          key={bankFilterSeed.key}
          problems={problems}
          notes={notes}
          initialFilters={bankFilterSeed.filters}
          onStartPractice={(filtered, label) => onStartPractice(filtered, label)}
          onGenerateProblems={() => onGenerateProblems()}
          onCreateProblem={onCreateProblem}
          onEditProblem={onEditProblem}
          onDeleteProblem={onDeleteProblem}
          onOpenSourceNote={(noteId, section) => openNoteJump(noteId, section)}
        />
      )}

      {tab === 'errors' && (
        <ErrorLogTab
          entries={errorLogs}
          notes={notes}
          onAddEntry={onAddError}
          onEditEntry={onEditError}
          onDeleteEntry={onDeleteError}
          onCycleStatus={onCycleErrorStatus}
          onConvertToProblem={onConvertErrorToProblem}
          onOpenSourceNote={(noteId) => openNoteJump(noteId)}
        />
      )}
    </div>
  );
}
