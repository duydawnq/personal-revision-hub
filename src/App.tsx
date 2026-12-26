import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookMarked, CheckCircle2, Info, Menu, Moon, Sun, X } from 'lucide-react';
import type {
  ActiveRoute,
  ConfidenceRating,
  ErrorLogEntry,
  ErrorStatus,
  PracticeProblem,
  PracticeSessionConfig,
  ReviewEvent,
  StudyNote,
  StudyPlanTask,
  Subject,
  SubjectTab,
  ThemeMode,
  ToastMessage,
} from './types';
import {
  clearAllWorkspaceData,
  deleteErrorLogRecord,
  deleteNoteRecord,
  deleteProblemRecord,
  deleteStudyPlanTaskRecord,
  deleteStudyPlanTasksBulk,
  deleteSubjectCascade,
  loadWorkspaceData,
  saveErrorLog,
  saveNote,
  saveProblem,
  saveProblemsBulk,
  saveReviewEvent,
  saveStudyPlanTask,
  saveStudyPlanTasksBulk,
  saveSubject,
  seedDatabase,
} from './lib/db';
import { computeNextSchedule } from './lib/srs';
import { createStarterDataset } from './lib/sampleData';
import { uid } from './lib/utils';
import { Sidebar } from './components/Sidebar';
import { HomeDashboard } from './components/HomeDashboard';
import { SubjectWorkspace } from './components/SubjectWorkspace';
import { SubjectModal } from './components/SubjectModal';
import { NoteUploadModal } from './components/NoteUploadModal';
import { ProblemGeneratorModal } from './components/ProblemGeneratorModal';
import { ProblemEditorModal } from './components/ProblemEditorModal';
import { ErrorLogModal } from './components/ErrorLogModal';
import { PracticeSession } from './components/PracticeSession';
import { BackupModal } from './components/BackupModal';
import { NotebookLMModal } from './components/NotebookLMModal';

const THEME_STORAGE_KEY = 'revision-hub-theme';

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

export function App() {
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [problems, setProblems] = useState<PracticeProblem[]>([]);
  const [errorLogs, setErrorLogs] = useState<ErrorLogEntry[]>([]);
  const [reviewEvents, setReviewEvents] = useState<ReviewEvent[]>([]);
  const [studyPlanTasks, setStudyPlanTasks] = useState<StudyPlanTask[]>([]);

  const [route, setRoute] = useState<ActiveRoute>({ view: 'home' });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    return attr === 'dark' ? 'dark' : 'light';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingNoteOpen, setPendingNoteOpen] = useState<{ noteId: string; section?: string } | null>(null);

  // Modals & active practice session
  const [subjectModal, setSubjectModal] = useState<{ existing?: Subject } | null>(null);
  const [noteUploadSubjectId, setNoteUploadSubjectId] = useState<string | null>(null);
  const [generatorModal, setGeneratorModal] = useState<{
    subjectId: string;
    initialNoteIds?: string[];
  } | null>(null);
  const [problemEditor, setProblemEditor] = useState<{
    subjectId: string;
    existing?: PracticeProblem;
    defaultSourceNoteId?: string;
  } | null>(null);
  const [errorModal, setErrorModal] = useState<{
    subjectId: string;
    existing?: ErrorLogEntry;
    prefillProblem?: PracticeProblem;
  } | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [notebookLMSubjectId, setNotebookLMSubjectId] = useState<string | null | undefined>(undefined);
  const [practiceSession, setPracticeSession] = useState<PracticeSessionConfig | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshFromDB = useCallback(async () => {
    const data = await loadWorkspaceData();
    setSubjects(data.subjects);
    setNotes(data.notes);
    setProblems(data.problems);
    setErrorLogs(data.errorLogs);
    setReviewEvents(data.reviewEvents);
    setStudyPlanTasks(data.studyPlanTasks);
    return data;
  }, []);

  // Initial IndexedDB hydration + one-time starter dataset seed
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await loadWorkspaceData();
        if (!data.initialized) {
          const starter = createStarterDataset();
          await seedDatabase(starter);
          if (!mounted) return;
          setSubjects(starter.subjects);
          setNotes(starter.notes);
          setProblems(starter.problems);
          setErrorLogs(starter.errorLogs);
          setReviewEvents(starter.reviewEvents);
        } else {
          if (!mounted) return;
          setSubjects(data.subjects);
          setNotes(data.notes);
          setProblems(data.problems);
          setErrorLogs(data.errorLogs);
          setReviewEvents(data.reviewEvents);
          setStudyPlanTasks(data.studyPlanTasks);
        }
      } catch (err) {
        if (mounted) {
          pushToast(
            err instanceof Error ? err.message : 'Unable to open IndexedDB storage.',
            'error',
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [pushToast]);

  // Apply & persist theme
  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }, []);

  const activeSubject = useMemo(
    () =>
      route.view === 'subject'
        ? subjects.find((s) => s.id === route.subjectId)
        : undefined,
    [route, subjects],
  );

  // Scoped slices for the active subject
  const subjectNotes = useMemo(
    () => (activeSubject ? notes.filter((n) => n.subjectId === activeSubject.id) : []),
    [activeSubject, notes],
  );
  const subjectProblems = useMemo(
    () => (activeSubject ? problems.filter((p) => p.subjectId === activeSubject.id) : []),
    [activeSubject, problems],
  );
  const subjectErrors = useMemo(
    () => (activeSubject ? errorLogs.filter((e) => e.subjectId === activeSubject.id) : []),
    [activeSubject, errorLogs],
  );
  const subjectEvents = useMemo(
    () => (activeSubject ? reviewEvents.filter((e) => e.subjectId === activeSubject.id) : []),
    [activeSubject, reviewEvents],
  );
  const subjectTasks = useMemo(
    () => (activeSubject ? studyPlanTasks.filter((t) => t.subjectId === activeSubject.id) : []),
    [activeSubject, studyPlanTasks],
  );

  // Handlers: Subjects
  const handleSaveSubject = async (subject: Subject) => {
    const isNew = !subjects.some((s) => s.id === subject.id);
    await saveSubject(subject);
    setSubjects((prev) =>
      isNew ? [...prev, subject] : prev.map((s) => (s.id === subject.id ? subject : s)),
    );
    setSubjectModal(null);
    if (isNew) {
      setRoute({ view: 'subject', subjectId: subject.id, tab: 'overview' });
      pushToast(`Created "${subject.name}" space.`, 'success');
    } else {
      pushToast(`Updated "${subject.name}".`, 'success');
    }
  };

  const handleRequestDeleteSubject = (subject: Subject) => {
    const nCount = notes.filter((n) => n.subjectId === subject.id).length;
    const pCount = problems.filter((p) => p.subjectId === subject.id).length;
    setConfirmState({
      title: `Delete "${subject.name}"?`,
      message: `This permanently deletes the subject space along with ${nCount} note${nCount === 1 ? '' : 's'}, ${pCount} practice problem${pCount === 1 ? '' : 's'}, and its error log.`,
      confirmLabel: 'Delete Permanently',
      onConfirm: async () => {
        await deleteSubjectCascade(subject.id, notes, problems, errorLogs, reviewEvents, studyPlanTasks);
        setSubjects((prev) => prev.filter((s) => s.id !== subject.id));
        setNotes((prev) => prev.filter((n) => n.subjectId !== subject.id));
        setProblems((prev) => prev.filter((p) => p.subjectId !== subject.id));
        setErrorLogs((prev) => prev.filter((e) => e.subjectId !== subject.id));
        setReviewEvents((prev) => prev.filter((e) => e.subjectId !== subject.id));
        setStudyPlanTasks((prev) => prev.filter((t) => t.subjectId !== subject.id));
        setSubjectModal(null);
        if (route.view === 'subject' && route.subjectId === subject.id) {
          setRoute({ view: 'home' });
        }
        pushToast(`Deleted "${subject.name}".`, 'info');
      },
    });
  };

  // Handlers: Notes
  const handleSaveNote = async (note: StudyNote, blob?: Blob) => {
    await saveNote(note, blob);
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      return exists
        ? prev.map((n) => (n.id === note.id ? note : n)).sort((a, b) => b.updatedAt - a.updatedAt)
        : [note, ...prev];
    });
    pushToast(`Saved note "${note.title}".`, 'success');
  };

  // Handlers: Study Plan Tasks
  const handleSaveTask = async (task: StudyPlanTask) => {
    await saveStudyPlanTask(task);
    setStudyPlanTasks((prev) => {
      const exists = prev.some((t) => t.id === task.id);
      const next = exists
        ? prev.map((t) => (t.id === task.id ? task : t))
        : [...prev, task];
      return next.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    });
  };

  const handleDeleteTask = async (taskId: string) => {
    await deleteStudyPlanTaskRecord(taskId);
    setStudyPlanTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleReplacePlan = async (
    nextTasks: StudyPlanTask[],
    removedIds: string[],
    message: string,
  ) => {
    await Promise.all([
      deleteStudyPlanTasksBulk(removedIds),
      saveStudyPlanTasksBulk(nextTasks),
    ]);
    const removedSet = new Set(removedIds);
    setStudyPlanTasks((prev) =>
      [...prev.filter((t) => !removedSet.has(t.id)), ...nextTasks].sort(
        (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt,
      ),
    );
    pushToast(message, 'success');
  };

  // Handlers: NotebookLM Import
  const handleNotebookLMImport = async (
    importedNotes: StudyNote[],
    targetSubjectId: string,
    generateAfter: boolean,
  ) => {
    await Promise.all(importedNotes.map((n) => saveNote(n)));
    setNotes((prev) => [...importedNotes, ...prev]);
    setRoute({ view: 'subject', subjectId: targetSubjectId, tab: 'notes' });
    pushToast(
      `Transferred ${importedNotes.length} note${importedNotes.length === 1 ? '' : 's'} from NotebookLM.`,
      'success',
    );
    if (generateAfter && importedNotes.length > 0) {
      setGeneratorModal({
        subjectId: targetSubjectId,
        initialNoteIds: importedNotes.map((n) => n.id),
      });
    }
  };

  const handleRequestDeleteNote = (note: StudyNote) => {
    setConfirmState({
      title: `Delete "${note.title}"?`,
      message: 'The note and any attached PDF/image will be removed. Problems linked to it remain in your Practice Bank.',
      confirmLabel: 'Delete Note',
      onConfirm: async () => {
        await deleteNoteRecord(note);
        setNotes((prev) => prev.filter((n) => n.id !== note.id));
        pushToast('Note deleted.', 'info');
      },
    });
  };

  // Handlers: Problems
  const handleSaveProblem = async (problem: PracticeProblem) => {
    await saveProblem(problem);
    setProblems((prev) => {
      const exists = prev.some((p) => p.id === problem.id);
      return exists
        ? prev.map((p) => (p.id === problem.id ? problem : p))
        : [problem, ...prev];
    });
    pushToast('Saved practice problem.', 'success');
  };

  const handleSaveProblemsBulk = async (items: PracticeProblem[]) => {
    await saveProblemsBulk(items);
    setProblems((prev) => [...items, ...prev]);
    pushToast(`Added ${items.length} practice problem${items.length === 1 ? '' : 's'}.`, 'success');
  };

  const handleRequestDeleteProblem = (problem: PracticeProblem) => {
    setConfirmState({
      title: 'Delete practice problem?',
      message: `Remove this ${problem.difficulty} problem from "${problem.topic}"?`,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        await deleteProblemRecord(problem.id);
        setProblems((prev) => prev.filter((p) => p.id !== problem.id));
        pushToast('Problem deleted.', 'info');
      },
    });
  };

  const handleRateProblem = useCallback(
    async (problem: PracticeProblem, rating: ConfidenceRating) => {
      const update = computeNextSchedule(problem, rating);
      const updatedProblem: PracticeProblem = {
        ...problem,
        ...update,
        updatedAt: update.lastReviewedAt,
      };
      const event: ReviewEvent = {
        id: uid('rev'),
        subjectId: problem.subjectId,
        problemId: problem.id,
        rating,
        reviewedAt: update.lastReviewedAt,
      };
      await Promise.all([saveProblem(updatedProblem), saveReviewEvent(event)]);
      setProblems((prev) => prev.map((p) => (p.id === updatedProblem.id ? updatedProblem : p)));
      setReviewEvents((prev) => [event, ...prev]);
    },
    [],
  );

  // Handlers: Error Log
  const handleSaveErrorLog = async (entry: ErrorLogEntry) => {
    await saveErrorLog(entry);
    setErrorLogs((prev) => {
      const exists = prev.some((e) => e.id === entry.id);
      return exists
        ? prev.map((e) => (e.id === entry.id ? entry : e))
        : [entry, ...prev];
    });
    pushToast('Saved to Error Log.', 'success');
  };

  const handleRequestDeleteError = (entry: ErrorLogEntry) => {
    setConfirmState({
      title: 'Delete error log entry?',
      message: `Remove "${entry.title}"?`,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        await deleteErrorLogRecord(entry.id);
        setErrorLogs((prev) => prev.filter((e) => e.id !== entry.id));
        pushToast('Error entry deleted.', 'info');
      },
    });
  };

  const handleCycleErrorStatus = async (entry: ErrorLogEntry, nextStatus: ErrorStatus) => {
    const updated = { ...entry, status: nextStatus, updatedAt: Date.now() };
    await saveErrorLog(updated);
    setErrorLogs((prev) => prev.map((e) => (e.id === entry.id ? updated : e)));
  };

  const handleConvertErrorToProblem = (entry: ErrorLogEntry) => {
    const now = Date.now();
    const draftProblem: PracticeProblem = {
      id: uid('prob'),
      subjectId: entry.subjectId,
      sourceNoteId: entry.sourceNoteId,
      topic: entry.topic || 'Error Review',
      difficulty: 'Medium',
      type: 'Free Recall',
      question: `Avoid this past mistake — **${entry.title}**\n\n${entry.description ? `Context: ${entry.description}\n\n` : ''}What is the right approach or rule?`,
      hint: `Category: ${entry.mistakeType}`,
      solution: entry.correction || 'Add the correct rule or worked fix here.',
      tags: ['error-log'],
      mastery: 'New',
      reps: 0,
      lapses: 0,
      ease: 2.5,
      intervalDays: 0,
      dueAt: now,
      createdAt: now,
      updatedAt: now,
    };
    setProblemEditor({
      subjectId: entry.subjectId,
      existing: draftProblem,
    });
  };

  // Global Actions
  const handleLoadSamples = async () => {
    const starter = createStarterDataset();
    await seedDatabase(starter);
    await refreshFromDB();
    setRoute({ view: 'home' });
    pushToast('Loaded 5 example study spaces (Calculus, Linear Algebra, C Programming, IELTS, Mandarin).', 'success');
  };

  const handleClearAll = async () => {
    await clearAllWorkspaceData();
    setSubjects([]);
    setNotes([]);
    setProblems([]);
    setErrorLogs([]);
    setReviewEvents([]);
    setStudyPlanTasks([]);
    setRoute({ view: 'home' });
    pushToast('Workspace cleared. Start fresh anytime!', 'info');
  };

  const startPracticeSession = (
    subjectId: string,
    items: PracticeProblem[],
    title: string,
    opts?: { initialNoteId?: string; initialNoteSection?: string; startSplitView?: boolean },
  ) => {
    if (items.length === 0) {
      pushToast('No problems available to practice yet.', 'info');
      return;
    }
    setPracticeSession({
      subjectId,
      problemIds: items.map((p) => p.id),
      title,
      initialNoteId: opts?.initialNoteId,
      initialNoteSection: opts?.initialNoteSection,
      startSplitView: opts?.startSplitView,
    });
  };

  const handleStartSubjectPractice = (subjectId: string, onlyDue: boolean) => {
    const pool = problems.filter((p) => p.subjectId === subjectId);
    const now = Date.now();
    const due = pool.filter(
      (p) => p.mastery === 'New' || p.mastery === 'Needs Review' || p.dueAt <= now,
    );
    const chosen = onlyDue && due.length > 0 ? due : pool;
    startPracticeSession(subjectId, chosen, onlyDue && due.length > 0 ? 'Due Review' : 'All Problems');
  };

  const sessionSubject = practiceSession
    ? subjects.find((s) => s.id === practiceSession.subjectId)
    : undefined;
  const sessionQueue = useMemo(() => {
    if (!practiceSession) return [];
    const map = new Map(problems.map((p) => [p.id, p]));
    return practiceSession.problemIds
      .map((id) => map.get(id))
      .filter((p): p is PracticeProblem => Boolean(p));
  }, [practiceSession, problems]);
  const sessionNotes = useMemo(
    () => (practiceSession ? notes.filter((n) => n.subjectId === practiceSession.subjectId) : []),
    [practiceSession, notes],
  );

  if (loading) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--bg-app)',
          color: 'var(--text-secondary)',
          fontSize: 14,
        }}
      >
        Loading Revision Hub…
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        subjects={subjects}
        notes={notes}
        problems={problems}
        errorLogs={errorLogs}
        reviewEvents={reviewEvents}
        route={route}
        theme={theme}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigateHome={() => setRoute({ view: 'home' })}
        onSelectSubject={(subjectId) =>
          setRoute({ view: 'subject', subjectId, tab: 'overview' })
        }
        onNewSubject={() => setSubjectModal({})}
        onOpenNotebookLM={() =>
          setNotebookLMSubjectId(route.view === 'subject' ? route.subjectId : null)
        }
        onOpenBackup={() => setBackupOpen(true)}
        onToggleTheme={toggleTheme}
      />

      <div className="main-column">
        {/* Mobile header bar */}
        <header className="mobile-topbar">
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="row" style={{ gap: 7, fontWeight: 700 }}>
              <BookMarked size={17} />
              <span>{activeSubject ? activeSubject.name : 'Revision Hub'}</span>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </header>

        <main className="main-scroll">
          {route.view === 'home' || !activeSubject ? (
            <HomeDashboard
              subjects={subjects}
              notes={notes}
              problems={problems}
              errorLogs={errorLogs}
              reviewEvents={reviewEvents}
              studyPlanTasks={studyPlanTasks}
              onOpenSubject={(subjectId, tab: SubjectTab = 'overview') =>
                setRoute({ view: 'subject', subjectId, tab })
              }
              onStartSubjectPractice={handleStartSubjectPractice}
              onOpenNote={(subjectId, noteId) => {
                setRoute({ view: 'subject', subjectId, tab: 'notes' });
                setPendingNoteOpen({ noteId });
              }}
              onToggleTask={handleSaveTask}
              onNewSubject={() => setSubjectModal({})}
              onLoadSamples={handleLoadSamples}
            />
          ) : (
            <SubjectWorkspace
              subject={activeSubject}
              tab={route.tab}
              notes={subjectNotes}
              problems={subjectProblems}
              errorLogs={subjectErrors}
              reviewEvents={subjectEvents}
              studyPlanTasks={subjectTasks}
              pendingNoteOpen={pendingNoteOpen}
              onClearPendingNote={() => setPendingNoteOpen(null)}
              onChangeTab={(tab) =>
                setRoute({ view: 'subject', subjectId: activeSubject.id, tab })
              }
              onEditSubject={() => setSubjectModal({ existing: activeSubject })}
              onUpdateSubject={handleSaveSubject}
              onRestoreSubject={async () => {
                await handleSaveSubject({ ...activeSubject, archived: false, updatedAt: Date.now() });
              }}
              onUploadNote={() => setNoteUploadSubjectId(activeSubject.id)}
              onOpenNotebookLM={() => setNotebookLMSubjectId(activeSubject.id)}
              onUpdateNote={handleSaveNote}
              onDeleteNote={handleRequestDeleteNote}
              onGenerateProblems={(initialNoteIds) =>
                setGeneratorModal({ subjectId: activeSubject.id, initialNoteIds })
              }
              onCreateProblem={() => setProblemEditor({ subjectId: activeSubject.id })}
              onEditProblem={(existing) =>
                setProblemEditor({ subjectId: activeSubject.id, existing })
              }
              onDeleteProblem={handleRequestDeleteProblem}
              onStartPractice={(items, label, opts) =>
                startPracticeSession(activeSubject.id, items, label, opts)
              }
              onAddError={() => setErrorModal({ subjectId: activeSubject.id })}
              onEditError={(existing) =>
                setErrorModal({ subjectId: activeSubject.id, existing })
              }
              onDeleteError={handleRequestDeleteError}
              onCycleErrorStatus={handleCycleErrorStatus}
              onConvertErrorToProblem={handleConvertErrorToProblem}
              onReplacePlan={handleReplacePlan}
              onSaveTask={handleSaveTask}
              onDeleteTask={handleDeleteTask}
            />
          )}
        </main>
      </div>

      {/* Practice Session Overlay (with Side-by-Side Source Note Viewer) */}
      {practiceSession && sessionSubject && (
        <PracticeSession
          subject={sessionSubject}
          title={practiceSession.title}
          initialQueue={sessionQueue}
          allNotes={sessionNotes}
          initialNoteId={practiceSession.initialNoteId}
          initialNoteSection={practiceSession.initialNoteSection}
          startSplitView={practiceSession.startSplitView}
          onRateProblem={handleRateProblem}
          onLogMistake={(prob) =>
            setErrorModal({ subjectId: prob.subjectId, prefillProblem: prob })
          }
          onEditProblem={(prob) =>
            setProblemEditor({ subjectId: prob.subjectId, existing: prob })
          }
          onClose={() => setPracticeSession(null)}
        />
      )}

      {/* Modals */}
      {subjectModal && (
        <SubjectModal
          existing={subjectModal.existing}
          usedColors={subjects.map((s) => s.color)}
          onClose={() => setSubjectModal(null)}
          onSave={handleSaveSubject}
          onDelete={subjectModal.existing ? handleRequestDeleteSubject : undefined}
        />
      )}

      {noteUploadSubjectId && (
        <NoteUploadModal
          subjectId={noteUploadSubjectId}
          existingChapters={Array.from(
            new Set(
              notes
                .filter((n) => n.subjectId === noteUploadSubjectId)
                .map((n) => n.chapter)
                .filter(Boolean),
            ),
          )}
          onClose={() => setNoteUploadSubjectId(null)}
          onSaveNote={handleSaveNote}
        />
      )}

      {generatorModal && (
        <ProblemGeneratorModal
          subjectId={generatorModal.subjectId}
          subjectName={
            subjects.find((s) => s.id === generatorModal.subjectId)?.name ?? 'Subject'
          }
          notes={notes.filter((n) => n.subjectId === generatorModal.subjectId)}
          initialNoteIds={generatorModal.initialNoteIds}
          onClose={() => setGeneratorModal(null)}
          onSaveProblems={handleSaveProblemsBulk}
        />
      )}

      {problemEditor && (
        <ProblemEditorModal
          subjectId={problemEditor.subjectId}
          notes={notes.filter((n) => n.subjectId === problemEditor.subjectId)}
          existingTopics={Array.from(
            new Set(
              problems
                .filter((p) => p.subjectId === problemEditor.subjectId)
                .map((p) => p.topic)
                .filter(Boolean),
            ),
          )}
          existing={problemEditor.existing}
          defaultSourceNoteId={problemEditor.defaultSourceNoteId}
          onClose={() => setProblemEditor(null)}
          onSave={handleSaveProblem}
        />
      )}

      {errorModal && (
        <ErrorLogModal
          subjectId={errorModal.subjectId}
          notes={notes.filter((n) => n.subjectId === errorModal.subjectId)}
          problems={problems.filter((p) => p.subjectId === errorModal.subjectId)}
          existing={errorModal.existing}
          prefillProblem={errorModal.prefillProblem}
          onClose={() => setErrorModal(null)}
          onSave={handleSaveErrorLog}
        />
      )}

      {notebookLMSubjectId !== undefined && (
        <NotebookLMModal
          subjects={subjects}
          defaultSubjectId={notebookLMSubjectId ?? undefined}
          onClose={() => setNotebookLMSubjectId(undefined)}
          onCreateSubject={handleSaveSubject}
          onImportNotes={handleNotebookLMImport}
        />
      )}

      {backupOpen && (
        <BackupModal
          counts={{
            subjects: subjects.length,
            notes: notes.length,
            problems: problems.length,
            errorLogs: errorLogs.length,
            studyPlanTasks: studyPlanTasks.length,
          }}
          onClose={() => setBackupOpen(false)}
          onDataChanged={async (msg) => {
            await refreshFromDB();
            pushToast(msg, 'success');
          }}
          onLoadSamples={handleLoadSamples}
          onClearAll={handleClearAll}
        />
      )}

      {/* Confirmation Dialog */}
      {confirmState && (
        <div className="modal-backdrop" style={{ zIndex: 80 }} onMouseDown={() => setConfirmState(null)}>
          <div className="modal-panel" style={{ maxWidth: 440 }} onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{confirmState.title}</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setConfirmState(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p className="secondary">{confirmState.message}</p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmState(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  await fn();
                }}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            {t.tone === 'success' ? (
              <CheckCircle2 size={16} color="var(--ok)" />
            ) : (
              <Info size={16} color={t.tone === 'error' ? 'var(--bad)' : 'var(--accent)'} />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
