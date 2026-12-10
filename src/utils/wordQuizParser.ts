import { QuizQuestion } from '../types';

export interface ParsedWordQuizResult {
  detectedTitle?: string;
  questions: QuizQuestion[];
  warnings: string[];
}

export const SAMPLE_WORD_QUIZ_TEMPLATE = `Title: Lab Quiz — Data Structures & Algorithms
1. What is the worst-case time complexity of Binary Search on a sorted array of size n? [5 Marks]
A) O(n)
B) O(log n)
C) O(n log n)
D) O(1)
Answer: B
Explanation: Each step halves the search interval, giving logarithmic complexity.

2. Which data structure follows the FIFO (First-In, First-Out) principle? (2M)
A. Stack    B. Queue    C. Binary Tree    D. Graph
Answer: B
Explanation: Queue inserts at rear and removes from front in FIFO order.

3. What will be the output of the following Python snippet?
Code:
nums = [2, 4, 6]
print(sum(nums))
A) 10
B) 12*
C) 6
D) Error
Explanation: 2 + 4 + 6 evaluates to 12.`;

function normalizeWordText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2013|\u2014/g, '-');
}

function cleanOptionText(raw: string): { text: string; isMarkedCorrect: boolean } {
  let text = raw.trim();
  let isMarkedCorrect = false;

  if (/^\*\s*/.test(text)) {
    isMarkedCorrect = true;
    text = text.replace(/^\*\s*/, '');
  }
  if (/\s*\*$/.test(text)) {
    isMarkedCorrect = true;
    text = text.replace(/\s*\*$/, '');
  }
  if (/\((?:correct|ans|answer)\)\s*$/i.test(text) || /\[(?:correct|ans|answer)\]\s*$/i.test(text)) {
    isMarkedCorrect = true;
    text = text
      .replace(/\s*\((?:correct|ans|answer)\)\s*$/i, '')
      .replace(/\s*\[(?:correct|ans|answer)\]\s*$/i, '');
  }

  return { text: text.trim(), isMarkedCorrect };
}

function extractInlineMarks(line: string): { cleaned: string; marks?: number } {
  let cleaned = line;
  let marks: number | undefined;

  const patterns = [
    /\[\s*(\d+(?:\.\d+)?)\s*(?:marks?|m|pts?|points?)?\s*\]\s*$/i,
    /\(\s*(\d+(?:\.\d+)?)\s*(?:marks?|m|pts?|points?)\s*\)\s*$/i,
    /-\s*(\d+(?:\.\d+)?)\s*(?:marks?|m)\s*$/i,
  ];
  for (const pat of patterns) {
    const match = cleaned.match(pat);
    if (match) {
      const val = Number(match[1]);
      if (Number.isFinite(val) && val > 0 && val <= 100) {
        marks = val;
        cleaned = cleaned.replace(pat, '').trim();
        break;
      }
    }
  }
  return { cleaned, marks };
}

function splitInlineOptions(line: string): Array<{ letterIndex: number; text: string }> | null {
  // Detect lines containing 2+ inline options like: A) One  B) Two  C) Three  D) Four
  const parts = line
    .split(/(?:^|\s{2,}|\t+)(?=(?:\([A-Fa-f]\)|[A-Fa-f][.)]\s+|Option\s+[A-Fa-f]\s*[:.)]\s*))/i)
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length < 2) {
    // Also try single-space separation only when clear A) ... B) ... pattern appears
    const singleSpaceParts = line
      .split(/\s+(?=\([A-Fa-f]\)\s*|[A-Fa-f][.)]\s+)/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (singleSpaceParts.length >= 2) {
      const parsedSingle: Array<{ letterIndex: number; text: string }> = [];
      for (const p of singleSpaceParts) {
        const m = p.match(/^(?:\(([A-Fa-f])\)|([A-Fa-f])[.)])\s*(.+)$/);
        if (!m) return null;
        const letter = (m[1] || m[2]).toUpperCase();
        parsedSingle.push({
          letterIndex: letter.charCodeAt(0) - 65,
          text: m[3].trim(),
        });
      }
      return parsedSingle;
    }
    return null;
  }

  const parsed: Array<{ letterIndex: number; text: string }> = [];
  for (const p of parts) {
    const m = p.match(/^(?:Option\s+([A-Fa-f])\s*[:.)]|\(([A-Fa-f])\)|([A-Fa-f])[.)])\s*(.+)$/i);
    if (!m) return null;
    const letter = (m[1] || m[2] || m[3]).toUpperCase();
    parsed.push({
      letterIndex: letter.charCodeAt(0) - 65,
      text: m[4].trim(),
    });
  }
  return parsed;
}

export function parseWordDocumentQuizText(
  rawText: string,
  defaultMarksPerQuestion = 5
): ParsedWordQuizResult {
  const normalized = normalizeWordText(rawText || '').trim();
  if (!normalized) {
    return {
      questions: [],
      warnings: ['Paste formatted questions copied from a Word document to convert them.'],
    };
  }

  const lines = normalized.split('\n');
  let detectedTitle: string | undefined;
  let startLineIdx = 0;

  // Detect optional leading Title: line
  while (startLineIdx < lines.length && !lines[startLineIdx].trim()) {
    startLineIdx++;
  }
  if (startLineIdx < lines.length) {
    const first = lines[startLineIdx].trim();
    const titleMatch = first.match(/^(?:Quiz\s*Title|Title|Quiz\s*Name|Assessment)\s*[:\-]\s*(.+)$/i);
    if (titleMatch) {
      detectedTitle = titleMatch[1].trim();
      startLineIdx++;
    }
  }

  // Check if a trailing Answer Key section exists (e.g., "Answer Key:" followed by "1. B 2. C")
  const globalAnswerKey = new Map<number, string>();
  let endLineIdx = lines.length;
  for (let i = startLineIdx; i < lines.length; i++) {
    if (/^(?:Answer\s*Key|Answers|Key)\s*[:\-]?\s*$/i.test(lines[i].trim())) {
      const tailText = lines.slice(i + 1).join(' ');
      const pairRegex = /(?:Q\s*\.?\s*)?(\d+)\s*[.):\-]\s*(?:Option\s+)?([A-Fa-f])\b/gi;
      let match: RegExpExecArray | null;
      while ((match = pairRegex.exec(tailText)) !== null) {
        globalAnswerKey.set(Number(match[1]), match[2].toUpperCase());
      }
      if (globalAnswerKey.size > 0) {
        endLineIdx = i;
        break;
      }
    }
  }

  interface DraftQuestion {
    sourceNumber: number;
    questionLines: string[];
    codeLines: string[];
    options: string[];
    correctOptionIndex?: number;
    answerRawText?: string;
    marks: number;
    explanationLines: string[];
    section: 'question' | 'code' | 'options' | 'explanation';
    inFence: boolean;
  }

  const drafts: DraftQuestion[] = [];
  let current: DraftQuestion | null = null;

  const questionStartRe =
    /^(?:(?:Q(?:uestion)?\s*\.?\s*(\d+))\s*[:.)-]?|(\d+)\s*[.)])\s*(.+)$/i;
  const singleOptionRe =
    /^(?:Option\s+([A-Fa-f])\s*[:.)]|(?:\*?\s*)?\(([A-Fa-f])\)|(?:\*?\s*)?([A-Fa-f])[.)])\s+(.+)$/i;
  const answerLineRe =
    /^(?:Correct\s*Answer|Right\s*Answer|Answer|Ans|Correct|Key)\s*[:.\-]\s*(.+)$/i;
  const explanationRe = /^(?:Explanation|Reason|Solution|Hint)\s*[:.\-]\s*(.*)$/i;
  const codeHeaderRe = /^(?:Code(?:\s*Snippet)?)\s*[:.\-]?\s*(.*)$/i;

  const createDraft = (num: number, firstText: string): DraftQuestion => {
    const { cleaned, marks } = extractInlineMarks(firstText);
    const d: DraftQuestion = {
      sourceNumber: num,
      questionLines: cleaned ? [cleaned] : [],
      codeLines: [],
      options: [],
      marks: marks ?? defaultMarksPerQuestion,
      explanationLines: [],
      section: 'question',
      inFence: false,
    };
    drafts.push(d);
    return d;
  };

  for (let i = startLineIdx; i < endLineIdx; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (current?.inFence) {
      if (trimmed.startsWith('```')) {
        current.inFence = false;
        current.section = 'question';
      } else {
        current.codeLines.push(rawLine);
      }
      continue;
    }

    if (trimmed.startsWith('```') && current) {
      current.inFence = true;
      current.section = 'code';
      continue;
    }

    if (!trimmed) {
      if (current && current.section === 'code' && current.codeLines.length > 0) {
        // Keep formatting inside fenced/explicit code sections
      }
      continue;
    }

    // Detect Question Start: "1. ..." / "1) ..." / "Q1. ..." / "Question 1: ..."
    const qMatch = trimmed.match(questionStartRe);
    if (qMatch) {
      const qNum = Number(qMatch[1] || qMatch[2] || drafts.length + 1);
      const body = qMatch[3].trim();
      current = createDraft(qNum, body);
      continue;
    }

    if (!current) {
      // Teacher pasted a single un-numbered question first
      current = createDraft(1, trimmed);
      continue;
    }

    // Check Answer Key line
    const ansMatch = trimmed.match(answerLineRe);
    if (ansMatch) {
      const ansVal = ansMatch[1].trim();
      const letterMatch = ansVal.match(/^(?:Option\s+)?([A-Fa-f])(?:\b|[).:])/i);
      if (letterMatch) {
        current.correctOptionIndex = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
      } else {
        current.answerRawText = ansVal;
      }
      current.section = 'options';
      continue;
    }

    // Check Explanation line
    const expMatch = trimmed.match(explanationRe);
    if (expMatch) {
      current.section = 'explanation';
      if (expMatch[1].trim()) current.explanationLines.push(expMatch[1].trim());
      continue;
    }

    // Check Code Header line
    const codeMatch = trimmed.match(codeHeaderRe);
    if (codeMatch) {
      current.section = 'code';
      if (codeMatch[1].trim()) current.codeLines.push(codeMatch[1].trim());
      continue;
    }

    // Check inline multi-option row: "A) Foo  B) Bar  C) Baz  D) Qux"
    const inlineOpts = splitInlineOptions(trimmed);
    if (inlineOpts && inlineOpts.length >= 2) {
      current.section = 'options';
      for (const item of inlineOpts) {
        const cleaned = cleanOptionText(item.text);
        while (current.options.length <= item.letterIndex) {
          current.options.push('');
        }
        current.options[item.letterIndex] = cleaned.text;
        if (cleaned.isMarkedCorrect) {
          current.correctOptionIndex = item.letterIndex;
        }
      }
      continue;
    }

    // Check single option row: "A) Foo", "(B) Bar", "*C. Baz"
    const optMatch = trimmed.match(singleOptionRe);
    if (optMatch) {
      current.section = 'options';
      const hadLeadingStar = /^\*/.test(trimmed);
      const letter = (optMatch[1] || optMatch[2] || optMatch[3]).toUpperCase();
      const optIdx = letter.charCodeAt(0) - 65;
      const cleaned = cleanOptionText(optMatch[4]);
      while (current.options.length <= optIdx) {
        current.options.push('');
      }
      current.options[optIdx] = cleaned.text;
      if (hadLeadingStar || cleaned.isMarkedCorrect) {
        current.correctOptionIndex = optIdx;
      }
      continue;
    }

    // Continuation line inside current section
    if (current.section === 'code') {
      current.codeLines.push(rawLine);
    } else if (current.section === 'explanation') {
      current.explanationLines.push(trimmed);
    } else if (current.section === 'options' && current.options.length > 0) {
      const lastIdx = current.options.length - 1;
      current.options[lastIdx] = `${current.options[lastIdx]} ${trimmed}`.trim();
    } else {
      const { cleaned, marks } = extractInlineMarks(trimmed);
      if (marks !== undefined) current.marks = marks;
      if (cleaned) current.questionLines.push(cleaned);
    }
  }

  const warnings: string[] = [];
  const questions: QuizQuestion[] = [];
  const baseTs = Date.now();

  drafts.forEach((d, idx) => {
    const qText = d.questionLines.join(' ').trim();
    if (!qText) return;

    // Preserve parsed non-empty options when >= 2 (e.g. 2 for True/False, 4 for MCQ), otherwise pad to 4
    let opts = d.options.map((o) => o.trim());
    const compacted = opts.filter((o) => o.length > 0);
    if (compacted.length >= 2) {
      opts = compacted;
    } else {
      while (opts.length < 4) opts.push('');
    }
    const nonEmptyCount = opts.filter((o) => o.length > 0).length;

    let correctIdx = d.correctOptionIndex;
    if (correctIdx === undefined && d.answerRawText) {
      const normAns = d.answerRawText.toLowerCase().trim();
      const matchedIdx = opts.findIndex(
        (o) => o.toLowerCase() === normAns || o.toLowerCase().includes(normAns)
      );
      if (matchedIdx >= 0) correctIdx = matchedIdx;
    }
    if (correctIdx === undefined && globalAnswerKey.has(d.sourceNumber)) {
      const keyLetter = globalAnswerKey.get(d.sourceNumber)!;
      correctIdx = keyLetter.charCodeAt(0) - 65;
    }

    if (nonEmptyCount < 2) {
      warnings.push(`Question ${idx + 1}: Fewer than 2 options detected — verify options A–D.`);
    }
    if (correctIdx === undefined || correctIdx < 0 || correctIdx >= opts.length) {
      warnings.push(
        `Question ${idx + 1}: No Answer key detected — defaulted to Option A (please confirm).`
      );
      correctIdx = 0;
    }

    questions.push({
      id: `q-word-${baseTs}-${idx + 1}`,
      questionText: qText,
      codeSnippet: d.codeLines.length > 0 ? d.codeLines.join('\n') : '',
      options: opts,
      correctOptionIndex: correctIdx,
      marks: d.marks,
      explanation: d.explanationLines.join(' ').trim(),
    });
  });

  if (questions.length === 0) {
    warnings.push(
      'Could not detect numbered questions or options. Try numbering questions (1., 2.) with options A), B), C), D) and Answer: B.'
    );
  }

  return {
    detectedTitle,
    questions,
    warnings,
  };
}
