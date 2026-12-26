export type NoteFormat = 'markdown' | 'text' | 'pdf' | 'image' | 'pasted';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type ProblemType =
  | 'Concept Check / Flashcard'
  | 'Worked Calculation'
  | 'Multiple Choice'
  | 'Coding / Short Answer'
  | 'Free Recall';

export type MasteryStatus = 'New' | 'Learning' | 'Needs Review' | 'Mastered';

export type ConfidenceRating = 'Again' | 'Hard' | 'Good' | 'Easy';

export type ErrorStatus = 'Open' | 'Reviewing' | 'Resolved';

export type SubjectTab = 'overview' | 'notes' | 'practice' | 'errors';

export type NoteGrouping = 'chapter' | 'tag' | 'date';

export type ThemeMode = 'light' | 'dark';

export interface Subject {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  archived: boolean;
  dailyReviewGoal: number;
  targetDate?: string; // ISO YYYY-MM-DD
  targetLabel?: string; // e.g. "Midterm Exam"
  createdAt: number;
  updatedAt: number;
}

export interface StudyNote {
  id: string;
  subjectId: string;
  title: string;
  format: NoteFormat;
  fileName: string;
  mimeType: string;
  fileSize: number;
  /** Markdown/text content, extracted PDF text, or optional caption/OCR notes for images */
  content: string;
  /** Optional raw binary stored separately in IndexedDB `noteBlobs` store */
  blobKey?: string;
  pageCount?: number;
  chapter: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface NoteBlobRecord {
  key: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
}

export interface PracticeProblem {
  id: string;
  subjectId: string;
  sourceNoteId?: string;
  sourceSection?: string;
  sourceExcerpt?: string;
  topic: string;
  subtopic?: string;
  difficulty: Difficulty;
  type: ProblemType;
  question: string;
  /** Options used when type === 'Multiple Choice' */
  options?: string[];
  /** Index into options when type === 'Multiple Choice' */
  correctOptionIndex?: number;
  hint?: string;
  solution: string;
  /** Optional starter code or language hint for Coding / Short Answer */
  codeLanguage?: string;
  tags: string[];
  // Spaced repetition / mastery tracking
  mastery: MasteryStatus;
  reps: number;
  lapses: number;
  ease: number; // starts at 2.5
  intervalDays: number;
  dueAt: number; // timestamp ms
  lastReviewedAt?: number;
  lastRating?: ConfidenceRating;
  createdAt: number;
  updatedAt: number;
}

export interface ErrorLogEntry {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  mistakeType:
    | 'Conceptual Gap'
    | 'Calculation Slip'
    | 'Careless / Misread'
    | 'Syntax / Bug'
    | 'Memory Lapse'
    | 'Other';
  correction: string;
  topic: string;
  sourceNoteId?: string;
  sourceProblemId?: string;
  status: ErrorStatus;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewEvent {
  id: string;
  subjectId: string;
  problemId: string;
  rating: ConfidenceRating;
  reviewedAt: number;
}

export interface PracticeFilters {
  topic: string; // '' = all
  difficulty: Difficulty | '';
  type: ProblemType | '';
  sourceNoteId: string; // '' = all
  mastery: MasteryStatus | 'due' | '';
  search: string;
}

export interface PracticeSessionConfig {
  subjectId: string;
  problemIds: string[];
  title: string;
  initialNoteId?: string;
  initialNoteSection?: string;
  startSplitView?: boolean;
}

export interface BackupPayload {
  schemaVersion: 1;
  app: 'Personal Revision Hub';
  exportedAt: string;
  includesAttachments: boolean;
  subjects: Subject[];
  notes: StudyNote[];
  problems: PracticeProblem[];
  errorLogs: ErrorLogEntry[];
  reviewEvents: ReviewEvent[];
  attachments?: Array<{
    key: string;
    mimeType: string;
    fileName: string;
    dataUrl: string;
  }>;
}

export type ActiveRoute =
  | { view: 'home' }
  | { view: 'subject'; subjectId: string; tab: SubjectTab };

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export const PROBLEM_TYPES: ProblemType[] = [
  'Concept Check / Flashcard',
  'Worked Calculation',
  'Multiple Choice',
  'Coding / Short Answer',
  'Free Recall',
];

export const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];

export const MASTERY_STATUSES: MasteryStatus[] = [
  'New',
  'Learning',
  'Needs Review',
  'Mastered',
];

export const MISTAKE_TYPES: ErrorLogEntry['mistakeType'][] = [
  'Conceptual Gap',
  'Calculation Slip',
  'Careless / Misread',
  'Syntax / Bug',
  'Memory Lapse',
  'Other',
];

export const SUBJECT_COLORS = [
  { name: 'Cobalt', hex: '#2f64a1' },
  { name: 'Teal', hex: '#1e7e7a' },
  { name: 'Sage', hex: '#3d7d52' },
  { name: 'Amber', hex: '#b87619' },
  { name: 'Terracotta', hex: '#b8503c' },
  { name: 'Plum', hex: '#7c4c96' },
  { name: 'Indigo', hex: '#4a55a2' },
  { name: 'Rose', hex: '#b04870' },
  { name: 'Slate', hex: '#52606d' },
];

export const SUBJECT_ICONS = [
  'book',
  'sigma',
  'grid',
  'code',
  'languages',
  'globe',
  'flask',
  'cpu',
  'music',
  'landmark',
  'compass',
  'pen',
] as const;

export type SubjectIconName = (typeof SUBJECT_ICONS)[number];
