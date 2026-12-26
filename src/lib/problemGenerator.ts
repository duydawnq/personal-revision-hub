import type {
  Difficulty,
  PracticeProblem,
  ProblemType,
  StudyNote,
} from '../types';
import { stripFrontmatter } from './markdown';
import { normalizeTags, uid } from './utils';

export interface GeneratedProblemDraft {
  tempId: string;
  selected: boolean;
  sourceNoteId: string;
  sourceNoteTitle: string;
  sourceSection: string;
  sourceExcerpt: string;
  topic: string;
  subtopic: string;
  difficulty: Difficulty;
  type: ProblemType;
  question: string;
  options?: string[];
  correctOptionIndex?: number;
  hint: string;
  solution: string;
  codeLanguage?: string;
  tags: string[];
}

export interface GeneratorOptions {
  maxPerNote?: number;
  allowedTypes?: ProblemType[];
  defaultDifficulty?: Difficulty | 'auto';
}

interface ParsedConcept {
  kind: 'definition' | 'vocab' | 'formula' | 'code' | 'list' | 'rule' | 'sentence';
  term: string;
  body: string;
  extra?: string; // e.g., language for code, pinyin for vocab
  section: string;
  parentSection: string;
  excerpt: string;
  note: StudyNote;
}

const DEFAULT_FALLBACK_DISTRACTORS = [
  'It only applies when all variables are zero or empty.',
  'It reverses the operation without preserving equivalence.',
  'It is a syntactic shorthand that has no runtime or logical effect.',
  'It guarantees constant-time O(1) convergence in every case.',
];

function cleanInline(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function estimateDifficulty(concept: ParsedConcept): Difficulty {
  const len = concept.body.length + concept.term.length;
  if (concept.kind === 'formula') {
    const complexTokens = (concept.body.match(/\\(int|sum|prod|lim|frac|partial|nabla|begin|matrix|det|eigen)/g) ?? []).length;
    if (complexTokens >= 3 || len > 110) return 'Hard';
    if (complexTokens >= 1 || len > 45) return 'Medium';
    return 'Easy';
  }
  if (concept.kind === 'code') {
    const lines = concept.body.split('\n').length;
    const hasPointersOrRecursion = /(\*\w+|malloc|free|recursion|->|for\s*\(|while\s*\()/.test(concept.body);
    if (lines >= 12 || (hasPointersOrRecursion && lines >= 6)) return 'Hard';
    if (lines >= 5 || hasPointersOrRecursion) return 'Medium';
    return 'Easy';
  }
  if (concept.kind === 'vocab') {
    return len > 55 ? 'Medium' : 'Easy';
  }
  if (concept.kind === 'list') {
    const items = concept.body.split('\n').length;
    return items >= 5 ? 'Hard' : items >= 3 ? 'Medium' : 'Easy';
  }
  if (len > 190 || /prove|theorem|necessary and sufficient|invariant|complexity/i.test(concept.body)) {
    return 'Hard';
  }
  if (len > 75) return 'Medium';
  return 'Easy';
}

function parseConceptsFromNote(note: StudyNote): ParsedConcept[] {
  const body = stripFrontmatter(note.content || '').body;
  if (!body.trim()) return [];

  const concepts: ParsedConcept[] = [];
  const lines = body.split(/\r?\n/);

  let parentSection = note.chapter || note.title;
  let currentSection = note.chapter || note.title;
  let inCode = false;
  let codeLang = '';
  let codeLines: string[] = [];
  let inDisplayMath = false;
  let mathLines: string[] = [];
  let pendingList: string[] = [];
  let lastHeadingForList = currentSection;

  const flushList = () => {
    if (pendingList.length >= 2 && pendingList.length <= 7) {
      concepts.push({
        kind: 'list',
        term: lastHeadingForList,
        body: pendingList.map((item, i) => `${i + 1}. ${cleanInline(item)}`).join('\n'),
        section: currentSection,
        parentSection,
        excerpt: pendingList.slice(0, 3).join(' | ').slice(0, 180),
        note,
      });
    }
    pendingList = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    // Code fences
    if (/^(```|~~~)/.test(trimmed)) {
      flushList();
      if (!inCode) {
        inCode = true;
        codeLang = trimmed.slice(3).trim().split(/\s+/)[0] || 'text';
        codeLines = [];
      } else {
        inCode = false;
        const code = codeLines.join('\n').trim();
        if (code.length >= 16 && codeLines.length >= 2) {
          concepts.push({
            kind: 'code',
            term: currentSection,
            body: code,
            extra: codeLang,
            section: currentSection,
            parentSection,
            excerpt: code.split('\n').slice(0, 4).join('\n').slice(0, 200),
            note,
          });
        }
        codeLines = [];
        codeLang = '';
      }
      continue;
    }

    if (inCode) {
      codeLines.push(raw);
      continue;
    }

    // Multi-line display math $$ ... $$ or \[ ... \]
    if (trimmed === '$$' || trimmed === '\\[' || (trimmed.startsWith('$$') && !trimmed.endsWith('$$')) || (trimmed.startsWith('\\[') && !trimmed.endsWith('\\]'))) {
      if (!inDisplayMath) {
        flushList();
        inDisplayMath = true;
        const stripped = trimmed.replace(/^(\$\$|\\\[)/, '').trim();
        mathLines = stripped ? [stripped] : [];
        continue;
      }
    }
    if (inDisplayMath) {
      if (trimmed === '$$' || trimmed === '\\]' || trimmed.endsWith('$$') || trimmed.endsWith('\\]')) {
        const stripped = trimmed.replace(/(\$\$|\\\])$/, '').trim();
        if (stripped) mathLines.push(stripped);
        const formula = mathLines.join('\n').trim();
        if (formula.length >= 4) {
          concepts.push({
            kind: 'formula',
            term: currentSection,
            body: formula,
            section: currentSection,
            parentSection,
            excerpt: `$$${formula.slice(0, 140)}$$`,
            note,
          });
        }
        inDisplayMath = false;
        mathLines = [];
      } else {
        mathLines.push(trimmed);
      }
      continue;
    }

    // Single-line display math
    const singleMath = trimmed.match(/^(?:\$\$(.+?)\$\$|\\\[(.+?)\\\])$/);
    if (singleMath) {
      flushList();
      const expr = (singleMath[1] ?? singleMath[2]).trim();
      if (expr.length >= 4) {
        concepts.push({
          kind: 'formula',
          term: currentSection,
          body: expr,
          section: currentSection,
          parentSection,
          excerpt: `$$${expr.slice(0, 140)}$$`,
          note,
        });
      }
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (headingMatch) {
      flushList();
      const level = headingMatch[1].length;
      const text = cleanInline(headingMatch[2]);
      if (level <= 2) {
        parentSection = text;
        currentSection = text;
      } else {
        currentSection = text;
      }
      lastHeadingForList = text;
      continue;
    }

    // Blank line ends pending list
    if (!trimmed) {
      flushList();
      continue;
    }

    // Markdown table rows (skip separator row) -> vocab/definition pairs
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
      if (cells.length >= 2 && !cells.every((c) => /^:?-+:?$/.test(c))) {
        const first = cleanInline(cells[0]);
        const isHeader = /^(term|word|concept|character|hanzi|pinyin|expression|formula|function|topic)$/i.test(first);
        if (!isHeader && first.length >= 1 && cells[1].length >= 2) {
          const hasPinyinOrThird = cells.length >= 3 && cells[2].length >= 2;
          const isVocab = /[\u4e00-\u9fff]/.test(first) || hasPinyinOrThird;
          concepts.push({
            kind: isVocab ? 'vocab' : 'definition',
            term: first,
            extra: hasPinyinOrThird ? cleanInline(cells[1]) : undefined,
            body: cleanInline(hasPinyinOrThird ? cells[2] : cells[1]),
            section: currentSection,
            parentSection,
            excerpt: cells.join(' | ').slice(0, 180),
            note,
          });
        }
      }
      continue;
    }

    // Bilingual / vocab line with parenthetical pronunciation: 复习 (fùxí) — to review
    const vocabParen = trimmed.replace(/^[-*•]\s+/, '').match(/^(.{1,32}?)\s*\(([^)]{1,36})\)\s*[—–\-:]\s*(.{2,})$/);
    if (vocabParen && (vocabParen[1].length <= 24 || /[\u4e00-\u9fff]/.test(vocabParen[1]))) {
      concepts.push({
        kind: 'vocab',
        term: cleanInline(vocabParen[1]),
        extra: cleanInline(vocabParen[2]),
        body: cleanInline(vocabParen[3]),
        section: currentSection,
        parentSection,
        excerpt: trimmed.slice(0, 180),
        note,
      });
      continue;
    }

    // Bold definition: - **Term**: explanation OR **Term** — explanation
    const boldDef = trimmed.replace(/^[-*•]\s+/, '').match(/^\*\*([^*]{2,64})\*\*\s*(?::|—|–|-)\s*(.{6,})$/);
    if (boldDef) {
      const term = cleanInline(boldDef[1]);
      const def = boldDef[2].trim();
      const lowerTerm = term.toLowerCase();
      const isCallout = /^(note|tip|warning|important|example|theorem|rule|key idea|pitfall|common mistake)$/.test(lowerTerm);
      concepts.push({
        kind: isCallout ? 'rule' : 'definition',
        term: isCallout ? currentSection : term,
        body: def,
        section: currentSection,
        parentSection,
        excerpt: trimmed.slice(0, 200),
        note,
      });
      continue;
    }

    // Blockquote rules / theorems / key takeaways
    if (trimmed.startsWith('>')) {
      const quote = trimmed.replace(/^>\s*/, '').trim();
      if (quote.length >= 18) {
        concepts.push({
          kind: 'rule',
          term: currentSection,
          body: quote,
          section: currentSection,
          parentSection,
          excerpt: quote.slice(0, 200),
          note,
        });
      }
      continue;
    }

    // Bullet / numbered list accumulation
    const listMatch = trimmed.match(/^(?:[-*•]|\d+[.)])\s+(.{6,})$/);
    if (listMatch) {
      const item = listMatch[1].trim();
      // Plain Term: definition inside list
      const plainDef = item.match(/^([A-Z\u4e00-\u9fff][\w\s/\-()]{1,40}):\s+(.{8,})$/);
      if (plainDef && !/^https?$/i.test(plainDef[1])) {
        concepts.push({
          kind: 'definition',
          term: cleanInline(plainDef[1]),
          body: plainDef[2].trim(),
          section: currentSection,
          parentSection,
          excerpt: item.slice(0, 200),
          note,
        });
      } else {
        pendingList.push(item);
      }
      continue;
    }

    // Standalone Term: definition line
    const colonDef = trimmed.match(/^([A-Z\u4e00-\u9fff][^:]{1,44}):\s+(.{12,})$/);
    if (colonDef && !/^https?$/i.test(colonDef[1])) {
      flushList();
      const term = cleanInline(colonDef[1]);
      if (!/^(example|output|input|date|chapter|author|tags)$/i.test(term)) {
        concepts.push({
          kind: 'definition',
          term,
          body: colonDef[2].trim(),
          section: currentSection,
          parentSection,
          excerpt: trimmed.slice(0, 200),
          note,
        });
        continue;
      }
    }

    // Rich prose sentence with inline bold or inline math (fallback material)
    if (trimmed.length >= 40 && (/\*\*[^*]+\*\*/.test(trimmed) || /\$[^$]+\$/.test(trimmed))) {
      concepts.push({
        kind: 'sentence',
        term: currentSection,
        body: trimmed,
        section: currentSection,
        parentSection,
        excerpt: trimmed.slice(0, 200),
        note,
      });
    }
  }

  flushList();
  return concepts;
}

function buildHint(concept: ParsedConcept): string {
  if (concept.kind === 'vocab' && concept.extra) {
    return `Pronunciation / clue: ${concept.extra}`;
  }
  if (concept.kind === 'formula') {
    const vars = Array.from(new Set(concept.body.match(/[a-zA-Z]/g) ?? [])).slice(0, 5);
    return vars.length > 0
      ? `Think about the relation involving ${vars.join(', ')} in "${concept.section}".`
      : `Recall the key equation from "${concept.section}".`;
  }
  if (concept.kind === 'code') {
    return `Trace step by step in ${concept.extra || 'code'}, paying close attention to state changes and edge cases.`;
  }
  const words = cleanInline(concept.body).split(/\s+/);
  const firstCue = words.slice(0, Math.min(4, Math.max(2, Math.floor(words.length / 4)))).join(' ');
  return `Review "${concept.section}" — starts with: "${firstCue}..."`;
}

function pickDistractors(
  target: ParsedConcept,
  pool: ParsedConcept[],
  count = 3,
): string[] {
  const targetClean = cleanInline(target.body).toLowerCase();
  const candidates = pool
    .filter((c) => {
      if (c === target) return false;
      const bodyClean = cleanInline(c.body).toLowerCase();
      if (bodyClean === targetClean || bodyClean.length < 3 || bodyClean.length > 160) return false;
      if (target.kind === 'vocab') return c.kind === 'vocab' || c.kind === 'definition';
      return c.kind === target.kind || c.kind === 'definition' || c.kind === 'rule';
    })
    .map((c) => cleanInline(c.body));

  const unique: string[] = [];
  const seen = new Set<string>([targetClean]);
  for (const cand of candidates) {
    const k = cand.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(cand);
    }
    if (unique.length >= count) break;
  }

  let fallbackIdx = 0;
  while (unique.length < count && fallbackIdx < DEFAULT_FALLBACK_DISTRACTORS.length) {
    const fb = DEFAULT_FALLBACK_DISTRACTORS[fallbackIdx++];
    if (!seen.has(fb.toLowerCase())) unique.push(fb);
  }
  return unique.slice(0, count);
}

function deterministicShuffle(items: string[], seedStr: string): { shuffled: string[]; indexOfFirst: number } {
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  const tagged = items.map((text, idx) => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return { text, idx, sort: seed };
  });
  tagged.sort((a, b) => a.sort - b.sort);
  return {
    shuffled: tagged.map((t) => t.text),
    indexOfFirst: tagged.findIndex((t) => t.idx === 0),
  };
}

function conceptToDraft(
  concept: ParsedConcept,
  pool: ParsedConcept[],
  allowed: Set<ProblemType>,
  variantIndex: number,
  defaultDifficulty: Difficulty | 'auto',
): GeneratedProblemDraft {
  const autoDifficulty = estimateDifficulty(concept);
  const difficulty = defaultDifficulty === 'auto' ? autoDifficulty : defaultDifficulty;
  const topic = (concept.parentSection || concept.note.chapter || concept.note.title).slice(0, 56);
  const subtopic = concept.section !== concept.parentSection ? concept.section.slice(0, 56) : '';

  let type: ProblemType = 'Concept Check / Flashcard';
  let question = '';
  let solution = '';
  let options: string[] | undefined;
  let correctOptionIndex: number | undefined;
  let codeLanguage: string | undefined;

  const pickAllowed = (preferred: ProblemType[]): ProblemType =>
    preferred.find((t) => allowed.has(t)) ?? Array.from(allowed)[0] ?? 'Concept Check / Flashcard';

  if (concept.kind === 'formula') {
    type = pickAllowed(
      variantIndex % 2 === 0
        ? ['Worked Calculation', 'Concept Check / Flashcard', 'Free Recall']
        : ['Concept Check / Flashcard', 'Worked Calculation', 'Free Recall'],
    );
    if (type === 'Worked Calculation') {
      question = `Derive, state, or apply the key formula for **${concept.term}** and explain what each term represents.`;
      solution = `$$${concept.body}$$\n\nCheck boundary conditions, units, or signs when applying this expression from **${concept.section}**.`;
    } else {
      question = `Recall the formula associated with **${concept.term}**. When do you use it?`;
      solution = `$$${concept.body}$$`;
    }
  } else if (concept.kind === 'code') {
    codeLanguage = concept.extra || 'text';
    type = pickAllowed(['Coding / Short Answer', 'Concept Check / Flashcard', 'Free Recall']);
    const lines = concept.body.split('\n');
    const preview =
      lines.length <= 14 ? concept.body : `${lines.slice(0, 12).join('\n')}\n// ...`;
    question = `Study this \`${codeLanguage}\` snippet from **${concept.section}**:\n\n\`\`\`${codeLanguage}\n${preview}\n\`\`\`\n\nWhat does this code accomplish? Trace a simple input or identify any subtle edge case.`;
    solution = `Reference implementation (**${concept.section}**):\n\n\`\`\`${codeLanguage}\n${concept.body}\n\`\`\`\n\nVerify base cases, boundary conditions, memory/state updates, and return values.`;
  } else if (concept.kind === 'vocab') {
    const canMcq = allowed.has('Multiple Choice') && pool.length >= 2;
    type = pickAllowed(
      canMcq && variantIndex % 3 === 1
        ? ['Multiple Choice', 'Concept Check / Flashcard', 'Free Recall']
        : variantIndex % 3 === 2
          ? ['Free Recall', 'Concept Check / Flashcard', 'Multiple Choice']
          : ['Concept Check / Flashcard', 'Multiple Choice', 'Free Recall'],
    );
    if (type === 'Multiple Choice') {
      const distractors = pickDistractors(concept, pool, 3);
      const { shuffled, indexOfFirst } = deterministicShuffle(
        [cleanInline(concept.body), ...distractors],
        concept.term,
      );
      question = `What is the meaning of **${concept.term}**${concept.extra ? ` (${concept.extra})` : ''}?`;
      options = shuffled;
      correctOptionIndex = indexOfFirst;
      solution = `**${concept.term}**${concept.extra ? ` (${concept.extra})` : ''} — ${concept.body}`;
    } else if (type === 'Free Recall') {
      question = `Recall the term or expression for: *${concept.body}*`;
      solution = `**${concept.term}**${concept.extra ? ` (${concept.extra})` : ''}`;
    } else {
      question = `Define **${concept.term}**${concept.extra ? ` (${concept.extra})` : ''} and use it in a short example.`;
      solution = `${concept.body}`;
    }
  } else if (concept.kind === 'list') {
    type = pickAllowed(['Free Recall', 'Concept Check / Flashcard', 'Multiple Choice']);
    question = `Without looking at your notes, list and briefly explain the key points under **${concept.term}**.`;
    solution = concept.body;
  } else if (concept.kind === 'rule') {
    type = pickAllowed(
      variantIndex % 2 === 0
        ? ['Concept Check / Flashcard', 'Free Recall', 'Multiple Choice']
        : ['Free Recall', 'Concept Check / Flashcard'],
    );
    question = `Explain the key rule, theorem, or takeaway from **${concept.term}** in your own words.`;
    solution = concept.body;
  } else if (concept.kind === 'sentence') {
    const boldMatch = concept.body.match(/\*\*([^*]{2,48})\*\*/);
    if (boldMatch) {
      type = pickAllowed(['Concept Check / Flashcard', 'Free Recall']);
      const blanked = concept.body.replace(boldMatch[0], '**[ _____ ]**');
      question = `Fill in the blank and explain why it matters:\n\n> ${blanked}`;
      solution = `**${boldMatch[1]}**\n\nFull context: ${concept.body}`;
    } else {
      type = pickAllowed(['Free Recall', 'Concept Check / Flashcard']);
      question = `Summarize the idea behind this concept from **${concept.section}** and give an example.`;
      solution = concept.body;
    }
  } else {
    // definition
    const canMcq = allowed.has('Multiple Choice') && pool.length >= 2 && concept.body.length <= 150;
    const cycle = variantIndex % 3;
    type = pickAllowed(
      cycle === 1 && canMcq
        ? ['Multiple Choice', 'Concept Check / Flashcard', 'Free Recall']
        : cycle === 2
          ? ['Free Recall', 'Concept Check / Flashcard', 'Multiple Choice']
          : ['Concept Check / Flashcard', 'Multiple Choice', 'Free Recall'],
    );
    if (type === 'Multiple Choice') {
      const distractors = pickDistractors(concept, pool, 3);
      const { shuffled, indexOfFirst } = deterministicShuffle(
        [cleanInline(concept.body), ...distractors],
        concept.term,
      );
      question = `Which statement best describes **${concept.term}**?`;
      options = shuffled;
      correctOptionIndex = indexOfFirst;
      solution = `**${concept.term}**: ${concept.body}`;
    } else if (type === 'Free Recall') {
      question = `Which concept matches this description?\n\n> ${concept.body}`;
      solution = `**${concept.term}**`;
    } else {
      question = `What is **${concept.term}**? State the definition clearly and give one intuition or application.`;
      solution = concept.body;
    }
  }

  return {
    tempId: uid('draft'),
    selected: true,
    sourceNoteId: concept.note.id,
    sourceNoteTitle: concept.note.title,
    sourceSection: concept.section,
    sourceExcerpt: concept.excerpt,
    topic,
    subtopic,
    difficulty,
    type,
    question,
    options,
    correctOptionIndex,
    hint: buildHint(concept),
    solution,
    codeLanguage,
    tags: normalizeTags([
      ...concept.note.tags.slice(0, 2),
      concept.kind === 'vocab' ? 'vocabulary' : concept.kind === 'formula' ? 'formula' : concept.kind === 'code' ? 'code' : '',
    ]),
  };
}

/**
 * Generates categorized, editable practice problem drafts from one or more uploaded notes.
 */
export function generateProblemsFromNotes(
  notes: StudyNote[],
  options: GeneratorOptions = {},
): GeneratedProblemDraft[] {
  const maxPerNote = options.maxPerNote ?? 8;
  const allowed = new Set<ProblemType>(
    options.allowedTypes && options.allowedTypes.length > 0
      ? options.allowedTypes
      : [
          'Concept Check / Flashcard',
          'Worked Calculation',
          'Multiple Choice',
          'Coding / Short Answer',
          'Free Recall',
        ],
  );
  const defaultDifficulty = options.defaultDifficulty ?? 'auto';

  const parsedByNote = notes.map((note) => ({ note, concepts: parseConceptsFromNote(note) }));
  const fullPool = parsedByNote.flatMap((entry) => entry.concepts);
  const drafts: GeneratedProblemDraft[] = [];

  for (const { note, concepts } of parsedByNote) {
    // Prioritize richest concepts first while keeping variety
    const score = (c: ParsedConcept) => {
      switch (c.kind) {
        case 'formula':
          return 6;
        case 'code':
          return 6;
        case 'vocab':
          return 5;
        case 'definition':
          return 5;
        case 'rule':
          return 4;
        case 'list':
          return 3;
        default:
          return 1;
      }
    };
    const seenTerms = new Set<string>();
    const picked = concepts
      .slice()
      .sort((a, b) => score(b) - score(a))
      .filter((c) => {
        const key = `${c.kind}:${c.term.toLowerCase()}:${c.body.slice(0, 32).toLowerCase()}`;
        if (seenTerms.has(key)) return false;
        seenTerms.add(key);
        return true;
      })
      .slice(0, maxPerNote);

    picked.forEach((concept, idx) => {
      drafts.push(conceptToDraft(concept, fullPool, allowed, idx, defaultDifficulty));
    });

    // If a note has short freeform text with no structured markers, generate 1 starter recall card
    if (picked.length === 0 && note.content.trim().length >= 20) {
      drafts.push({
        tempId: uid('draft'),
        selected: true,
        sourceNoteId: note.id,
        sourceNoteTitle: note.title,
        sourceSection: note.chapter || note.title,
        sourceExcerpt: note.content.trim().slice(0, 180),
        topic: note.chapter || note.title,
        subtopic: '',
        difficulty: defaultDifficulty === 'auto' ? 'Medium' : defaultDifficulty,
        type: Array.from(allowed)[0] ?? 'Free Recall',
        question: `Summarize the core ideas from **${note.title}** in your own words, including key formulas, definitions, or examples.`,
        hint: `Focus on the main purpose and 2–3 takeaways from "${note.title}".`,
        solution: note.content.trim().slice(0, 600),
        tags: normalizeTags(note.tags.slice(0, 3)),
      });
    }
  }

  return drafts;
}

export function draftToProblem(draft: GeneratedProblemDraft, subjectId: string): PracticeProblem {
  const now = Date.now();
  return {
    id: uid('prob'),
    subjectId,
    sourceNoteId: draft.sourceNoteId || undefined,
    sourceSection: draft.sourceSection || undefined,
    sourceExcerpt: draft.sourceExcerpt || undefined,
    topic: draft.topic.trim() || 'General',
    subtopic: draft.subtopic.trim() || undefined,
    difficulty: draft.difficulty,
    type: draft.type,
    question: draft.question.trim(),
    options: draft.type === 'Multiple Choice' ? draft.options?.filter((o) => o.trim().length > 0) : undefined,
    correctOptionIndex:
      draft.type === 'Multiple Choice' ? Math.max(0, draft.correctOptionIndex ?? 0) : undefined,
    hint: draft.hint.trim() || undefined,
    solution: draft.solution.trim(),
    codeLanguage: draft.codeLanguage || undefined,
    tags: normalizeTags(draft.tags),
    mastery: 'New',
    reps: 0,
    lapses: 0,
    ease: 2.5,
    intervalDays: 0,
    dueAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildExternalAIPrompt(subjectName: string, notes: StudyNote[]): string {
  const combined = notes
    .map((n) => `=== NOTE: ${n.title} (Chapter: ${n.chapter}) ===\n${n.content.slice(0, 3500)}`)
    .join('\n\n');

  return `You are creating practice problems for my "${subjectName}" Revision Hub.
Return ONLY a JSON array matching this schema:
[
  {
    "topic": "Topic name",
    "subtopic": "Optional subtopic",
    "difficulty": "Easy" | "Medium" | "Hard",
    "type": "Concept Check / Flashcard" | "Worked Calculation" | "Multiple Choice" | "Coding / Short Answer" | "Free Recall",
    "question": "Markdown and LaTeX supported question",
    "options": ["only for Multiple Choice", "option B", "option C", "option D"],
    "correctOptionIndex": 0,
    "hint": "Optional hint",
    "solution": "Clear step-by-step explanation with Markdown/LaTeX",
    "tags": ["tag1", "tag2"]
  }
]

Source notes:
${combined}`;
}

export function parseImportedProblemsJSON(
  rawJson: string,
  subjectId: string,
  defaultNoteId?: string,
  notes: StudyNote[] = [],
): PracticeProblem[] {
  const cleaned = rawJson
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const parsed: unknown = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) {
    throw new Error('Expected a JSON array of problem objects.');
  }
  const now = Date.now();
  const noteIds = new Set(notes.map((n) => n.id));
  const validTypes = new Set<ProblemType>([
    'Concept Check / Flashcard',
    'Worked Calculation',
    'Multiple Choice',
    'Coding / Short Answer',
    'Free Recall',
  ]);
  const validDiffs = new Set<Difficulty>(['Easy', 'Medium', 'Hard']);

  return parsed
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const type = validTypes.has(item.type as ProblemType)
        ? (item.type as ProblemType)
        : 'Concept Check / Flashcard';
      const difficulty = validDiffs.has(item.difficulty as Difficulty)
        ? (item.difficulty as Difficulty)
        : 'Medium';
      const sourceNoteId =
        typeof item.sourceNoteId === 'string' && noteIds.has(item.sourceNoteId)
          ? item.sourceNoteId
          : defaultNoteId;
      const options =
        type === 'Multiple Choice' && Array.isArray(item.options)
          ? item.options.map(String).filter((s) => s.trim().length > 0)
          : undefined;
      return {
        id: uid('prob'),
        subjectId,
        sourceNoteId,
        sourceSection: typeof item.sourceSection === 'string' ? item.sourceSection : undefined,
        topic: typeof item.topic === 'string' && item.topic.trim() ? item.topic.trim() : 'General',
        subtopic: typeof item.subtopic === 'string' && item.subtopic.trim() ? item.subtopic.trim() : undefined,
        difficulty,
        type,
        question: String(item.question ?? '').trim() || 'Untitled problem',
        options,
        correctOptionIndex:
          type === 'Multiple Choice' && typeof item.correctOptionIndex === 'number'
            ? item.correctOptionIndex
            : type === 'Multiple Choice'
              ? 0
              : undefined,
        hint: typeof item.hint === 'string' && item.hint.trim() ? item.hint.trim() : undefined,
        solution: String(item.solution ?? '').trim() || 'Add a solution.',
        tags: normalizeTags(Array.isArray(item.tags) ? item.tags.map(String) : []),
        mastery: 'New',
        reps: 0,
        lapses: 0,
        ease: 2.5,
        intervalDays: 0,
        dueAt: now,
        createdAt: now,
        updatedAt: now,
      };
    });
}
