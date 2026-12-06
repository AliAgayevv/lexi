import type { ReadingModel, ReadingQuestion } from '../schemas/reading.js';

export const READING_MIN_TARGETS = 3;
export const READING_MAX_TARGETS = 8;
export const READING_MIN_WORDS = 120;
export const READING_MAX_WORDS = 180;
/** Accepted word count around the 120–180 the prompt asks for. */
const WORD_COUNT_SLACK = 30;

/** Everyday topics, used in turn. */
export const READING_TOPICS = [
  'a morning commute',
  'cooking dinner with a friend',
  'a weekend trip to the seaside',
  'starting a new job',
  'a visit to the doctor',
  'moving to a new flat',
  'a birthday party',
  'shopping at a street market',
  'a rainy day at home',
  'learning to ride a bike',
  'a job interview',
  'a neighbour who needs help',
  'a lost phone',
  'planning a holiday',
  'a football match in the park',
  'a family dinner',
  'a problem at work',
  'a walk in the city at night',
  'adopting a pet',
  'a delayed train',
] as const;

/** The topic for a day (days since 1970-01-01) and how many passages already exist today. */
export function pickTopic(dayNumber: number, passagesToday: number): string {
  const n = READING_TOPICS.length;
  return READING_TOPICS[(((dayNumber + passagesToday * 7) % n) + n) % n] as string;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Case-insensitive, whole-word regex for any of the forms (longest first). */
export function formsRegex(forms: readonly string[]): RegExp | null {
  const clean = [...new Set(forms.map((f) => f.trim()).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  if (clean.length === 0) return null;
  const alt = clean.map((f) => escapeRegExp(f).replace(/\s+/g, '\\s+')).join('|');
  return new RegExp(`(?<![\\p{L}\\p{N}'’-])(?:${alt})(?![\\p{L}\\p{N}'’-])`, 'giu');
}

/** True if any form appears in the paragraphs (whole words, any case). */
export function appearsIn(paragraphs: readonly string[], forms: readonly string[]): boolean {
  const re = formsRegex(forms);
  if (!re) return false;
  return paragraphs.some((p) => {
    re.lastIndex = 0;
    return re.test(p);
  });
}

/** The forms the model gave for a term, plus the term itself. */
export function surfaceFormsFor(model: ReadingModel, term: string): string[] {
  const t = model.targets.find((x) => x.term.trim().toLowerCase() === term.trim().toLowerCase());
  return [...new Set([term, ...(t?.surfaceForms ?? [])].map((f) => f.trim()).filter(Boolean))];
}

/** Target terms that do not appear in the text. */
export function missingTargets(model: ReadingModel, terms: readonly string[]): string[] {
  return terms.filter((term) => !appearsIn(model.paragraphs, surfaceFormsFor(model, term)));
}

export function countWords(paragraphs: readonly string[]): number {
  return paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
}

/**
 * Structural check of the model's passage (a failure is retried as invalid output): at
 * least one paragraph, roughly 120–180 words, exactly 2 questions with 3 options each and a
 * valid answer index.
 */
export function isWellFormedReading(model: ReadingModel): boolean {
  const words = countWords(model.paragraphs);
  return (
    model.title.trim() !== '' &&
    model.paragraphs.some((p) => p.trim() !== '') &&
    words >= READING_MIN_WORDS - WORD_COUNT_SLACK &&
    words <= READING_MAX_WORDS + WORD_COUNT_SLACK &&
    model.questions.length === 2 &&
    model.questions.every(
      (q) =>
        q.question.trim() !== '' &&
        q.options.length === 3 &&
        q.answerIndex >= 0 &&
        q.answerIndex <= 2,
    )
  );
}

export function readingQuestions(model: ReadingModel): ReadingQuestion[] {
  return model.questions.map((q) => ({
    question: q.question.trim(),
    options: q.options.map((o) => o.trim()),
    answerIndex: q.answerIndex,
  }));
}

export type GenerateResult = { ok: true; model: ReadingModel } | { ok: false; errorCode: string };

/**
 * Generates a passage; if any target word is missing, generates once more. If it is still
 * missing, keeps the attempt with fewer missing words (the text is shown anyway and only
 * the words that appear are underlined). Returns null if no attempt succeeded.
 */
export async function generateWithTargetRetry(
  generate: () => Promise<GenerateResult>,
  terms: readonly string[],
): Promise<
  { model: ReadingModel; missing: string[]; attempts: number } | { error: string; attempts: number }
> {
  const first = await generate();
  if (first.ok) {
    const missing = missingTargets(first.model, terms);
    if (missing.length === 0) return { model: first.model, missing, attempts: 1 };
    const second = await generate();
    if (second.ok) {
      const missing2 = missingTargets(second.model, terms);
      if (missing2.length <= missing.length)
        return { model: second.model, missing: missing2, attempts: 2 };
    }
    return { model: first.model, missing, attempts: 2 };
  }
  // A failed call was already retried by the provider; no second generation.
  return { error: first.errorCode, attempts: 1 };
}

export interface TextSegment {
  text: string;
  /** Index into the targets when this segment is a target word. */
  target: number | null;
}

/** Splits a paragraph into plain text and target-word segments (for underlining). */
export function segmentParagraph(
  paragraph: string,
  targets: readonly { surfaceForms: readonly string[]; found: boolean }[],
): TextSegment[] {
  const marks: { start: number; end: number; target: number }[] = [];
  targets.forEach((t, i) => {
    if (!t.found) return;
    const re = formsRegex(t.surfaceForms);
    if (!re) return;
    for (const m of paragraph.matchAll(re)) {
      const start = m.index;
      const end = start + m[0].length;
      if (!marks.some((x) => start < x.end && end > x.start)) marks.push({ start, end, target: i });
    }
  });
  marks.sort((a, b) => a.start - b.start);
  const out: TextSegment[] = [];
  let pos = 0;
  for (const m of marks) {
    if (m.start > pos) out.push({ text: paragraph.slice(pos, m.start), target: null });
    out.push({ text: paragraph.slice(m.start, m.end), target: m.target });
    pos = m.end;
  }
  if (pos < paragraph.length) out.push({ text: paragraph.slice(pos), target: null });
  return out;
}
