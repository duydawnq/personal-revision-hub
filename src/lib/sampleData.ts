import type {
  ErrorLogEntry,
  PracticeProblem,
  ReviewEvent,
  StudyNote,
  Subject,
} from '../types';

export function createStarterDataset(): {
  subjects: Subject[];
  notes: StudyNote[];
  problems: PracticeProblem[];
  errorLogs: ErrorLogEntry[];
  reviewEvents: ReviewEvent[];
} {
  const now = Date.now();
  const H = 3_600_000;
  const D = 86_400_000;
  const futureDate = (daysAhead: number) =>
    new Date(now + daysAhead * D).toISOString().slice(0, 10);

  const subjects: Subject[] = [
    {
      id: 'subj_calc',
      name: 'Calculus',
      description: 'Integration techniques, series convergence, and multivariable fundamentals.',
      color: '#2f64a1',
      icon: 'sigma',
      archived: false,
      dailyReviewGoal: 8,
      targetDate: futureDate(18),
      targetLabel: 'Midterm Exam',
      createdAt: now - 14 * D,
      updatedAt: now - 2 * H,
    },
    {
      id: 'subj_linalg',
      name: 'Linear Algebra',
      description: 'Vector spaces, matrix decompositions, eigenvalues, and orthogonality.',
      color: '#1e7e7a',
      icon: 'grid',
      archived: false,
      dailyReviewGoal: 6,
      targetDate: futureDate(27),
      targetLabel: 'Quiz 3',
      createdAt: now - 12 * D,
      updatedAt: now - 6 * H,
    },
    {
      id: 'subj_cprog',
      name: 'C Programming',
      description: 'Pointers, heap memory, string manipulation, and low-level data structures.',
      color: '#b8503c',
      icon: 'code',
      archived: false,
      dailyReviewGoal: 6,
      targetDate: futureDate(11),
      targetLabel: 'Lab Practical',
      createdAt: now - 10 * D,
      updatedAt: now - 4 * H,
    },
    {
      id: 'subj_ielts',
      name: 'IELTS',
      description: 'Academic writing structures, lexical resource, and reading inference.',
      color: '#7c4c96',
      icon: 'globe',
      archived: false,
      dailyReviewGoal: 5,
      targetDate: futureDate(42),
      targetLabel: 'Test Day',
      createdAt: now - 9 * D,
      updatedAt: now - 1 * D,
    },
    {
      id: 'subj_mandarin',
      name: 'Mandarin',
      description: 'HSK 3–4 core vocabulary, tone pairs, and everyday sentence patterns.',
      color: '#b87619',
      icon: 'languages',
      archived: false,
      dailyReviewGoal: 8,
      targetDate: futureDate(60),
      targetLabel: 'HSK Mock',
      createdAt: now - 7 * D,
      updatedAt: now - 5 * H,
    },
  ];

  const notes: StudyNote[] = [
    {
      id: 'note_calc_ibp',
      subjectId: 'subj_calc',
      title: 'Integration by Parts & LIATE Rule',
      format: 'markdown',
      fileName: 'ch04-integration-by-parts.md',
      mimeType: 'text/markdown',
      fileSize: 1840,
      chapter: 'Chapter 4: Integration',
      tags: ['integration', 'formulas', 'midterm'],
      createdAt: now - 6 * D,
      updatedAt: now - 3 * H,
      content: `# Integration by Parts & LIATE Rule

## Core Formula

Integration by parts is the inverse of the product rule for differentiation. For differentiable functions $u(x)$ and $v(x)$:

$$\\int u\\,dv = uv - \\int v\\,du$$

For definite integrals over $[a, b]$:

$$\\int_a^b u\\,dv = \\bigl[uv\\bigr]_a^b - \\int_a^b v\\,du$$

## Choosing u with LIATE

**LIATE Heuristic**: Choose $u$ in order of priority — **L**ogarithmic, **I**nverse trig, **A**lgebraic, **T**rigonometric, **E**xponential — so that $du$ simplifies the integrand.

- **Logarithmic**: $\\ln(x), \\log_2(x)$
- **Inverse trig**: $\\arctan(x), \\arcsin(x)$
- **Algebraic**: $x^n, 3x + 1$
- **Trigonometric**: $\\sin(x), \\cos(x)$
- **Exponential**: $e^x, 2^x$

## Worked Example: $\\int x e^x\\,dx$

Let $u = x$ and $dv = e^x\\,dx$. Then $du = dx$ and $v = e^x$:

$$\\int x e^x\\,dx = x e^x - \\int e^x\\,dx = x e^x - e^x + C = e^x(x - 1) + C$$

> **Key Pitfall**: When applying integration by parts twice on cyclic integrals like $\\int e^x \\sin(x)\\,dx$, keep your choice of $u$ consistent (both trig, or both exponential) — switching mid-way cancels everything to $0 = 0$.

## Tabular Method

**Tabular Integration**: Useful when $u$ is a polynomial whose derivatives eventually reach zero and $dv$ can be integrated repeatedly. Alternate signs $(+, -, +, -)$ along each diagonal product.`,
    },
    {
      id: 'note_calc_series',
      subjectId: 'subj_calc',
      title: 'Infinite Series Convergence Tests',
      format: 'markdown',
      fileName: 'ch07-convergence-tests.md',
      mimeType: 'text/markdown',
      fileSize: 1320,
      chapter: 'Chapter 7: Series',
      tags: ['series', 'proofs', 'formulas'],
      createdAt: now - 3 * D,
      updatedAt: now - 1 * D,
      content: `# Infinite Series Convergence Tests

## Divergence Test

**Divergence Test**: If $\\lim_{n \\to \\infty} a_n \\neq 0$ (or fails to exist), then $\\sum a_n$ diverges. If the limit is $0$, the test is *inconclusive* (classic counterexample: the harmonic series $\\sum 1/n$).

## Ratio Test

$$L = \\lim_{n \\to \\infty} \\left| \\frac{a_{n+1}}{a_n} \\right|$$

- $L < 1$: series converges **absolutely**
- $L > 1$ (or $\\infty$): series **diverges**
- $L = 1$: test is **inconclusive**

## p-Series Test

**p-Series**: The series $\\sum_{n=1}^{\\infty} \\frac{1}{n^p}$ converges if and only if $p > 1$, and diverges for $p \\le 1$.`,
    },
    {
      id: 'note_linalg_eigen',
      subjectId: 'subj_linalg',
      title: 'Eigenvalues, Eigenvectors & Diagonalization',
      format: 'markdown',
      fileName: 'ch05-eigenvalues.md',
      mimeType: 'text/markdown',
      fileSize: 1490,
      chapter: 'Chapter 5: Spectral Theory',
      tags: ['eigenvalues', 'formulas', 'matrices'],
      createdAt: now - 5 * D,
      updatedAt: now - 8 * H,
      content: `# Eigenvalues, Eigenvectors & Diagonalization

## Fundamental Definition

**Eigenvector**: A nonzero vector $v \\in \\mathbb{R}^n$ such that $Av = \\lambda v$ for some scalar eigenvalue $\\lambda$.

## Characteristic Equation

Find eigenvalues by solving:

$$\\det(A - \\lambda I) = 0$$

> **Useful Sanity Check**: The sum of all eigenvalues (with algebraic multiplicity) equals $\\operatorname{tr}(A)$, and the product equals $\\det(A)$.

## Diagonalization Criterion

**Diagonalizable Matrix**: An $n \\times n$ matrix $A$ can be written as $A = PDP^{-1}$ if and only if $A$ has $n$ linearly independent eigenvectors.

- Columns of $P$ are the eigenvectors $v_1, \\dots, v_n$
- Diagonal entries of $D$ are the matching eigenvalues $\\lambda_1, \\dots, \\lambda_n$
- Fast matrix powers: $A^k = P D^k P^{-1}$`,
    },
    {
      id: 'note_c_strings',
      subjectId: 'subj_cprog',
      title: 'C Strings & Safe Memory Handling',
      format: 'markdown',
      fileName: 'week05-strings-and-pointers.md',
      mimeType: 'text/markdown',
      fileSize: 1620,
      chapter: 'Week 5: Strings & Pointers',
      tags: ['c', 'code', 'strings', 'pointers'],
      createdAt: now - 4 * D,
      updatedAt: now - 4 * H,
      content: `# C Strings & Safe Memory Handling

## Null-Terminated Strings

**C String**: A contiguous array of \`char\` values terminated by the null character \`'\\0'\` (ASCII value \`0\`). Always allocate \`strlen(s) + 1\` bytes to hold the terminator.

## String Literal vs Char Array

- **\`char s[] = "hello";\`**: Writable array allocated on the stack containing 6 bytes (\`'h','e','l','l','o','\\0'\`).
- **\`char *p = "hello";\`**: Pointer to read-only static storage. Modifying \`p[0]\` triggers undefined behavior (often a segfault).

## Manual \`my_strlen\` Implementation

\`\`\`c
#include <stddef.h>

size_t my_strlen(const char *s) {
    const char *p = s;
    while (*p != '\\0') {
        p++;
    }
    return (size_t)(p - s);
}
\`\`\`

> **Warning**: Never pass an uninitialized buffer or omit the trailing \`'\\0'\` when using \`printf("%s")\`, \`strlen\`, or \`strcmp\`. Prefer \`snprintf\` and \`strncpy\` (plus explicit null termination) over unsafe \`strcpy\`/\`gets\`.`,
    },
    {
      id: 'note_ielts_vocab',
      subjectId: 'subj_ielts',
      title: 'Task 2 Academic Cohesive Devices & Lexis',
      format: 'markdown',
      fileName: 'writing-task2-lexis.md',
      mimeType: 'text/markdown',
      fileSize: 1180,
      chapter: 'Writing Task 2',
      tags: ['vocabulary', 'writing', 'band-8'],
      createdAt: now - 5 * D,
      updatedAt: now - 1 * D,
      content: `# Task 2 Academic Cohesive Devices & Lexis

## High-Impact Academic Vocabulary

| Expression | Register | Meaning |
| --- | --- | --- |
| Mitigate | Formal | Make a problem or risk less severe |
| Ubiquitous | Formal | Present or found everywhere |
| Exacerbate | Formal | Make an existing problem worse |
| Pragmatic | Formal | Dealing with issues practically rather than theoretically |
| Caveat | Formal | A warning or limiting condition to an argument |

## Paragraph Blueprint (PEEL)

- **Point**: State the central topic sentence directly linked to the prompt.
- **Explanation**: Unpack the mechanism — *why* or *how* does this happen?
- **Example**: Provide a concrete, specific illustration rather than vague claims.
- **Link**: Tie the paragraph back to the overarching thesis statement.

> **Common Mistake**: Overusing memorized connectors like *"More and more people"* or starting every sentence with *"Furthermore,"* makes prose sound mechanical. Vary clause structures with participle phrases and clear referencing (*This shift…*, *Such measures…*).`,
    },
    {
      id: 'note_mandarin_hsk3',
      subjectId: 'subj_mandarin',
      title: 'HSK 3 Core Verbs & Study Phrases',
      format: 'markdown',
      fileName: 'hsk3-study-verbs.md',
      mimeType: 'text/markdown',
      fileSize: 980,
      chapter: 'Unit 2: Study & Daily Life',
      tags: ['vocabulary', 'hsk3', 'pinyin'],
      createdAt: now - 3 * D,
      updatedAt: now - 5 * H,
      content: `# HSK 3 Core Verbs & Study Phrases

## Essential Study Vocabulary

| Hanzi | Pinyin | Meaning |
| --- | --- | --- |
| 复习 | fùxí | To review / revise learned material |
| 提高 | tígāo | To improve or raise (a level/skill) |
| 练习 | liànxí | To practice; an exercise |
| 决定 | juédìng | To decide; a decision |
| 影响 | yǐngxiǎng | To influence / affect; impact |
| 解释 | jiěshì | To explain |

## Grammar Pattern: 把 (bǎ) Disposal Construction

**把 Structure**: \`Subject + 把 + Object + Verb + Result/Complement\`. Used when the action explicitly disposes of, moves, or transforms a specific definite object.

- Example: 请把作业交给我。(Qǐng bǎ zuòyè jiāo gěi wǒ. — Please hand the homework to me.)`,
    },
  ];

  const problems: PracticeProblem[] = [
    // Calculus
    {
      id: 'prob_calc_1',
      subjectId: 'subj_calc',
      sourceNoteId: 'note_calc_ibp',
      sourceSection: 'Worked Example: ∫ x eˣ dx',
      sourceExcerpt: '$$\\int x e^x\\,dx = x e^x - e^x + C$$',
      topic: 'Integration by Parts',
      subtopic: 'LIATE Rule',
      difficulty: 'Medium',
      type: 'Worked Calculation',
      question: 'Evaluate the indefinite integral:\n\n$$\\int x\\ln(x)\\,dx$$',
      hint: 'Use LIATE: choose $u = \\ln(x)$ and $dv = x\\,dx$.',
      solution: 'Set $u = \\ln(x)$, $dv = x\\,dx$, so $du = \\frac{1}{x}\\,dx$ and $v = \\frac{x^2}{2}$.\n\n$$\\int x\\ln(x)\\,dx = \\frac{x^2}{2}\\ln(x) - \\int \\frac{x^2}{2} \\cdot \\frac{1}{x}\\,dx = \\frac{x^2}{2}\\ln(x) - \\frac{x^2}{4} + C$$',
      tags: ['integration', 'liate'],
      mastery: 'Needs Review',
      reps: 1,
      lapses: 2,
      ease: 2.1,
      intervalDays: 0.5,
      dueAt: now - 2 * H,
      lastReviewedAt: now - 14 * H,
      lastRating: 'Again',
      createdAt: now - 5 * D,
      updatedAt: now - 14 * H,
    },
    {
      id: 'prob_calc_2',
      subjectId: 'subj_calc',
      sourceNoteId: 'note_calc_ibp',
      sourceSection: 'Choosing u with LIATE',
      sourceExcerpt: 'LIATE: Logarithmic, Inverse trig, Algebraic, Trigonometric, Exponential',
      topic: 'Integration by Parts',
      subtopic: 'LIATE Rule',
      difficulty: 'Easy',
      type: 'Multiple Choice',
      question: 'When evaluating $\\int x^2 \\arctan(x)\\,dx$ using integration by parts, which choice of $u$ follows the LIATE rule?',
      options: ['$u = \\arctan(x)$', '$u = x^2$', '$u = dx$', '$u = x^2 \\arctan(x)$'],
      correctOptionIndex: 0,
      hint: 'Inverse trigonometric functions rank ahead of algebraic polynomials.',
      solution: 'In **LIATE**, **I**nverse trig ($\\arctan(x)$) precedes **A**lgebraic ($x^2$). Choosing $u = \\arctan(x)$ produces the rational derivative $du = \\frac{1}{1+x^2}\\,dx$, which simplifies the integral.',
      tags: ['liate'],
      mastery: 'Mastered',
      reps: 4,
      lapses: 0,
      ease: 2.65,
      intervalDays: 14,
      dueAt: now + 10 * D,
      lastReviewedAt: now - 4 * D,
      lastRating: 'Easy',
      createdAt: now - 5 * D,
      updatedAt: now - 4 * D,
    },
    {
      id: 'prob_calc_3',
      subjectId: 'subj_calc',
      sourceNoteId: 'note_calc_series',
      sourceSection: 'Divergence Test',
      sourceExcerpt: 'If lim a_n = 0, the test is inconclusive.',
      topic: 'Infinite Series',
      subtopic: 'Convergence Tests',
      difficulty: 'Medium',
      type: 'Concept Check / Flashcard',
      question: 'If $\\lim_{n\\to\\infty} a_n = 0$, can you conclude that $\\sum_{n=1}^{\\infty} a_n$ converges? Explain with a counterexample.',
      hint: 'Think about the simplest p-series with $p = 1$.',
      solution: '**No.** $\\lim_{n\\to\\infty} a_n = 0$ is *necessary* for convergence, not sufficient. The harmonic series $\\sum_{n=1}^{\\infty} \\frac{1}{n}$ has terms approaching $0$, yet diverges.',
      tags: ['series', 'counterexample'],
      mastery: 'Learning',
      reps: 2,
      lapses: 0,
      ease: 2.5,
      intervalDays: 3,
      dueAt: now - 1 * H,
      lastReviewedAt: now - 3 * D - H,
      lastRating: 'Good',
      createdAt: now - 3 * D,
      updatedAt: now - 3 * D,
    },
    {
      id: 'prob_calc_4',
      subjectId: 'subj_calc',
      sourceNoteId: 'note_calc_series',
      sourceSection: 'Ratio Test',
      topic: 'Infinite Series',
      subtopic: 'Ratio Test',
      difficulty: 'Hard',
      type: 'Worked Calculation',
      question: 'Determine whether $\\sum_{n=1}^{\\infty} \\frac{n!}{3^n}$ converges or diverges using the Ratio Test.',
      hint: 'Compute $L = \\lim_{n\\to\\infty} \\left|\\frac{a_{n+1}}{a_n}\\right|$ and compare against $1$.',
      solution: '$$\\left|\\frac{a_{n+1}}{a_n}\\right| = \\frac{(n+1)!}{3^{n+1}} \\cdot \\frac{3^n}{n!} = \\frac{n+1}{3} \\xrightarrow{n\\to\\infty} \\infty > 1$$\n\nTherefore, the series **diverges** by the Ratio Test.',
      tags: ['ratio-test'],
      mastery: 'New',
      reps: 0,
      lapses: 0,
      ease: 2.5,
      intervalDays: 0,
      dueAt: now,
      createdAt: now - 2 * D,
      updatedAt: now - 2 * D,
    },

    // Linear Algebra
    {
      id: 'prob_la_1',
      subjectId: 'subj_linalg',
      sourceNoteId: 'note_linalg_eigen',
      sourceSection: 'Characteristic Equation',
      topic: 'Eigenvalues & Eigenvectors',
      subtopic: 'Characteristic Equation',
      difficulty: 'Medium',
      type: 'Worked Calculation',
      question: 'Find the eigenvalues of $A = \\begin{pmatrix} 4 & 1 \\\\ 2 & 3 \\end{pmatrix}$ and verify with trace and determinant.',
      hint: 'Expand $\\det(A - \\lambda I) = (4-\\lambda)(3-\\lambda) - 2 = 0$.',
      solution: '$$\\lambda^2 - 7\\lambda + 10 = (\\lambda - 5)(\\lambda - 2) = 0 \\implies \\lambda_1 = 5,\\; \\lambda_2 = 2$$\n\nCheck: $\\lambda_1 + \\lambda_2 = 7 = \\operatorname{tr}(A)$ and $\\lambda_1 \\lambda_2 = 10 = \\det(A)$.',
      tags: ['eigenvalues'],
      mastery: 'Learning',
      reps: 1,
      lapses: 0,
      ease: 2.5,
      intervalDays: 1,
      dueAt: now - 30 * 60_000,
      lastReviewedAt: now - D,
      lastRating: 'Good',
      createdAt: now - 4 * D,
      updatedAt: now - D,
    },
    {
      id: 'prob_la_2',
      subjectId: 'subj_linalg',
      sourceNoteId: 'note_linalg_eigen',
      sourceSection: 'Diagonalization Criterion',
      topic: 'Eigenvalues & Eigenvectors',
      subtopic: 'Diagonalization',
      difficulty: 'Medium',
      type: 'Free Recall',
      question: 'What is the necessary and sufficient condition for an $n \\times n$ matrix $A$ to be diagonalizable ($A = PDP^{-1}$)?',
      hint: 'Count eigenvectors, not eigenvalues.',
      solution: '$A$ is diagonalizable **if and only if** it possesses $n$ **linearly independent eigenvectors** (equivalently, the geometric multiplicity equals the algebraic multiplicity for every eigenvalue). Repeated eigenvalues do not automatically prevent diagonalization.',
      tags: ['diagonalization', 'theorem'],
      mastery: 'Needs Review',
      reps: 1,
      lapses: 1,
      ease: 2.3,
      intervalDays: 0.5,
      dueAt: now - 3 * H,
      lastReviewedAt: now - 16 * H,
      lastRating: 'Hard',
      createdAt: now - 4 * D,
      updatedAt: now - 16 * H,
    },

    // C Programming
    {
      id: 'prob_c_1',
      subjectId: 'subj_cprog',
      sourceNoteId: 'note_c_strings',
      sourceSection: 'String Literal vs Char Array',
      topic: 'String Manipulation',
      subtopic: 'Memory Layout',
      difficulty: 'Easy',
      type: 'Multiple Choice',
      question: 'What happens when this code runs?\n\n```c\nchar *p = "hello";\np[0] = \'H\';\n```',
      options: [
        'Undefined behavior (often a segmentation fault) because string literals live in read-only storage.',
        'Prints "Hello" cleanly on all platforms.',
        'Causes a syntax error because strings cannot be indexed with [].',
        'Automatically reallocates the string onto the heap.',
      ],
      correctOptionIndex: 0,
      hint: 'Compare `char *p = "hello"` with `char p[] = "hello"`.',
      solution: 'A string literal is typically stored in a read-only segment. Modifying it through `char *p` causes **undefined behavior**. Use `char p[] = "hello";` when you need a mutable stack copy.',
      tags: ['strings', 'undefined-behavior'],
      mastery: 'Learning',
      reps: 2,
      lapses: 0,
      ease: 2.5,
      intervalDays: 3,
      dueAt: now + 2 * D,
      lastReviewedAt: now - D,
      lastRating: 'Good',
      createdAt: now - 3 * D,
      updatedAt: now - D,
    },
    {
      id: 'prob_c_2',
      subjectId: 'subj_cprog',
      sourceNoteId: 'note_c_strings',
      sourceSection: 'Manual my_strlen Implementation',
      topic: 'String Manipulation',
      subtopic: 'Pointer Arithmetic',
      difficulty: 'Medium',
      type: 'Coding / Short Answer',
      codeLanguage: 'c',
      question: 'Write a function `char *my_strcpy(char *dst, const char *src)` using pointer arithmetic. Remember to include the null terminator!',
      hint: 'Save the original `dst` pointer so you can return it at the end.',
      solution: '```c\nchar *my_strcpy(char *dst, const char *src) {\n    char *start = dst;\n    while ((*dst++ = *src++) != \'\\0\') {\n        /* copy until null terminator is copied */\n    }\n    return start;\n}\n```\n\nThe assignment expression evaluates to the copied byte, so `\'\\0\'` is written into `dst` *before* the loop stops.',
      tags: ['pointers', 'strings', 'c'],
      mastery: 'Needs Review',
      reps: 0,
      lapses: 1,
      ease: 2.3,
      intervalDays: 0.5,
      dueAt: now - H,
      lastReviewedAt: now - 10 * H,
      lastRating: 'Again',
      createdAt: now - 3 * D,
      updatedAt: now - 10 * H,
    },

    // IELTS
    {
      id: 'prob_ielts_1',
      subjectId: 'subj_ielts',
      sourceNoteId: 'note_ielts_vocab',
      sourceSection: 'High-Impact Academic Vocabulary',
      topic: 'Academic Vocabulary',
      subtopic: 'Problem–Solution Essays',
      difficulty: 'Easy',
      type: 'Multiple Choice',
      question: 'Choose the best academic replacement for **"make the issue worse"**:',
      options: ['Exacerbate', 'Mitigate', 'Substantiate', 'Delineate'],
      correctOptionIndex: 0,
      hint: 'Think of the opposite of "mitigate".',
      solution: '**Exacerbate** means to make a problem, bad situation, or negative feeling worse. (*Mitigate* means the opposite — to lessen severity.)',
      tags: ['vocabulary', 'task-2'],
      mastery: 'Mastered',
      reps: 3,
      lapses: 0,
      ease: 2.65,
      intervalDays: 8,
      dueAt: now + 5 * D,
      lastReviewedAt: now - 3 * D,
      lastRating: 'Easy',
      createdAt: now - 4 * D,
      updatedAt: now - 3 * D,
    },
    {
      id: 'prob_ielts_2',
      subjectId: 'subj_ielts',
      sourceNoteId: 'note_ielts_vocab',
      sourceSection: 'Paragraph Blueprint (PEEL)',
      topic: 'Essay Structure',
      subtopic: 'Coherence & Cohesion',
      difficulty: 'Medium',
      type: 'Free Recall',
      question: 'List the four stages of a **PEEL** body paragraph and state one common mistake to avoid.',
      hint: 'P — E — E — L.',
      solution: '1. **Point**: clear topic sentence\n2. **Explanation**: why/how mechanism\n3. **Example**: concrete illustration\n4. **Link**: tie back to thesis\n\nCommon mistake: mechanically opening every sentence with stock connectors instead of natural referencing (*This trend…*, *Such policies…*).',
      tags: ['writing', 'structure'],
      mastery: 'New',
      reps: 0,
      lapses: 0,
      ease: 2.5,
      intervalDays: 0,
      dueAt: now,
      createdAt: now - 2 * D,
      updatedAt: now - 2 * D,
    },

    // Mandarin
    {
      id: 'prob_zh_1',
      subjectId: 'subj_mandarin',
      sourceNoteId: 'note_mandarin_hsk3',
      sourceSection: 'Essential Study Vocabulary',
      topic: 'HSK 3 Vocabulary',
      subtopic: 'Study Verbs',
      difficulty: 'Easy',
      type: 'Concept Check / Flashcard',
      question: 'What is the pinyin and meaning of **复习**? Write one short sentence using it.',
      hint: 'Both syllables carry 4th/2nd tones: fù + ...',
      solution: '**复习 (fùxí)** — to review / revise learned material.\n\nExample: 我每天晚上复习中文。(Wǒ měitiān wǎnshang fùxí Zhōngwén. — I review Chinese every evening.)',
      tags: ['vocabulary', 'hsk3'],
      mastery: 'Learning',
      reps: 2,
      lapses: 0,
      ease: 2.5,
      intervalDays: 3,
      dueAt: now - 20 * 60_000,
      lastReviewedAt: now - 2 * D,
      lastRating: 'Good',
      createdAt: now - 3 * D,
      updatedAt: now - 2 * D,
    },
    {
      id: 'prob_zh_2',
      subjectId: 'subj_mandarin',
      sourceNoteId: 'note_mandarin_hsk3',
      sourceSection: 'Essential Study Vocabulary',
      topic: 'HSK 3 Vocabulary',
      subtopic: 'Study Verbs',
      difficulty: 'Easy',
      type: 'Multiple Choice',
      question: 'Which word means **"to influence / affect"**?',
      options: ['影响 (yǐngxiǎng)', '解释 (jiěshì)', '决定 (juédìng)', '练习 (liànxí)'],
      correctOptionIndex: 0,
      hint: 'First tone? No, two 3rd tones (spoken with tone sandhi as 2nd + 3rd).',
      solution: '**影响 (yǐngxiǎng)** — to influence / affect; impact. Notice the 3rd+3rd tone sandhi: pronounced *yíngxiǎng*.',
      tags: ['vocabulary', 'tones'],
      mastery: 'New',
      reps: 0,
      lapses: 0,
      ease: 2.5,
      intervalDays: 0,
      dueAt: now,
      createdAt: now - 2 * D,
      updatedAt: now - 2 * D,
    },
  ];

  const errorLogs: ErrorLogEntry[] = [
    {
      id: 'err_calc_1',
      subjectId: 'subj_calc',
      title: 'Forgot negative sign in repeated integration by parts',
      description: 'When expanding $uv - \\int v\\,du$ a second time, I forgot to distribute the outer minus sign across the parentheses.',
      mistakeType: 'Calculation Slip',
      correction: 'Always wrap the second IBP expansion inside square brackets: $u_1v_1 - [u_2v_2 - \\int v_2\\,du_2]$, or switch to the tabular method for polynomials.',
      topic: 'Integration by Parts',
      sourceNoteId: 'note_calc_ibp',
      sourceProblemId: 'prob_calc_1',
      status: 'Open',
      createdAt: now - 2 * D,
      updatedAt: now - 14 * H,
    },
    {
      id: 'err_c_1',
      subjectId: 'subj_cprog',
      title: 'Allocated strlen(s) instead of strlen(s) + 1',
      description: 'Copied a string into a malloc buffer without space for the trailing null terminator `\'\\0\'`, causing garbage output in printf.',
      mistakeType: 'Syntax / Bug',
      correction: 'Always allocate `malloc(strlen(s) + 1)` and verify the return pointer is not `NULL` before copying.',
      topic: 'String Manipulation',
      sourceNoteId: 'note_c_strings',
      sourceProblemId: 'prob_c_2',
      status: 'Reviewing',
      createdAt: now - 3 * D,
      updatedAt: now - 10 * H,
    },
    {
      id: 'err_la_1',
      subjectId: 'subj_linalg',
      title: 'Assumed repeated eigenvalues always mean non-diagonalizable',
      description: 'Saw $\\lambda = 2$ with multiplicity 2 and stopped checking its eigenspace dimension.',
      mistakeType: 'Conceptual Gap',
      correction: 'Check $\\dim(\\ker(A - \\lambda I))$ for each eigenvalue. E.g., the identity matrix $I$ has repeated eigenvalue 1 yet is diagonal.',
      topic: 'Eigenvalues & Eigenvectors',
      sourceNoteId: 'note_linalg_eigen',
      sourceProblemId: 'prob_la_2',
      status: 'Open',
      createdAt: now - D,
      updatedAt: now - 16 * H,
    },
  ];

  // Seed realistic 7-day review activity so the home streak & chart shine immediately
  const reviewEvents: ReviewEvent[] = [
    { id: 'rev_1', subjectId: 'subj_calc', problemId: 'prob_calc_2', rating: 'Easy', reviewedAt: now - 5 * D },
    { id: 'rev_2', subjectId: 'subj_ielts', problemId: 'prob_ielts_1', rating: 'Good', reviewedAt: now - 4 * D },
    { id: 'rev_3', subjectId: 'subj_calc', problemId: 'prob_calc_3', rating: 'Good', reviewedAt: now - 3 * D },
    { id: 'rev_4', subjectId: 'subj_cprog', problemId: 'prob_c_1', rating: 'Good', reviewedAt: now - 3 * D + H },
    { id: 'rev_5', subjectId: 'subj_mandarin', problemId: 'prob_zh_1', rating: 'Good', reviewedAt: now - 2 * D },
    { id: 'rev_6', subjectId: 'subj_linalg', problemId: 'prob_la_1', rating: 'Good', reviewedAt: now - D },
    { id: 'rev_7', subjectId: 'subj_cprog', problemId: 'prob_c_1', rating: 'Good', reviewedAt: now - D + 2 * H },
    { id: 'rev_8', subjectId: 'subj_calc', problemId: 'prob_calc_1', rating: 'Again', reviewedAt: now - 2 * H },
    { id: 'rev_9', subjectId: 'subj_linalg', problemId: 'prob_la_2', rating: 'Hard', reviewedAt: now - 3 * H },
    { id: 'rev_10', subjectId: 'subj_cprog', problemId: 'prob_c_2', rating: 'Again', reviewedAt: now - H },
  ];

  return { subjects, notes, problems, errorLogs, reviewEvents };
}
