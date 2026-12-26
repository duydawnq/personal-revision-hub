import type {
  BackupPayload,
  ErrorLogEntry,
  NoteBlobRecord,
  PracticeProblem,
  ReviewEvent,
  StudyNote,
  StudyPlanTask,
  Subject,
} from '../types';
import { blobToDataUrl, dataUrlToBlob } from './utils';

const DB_NAME = 'personal-revision-hub-db';
const DB_VERSION = 2;

const STORES = {
  subjects: 'subjects',
  notes: 'notes',
  noteBlobs: 'noteBlobs',
  problems: 'problems',
  errorLogs: 'errorLogs',
  reviewEvents: 'reviewEvents',
  studyPlanTasks: 'studyPlanTasks',
  meta: 'meta',
} as const;

type StoreName = (typeof STORES)[keyof typeof STORES];

export interface LoadedWorkspaceData {
  subjects: Subject[];
  notes: StudyNote[];
  problems: PracticeProblem[];
  errorLogs: ErrorLogEntry[];
  reviewEvents: ReviewEvent[];
  studyPlanTasks: StudyPlanTask[];
  initialized: boolean;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.subjects)) {
        db.createObjectStore(STORES.subjects, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.notes)) {
        const s = db.createObjectStore(STORES.notes, { keyPath: 'id' });
        s.createIndex('by_subject', 'subjectId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.noteBlobs)) {
        db.createObjectStore(STORES.noteBlobs, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.problems)) {
        const s = db.createObjectStore(STORES.problems, { keyPath: 'id' });
        s.createIndex('by_subject', 'subjectId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.errorLogs)) {
        const s = db.createObjectStore(STORES.errorLogs, { keyPath: 'id' });
        s.createIndex('by_subject', 'subjectId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.reviewEvents)) {
        const s = db.createObjectStore(STORES.reviewEvents, { keyPath: 'id' });
        s.createIndex('by_subject', 'subjectId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.studyPlanTasks)) {
        const s = db.createObjectStore(STORES.studyPlanTasks, { keyPath: 'id' });
        s.createIndex('by_subject', 'subjectId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Unable to open IndexedDB'));
    };
  });
  return dbPromise;
}

function getAllFromStore<T>(db: IDBDatabase, storeName: StoreName): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

function getByKey<T>(db: IDBDatabase, storeName: StoreName, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function putRecord<T>(db: IDBDatabase, storeName: StoreName, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function putMany<T>(db: IDBDatabase, storeName: StoreName, values: T[]): Promise<void> {
  if (values.length === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const v of values) store.put(v);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteByKey(db: IDBDatabase, storeName: StoreName, key: IDBValidKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteMany(db: IDBDatabase, storeName: StoreName, keys: IDBValidKey[]): Promise<void> {
  if (keys.length === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const k of keys) store.delete(k);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function clearStores(db: IDBDatabase, storeNames: StoreName[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeNames, 'readwrite');
    for (const name of storeNames) tx.objectStore(name).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadWorkspaceData(): Promise<LoadedWorkspaceData> {
  const db = await openDB();
  const [subjects, notes, problems, errorLogs, reviewEvents, studyPlanTasks, meta] = await Promise.all([
    getAllFromStore<Subject>(db, STORES.subjects),
    getAllFromStore<StudyNote>(db, STORES.notes),
    getAllFromStore<PracticeProblem>(db, STORES.problems),
    getAllFromStore<ErrorLogEntry>(db, STORES.errorLogs),
    getAllFromStore<ReviewEvent>(db, STORES.reviewEvents),
    getAllFromStore<StudyPlanTask>(db, STORES.studyPlanTasks),
    getByKey<{ key: string; value: boolean }>(db, STORES.meta, 'initialized'),
  ]);
  return {
    subjects: subjects.sort((a, b) => a.createdAt - b.createdAt),
    notes: notes.sort((a, b) => b.updatedAt - a.updatedAt),
    problems: problems.sort((a, b) => b.updatedAt - a.updatedAt),
    errorLogs: errorLogs.sort((a, b) => b.updatedAt - a.updatedAt),
    reviewEvents: reviewEvents.sort((a, b) => b.reviewedAt - a.reviewedAt),
    studyPlanTasks: studyPlanTasks.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt),
    initialized: Boolean(meta?.value),
  };
}

export async function markInitialized(): Promise<void> {
  const db = await openDB();
  await putRecord(db, STORES.meta, { key: 'initialized', value: true });
}

export async function saveSubject(subject: Subject): Promise<void> {
  const db = await openDB();
  await putRecord(db, STORES.subjects, subject);
}

export async function deleteSubjectCascade(
  subjectId: string,
  notes: StudyNote[],
  problems: PracticeProblem[],
  errorLogs: ErrorLogEntry[],
  reviewEvents: ReviewEvent[],
  studyPlanTasks: StudyPlanTask[] = [],
): Promise<void> {
  const db = await openDB();
  const noteIds = notes.filter((n) => n.subjectId === subjectId).map((n) => n.id);
  const blobKeys = notes
    .filter((n) => n.subjectId === subjectId && n.blobKey)
    .map((n) => n.blobKey as string);
  const problemIds = problems.filter((p) => p.subjectId === subjectId).map((p) => p.id);
  const errorIds = errorLogs.filter((e) => e.subjectId === subjectId).map((e) => e.id);
  const eventIds = reviewEvents.filter((e) => e.subjectId === subjectId).map((e) => e.id);
  const taskIds = studyPlanTasks.filter((t) => t.subjectId === subjectId).map((t) => t.id);

  await Promise.all([
    deleteByKey(db, STORES.subjects, subjectId),
    deleteMany(db, STORES.notes, noteIds),
    deleteMany(db, STORES.noteBlobs, blobKeys),
    deleteMany(db, STORES.problems, problemIds),
    deleteMany(db, STORES.errorLogs, errorIds),
    deleteMany(db, STORES.reviewEvents, eventIds),
    deleteMany(db, STORES.studyPlanTasks, taskIds),
  ]);
}

export async function saveNote(note: StudyNote, blob?: Blob): Promise<void> {
  const db = await openDB();
  await putRecord(db, STORES.notes, note);
  if (blob && note.blobKey) {
    const rec: NoteBlobRecord = {
      key: note.blobKey,
      blob,
      mimeType: note.mimeType,
      fileName: note.fileName,
    };
    await putRecord(db, STORES.noteBlobs, rec);
  }
}

export async function getNoteBlob(blobKey: string): Promise<NoteBlobRecord | undefined> {
  const db = await openDB();
  return getByKey<NoteBlobRecord>(db, STORES.noteBlobs, blobKey);
}

export async function deleteNoteRecord(note: StudyNote): Promise<void> {
  const db = await openDB();
  await deleteByKey(db, STORES.notes, note.id);
  if (note.blobKey) {
    await deleteByKey(db, STORES.noteBlobs, note.blobKey);
  }
}

export async function saveProblem(problem: PracticeProblem): Promise<void> {
  const db = await openDB();
  await putRecord(db, STORES.problems, problem);
}

export async function saveProblemsBulk(problems: PracticeProblem[]): Promise<void> {
  const db = await openDB();
  await putMany(db, STORES.problems, problems);
}

export async function deleteProblemRecord(problemId: string): Promise<void> {
  const db = await openDB();
  await deleteByKey(db, STORES.problems, problemId);
}

export async function saveErrorLog(entry: ErrorLogEntry): Promise<void> {
  const db = await openDB();
  await putRecord(db, STORES.errorLogs, entry);
}

export async function deleteErrorLogRecord(errorId: string): Promise<void> {
  const db = await openDB();
  await deleteByKey(db, STORES.errorLogs, errorId);
}

export async function saveReviewEvent(event: ReviewEvent): Promise<void> {
  const db = await openDB();
  await putRecord(db, STORES.reviewEvents, event);
}

export async function saveStudyPlanTask(task: StudyPlanTask): Promise<void> {
  const db = await openDB();
  await putRecord(db, STORES.studyPlanTasks, task);
}

export async function saveStudyPlanTasksBulk(tasks: StudyPlanTask[]): Promise<void> {
  const db = await openDB();
  await putMany(db, STORES.studyPlanTasks, tasks);
}

export async function deleteStudyPlanTaskRecord(taskId: string): Promise<void> {
  const db = await openDB();
  await deleteByKey(db, STORES.studyPlanTasks, taskId);
}

export async function deleteStudyPlanTasksBulk(taskIds: string[]): Promise<void> {
  const db = await openDB();
  await deleteMany(db, STORES.studyPlanTasks, taskIds);
}

export async function seedDatabase(data: {
  subjects: Subject[];
  notes: StudyNote[];
  problems: PracticeProblem[];
  errorLogs: ErrorLogEntry[];
  reviewEvents: ReviewEvent[];
  studyPlanTasks?: StudyPlanTask[];
}): Promise<void> {
  const db = await openDB();
  await Promise.all([
    putMany(db, STORES.subjects, data.subjects),
    putMany(db, STORES.notes, data.notes),
    putMany(db, STORES.problems, data.problems),
    putMany(db, STORES.errorLogs, data.errorLogs),
    putMany(db, STORES.reviewEvents, data.reviewEvents),
    putMany(db, STORES.studyPlanTasks, data.studyPlanTasks ?? []),
    putRecord(db, STORES.meta, { key: 'initialized', value: true }),
  ]);
}

export async function clearAllWorkspaceData(): Promise<void> {
  const db = await openDB();
  await clearStores(db, [
    STORES.subjects,
    STORES.notes,
    STORES.noteBlobs,
    STORES.problems,
    STORES.errorLogs,
    STORES.reviewEvents,
    STORES.studyPlanTasks,
  ]);
  await putRecord(db, STORES.meta, { key: 'initialized', value: true });
}

export async function buildBackupPayload(includeAttachments = true): Promise<BackupPayload> {
  const db = await openDB();
  const [subjects, notes, problems, errorLogs, reviewEvents, studyPlanTasks, blobs] = await Promise.all([
    getAllFromStore<Subject>(db, STORES.subjects),
    getAllFromStore<StudyNote>(db, STORES.notes),
    getAllFromStore<PracticeProblem>(db, STORES.problems),
    getAllFromStore<ErrorLogEntry>(db, STORES.errorLogs),
    getAllFromStore<ReviewEvent>(db, STORES.reviewEvents),
    getAllFromStore<StudyPlanTask>(db, STORES.studyPlanTasks),
    includeAttachments ? getAllFromStore<NoteBlobRecord>(db, STORES.noteBlobs) : Promise.resolve([]),
  ]);

  const attachments = includeAttachments
    ? await Promise.all(
        blobs.map(async (b) => ({
          key: b.key,
          mimeType: b.mimeType,
          fileName: b.fileName,
          dataUrl: await blobToDataUrl(b.blob),
        })),
      )
    : undefined;

  return {
    schemaVersion: 2,
    app: 'Personal Revision Hub',
    exportedAt: new Date().toISOString(),
    includesAttachments: includeAttachments,
    subjects,
    notes,
    problems,
    errorLogs,
    reviewEvents,
    studyPlanTasks,
    attachments,
  };
}

export async function restoreBackupPayload(
  payload: BackupPayload,
  mode: 'merge' | 'replace',
): Promise<{ counts: { subjects: number; notes: number; problems: number; errorLogs: number; studyPlanTasks: number; attachments: number } }> {
  const db = await openDB();
  if (mode === 'replace') {
    await clearStores(db, [
      STORES.subjects,
      STORES.notes,
      STORES.noteBlobs,
      STORES.problems,
      STORES.errorLogs,
      STORES.reviewEvents,
      STORES.studyPlanTasks,
    ]);
  }

  const blobRecords: NoteBlobRecord[] = [];
  if (Array.isArray(payload.attachments)) {
    for (const att of payload.attachments) {
      if (att.key && att.dataUrl) {
        const blob = await dataUrlToBlob(att.dataUrl);
        blobRecords.push({
          key: att.key,
          blob,
          mimeType: att.mimeType || blob.type || 'application/octet-stream',
          fileName: att.fileName || att.key,
        });
      }
    }
  }

  const subjects = Array.isArray(payload.subjects) ? payload.subjects : [];
  const notes = Array.isArray(payload.notes) ? payload.notes : [];
  const problems = Array.isArray(payload.problems) ? payload.problems : [];
  const errorLogs = Array.isArray(payload.errorLogs) ? payload.errorLogs : [];
  const reviewEvents = Array.isArray(payload.reviewEvents) ? payload.reviewEvents : [];
  const studyPlanTasks = Array.isArray(payload.studyPlanTasks) ? payload.studyPlanTasks : [];

  await Promise.all([
    putMany(db, STORES.subjects, subjects),
    putMany(db, STORES.notes, notes),
    putMany(db, STORES.noteBlobs, blobRecords),
    putMany(db, STORES.problems, problems),
    putMany(db, STORES.errorLogs, errorLogs),
    putMany(db, STORES.reviewEvents, reviewEvents),
    putMany(db, STORES.studyPlanTasks, studyPlanTasks),
    putRecord(db, STORES.meta, { key: 'initialized', value: true }),
  ]);

  return {
    counts: {
      subjects: subjects.length,
      notes: notes.length,
      problems: problems.length,
      errorLogs: errorLogs.length,
      studyPlanTasks: studyPlanTasks.length,
      attachments: blobRecords.length,
    },
  };
}
