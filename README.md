# Personal Revision Hub

A minimalist, local-first study workspace where you can manage custom subjects, upload study notes (Markdown, plain text, PDF, screenshots/images, or pasted text), generate categorized practice problems straight from those notes, and track mastery with spaced repetition.

## Features

- **Customizable Subject Spaces**: Create, rename, color-code, pick icons, set daily review goals & exam milestones, archive, and delete subjects freely. Includes a global sidebar and home dashboard summarizing activity across all spaces. (Ships with 5 editable starter spaces — Calculus, Linear Algebra, C Programming, IELTS, and Mandarin — that you can customize or wipe via **Backup & Data**.)
- **Isolated Per-Subject Workspaces**:
  - **Overview**: Mastery breakdown bar, weak topics with one-click drills, recent uploads, daily review target, and upcoming milestone countdown.
  - **Study Plan**: Custom test/exam date per subject with live countdown, configurable daily study minutes & active weekdays, automatic backward-scheduled plan (weak topics first, notes, error sweeps, and final mock test), manual custom tasks, rescheduling, completion tracking, one-click task launch, and `.ics` calendar export.
  - **Notes Library**: Scoped multi-format notes (`.md`, `.txt`, `.pdf`, images/screenshots, and pasted raw text / `Ctrl+V` clipboard screenshots), auto-organized by **Chapter**, **Tag**, or **Date**.
  - **NotebookLM / Gemini Notebook Transfer**: Transfer notes via **Export / Paste** (`.md`, `.txt`, `.html` converted to Markdown, `.json`, or pasted notes split by `---`) with zero backend setup, or connect directly to Google's **Gemini Notebook API** (`notebook.googleapis.com/v1`, Public Preview) using OAuth 2.0 (`notebook.readonly`) for personal Google Accounts to browse notebooks & sources (subject to Google Cloud project configuration and browser CORS rules).
  - **Practice Bank**: Filterable problem bank (topic, difficulty, problem type, source note, mastery/due status) with direct links back to source notes and sections.
  - **Error Log**: Subject-specific mistakes & tricky concepts tracker with statuses (`Open`, `Reviewing`, `Resolved`), mistake types, linked notes/problems, and one-click conversion into a drill problem.
- **Rich Academic Rendering**: Safe Markdown (GFM tables, task lists, blockquotes), offline **KaTeX** LaTeX (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), **highlight.js** syntax-highlighted code blocks, inline PDF preview + local text extraction (`pdfjs-dist`), and zoomable image/screenshot viewing.
- **Side-by-Side Viewer**: Read any source note alongside its linked problems during practice (resizable split pane on desktop, quick Problem/Note switcher on mobile).
- **Note-Based Problem Generation**: Extracts definitions, vocabulary tables, LaTeX formulas, code blocks, rules/callouts, and bullet lists locally (no API key required) into all 5 types (`Concept Check / Flashcard`, `Worked Calculation`, `Multiple Choice`, `Coding / Short Answer`, `Free Recall`). Edit every draft before saving, create problems manually, or copy a prompt & import JSON from any external AI.
- **Spaced-Repetition Practice & Shortcuts**: Tracks `New`, `Learning`, `Needs Review`, and `Mastered` via **Again / Hard / Good / Easy** ratings. Cards rated **Again** resurface in the same session.
  - `Space` — Reveal / hide answer
  - `1`–`4` — Rate recall (`Again`, `Hard`, `Good`, `Easy`)
  - `H` — Toggle hint
  - `N` — Toggle side-by-side source note
  - `E` — Log mistake to Error Log
  - `←` / `→` — Navigate cards
- **Local Persistence & Backup**: Everything (including uploaded PDFs and image blobs) persists in **IndexedDB** with zero backend setup. Export/import complete JSON backups (with optional base64-embedded attachments) in **Merge** or **Replace** mode.
- **Light & Dark Mode**: Warm editorial paper light mode and deep obsidian-ink dark mode, responsive from desktop to mobile.

## Quick Start

### Prerequisites
- Node.js 18+ (tested with Node 24)
- npm

### Setup & Run

```bash
cd personal-revision-hub
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Production Build

```bash
npm run build
npm run preview
```

### Type Check

```bash
npm run typecheck
```

## Project Structure

```
src/
├── types.ts                  # Data models & constants
├── lib/
│   ├── db.ts                 # Native IndexedDB persistence + JSON export/import
│   ├── srs.ts                # Spaced-repetition scheduler & mastery/weak-topic metrics
│   ├── markdown.ts           # Safe Markdown + KaTeX + highlight.js + metadata extractor
│   ├── pdf.ts                # Offline PDF text extraction (pdfjs-dist local worker)
│   ├── problemGenerator.ts   # Local concept-to-problem generator + JSON/AI prompt helpers
│   ├── sampleData.ts         # Optional editable starter spaces
│   └── utils.ts              # Date, formatting, tags, color, and file utilities
├── styles/
│   ├── tokens.css            # Light & dark theme design tokens
│   ├── base.css              # Reset, controls, badges, modals, utility grids
│   ├── layout.css            # Shell, sidebar, dashboard, split-pane practice, responsive CSS
│   └── markdown.css          # Academic Markdown, KaTeX, tables & syntax theme
└── components/
    ├── Sidebar.tsx
    ├── HomeDashboard.tsx
    ├── SubjectWorkspace.tsx
    ├── SubjectModal.tsx
    ├── NoteUploadModal.tsx
    ├── NoteViewer.tsx
    ├── ProblemGeneratorModal.tsx
    ├── ProblemEditorModal.tsx
    ├── ErrorLogModal.tsx
    ├── PracticeSession.tsx
    ├── BackupModal.tsx
    ├── MarkdownView.tsx
    ├── SubjectIcon.tsx
    └── tabs/
        ├── SubjectOverviewTab.tsx
        ├── NotesLibraryTab.tsx
        ├── PracticeBankTab.tsx
        └── ErrorLogTab.tsx
```

## Dependencies (Minimal & Offline-Ready)

- `react` / `react-dom` — UI framework
- `lucide-react` — Crisp minimalist icons
- `marked` — GFM Markdown parsing
- `katex` — LaTeX formula rendering
- `highlight.js` — Syntax highlighting for code blocks
- `dompurify` — XSS-safe HTML sanitization
- `pdfjs-dist` — Local offline PDF text extraction

No backend database, API keys, or external CDNs are required.
